import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { refreshListings } from "@/lib/server/listings-cache";
import { propertyCreateSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * GET /api/properties — public listing (only published/reserved, no private address).
 * Filters: city, maxTotal, minBedrooms, category, featured=1, limit.
 */
export const GET = handle(async (req: Request) => {
  const p = new URL(req.url).searchParams;
  const supabase = await supabaseForUser();
  let q = supabase.from("public_properties").select("*");

  if (p.get("city")) q = q.eq("city_id", p.get("city")!);
  if (p.get("maxTotal")) q = q.lte("total_monthly", Number(p.get("maxTotal")));
  if (p.get("minBedrooms")) q = q.gte("bedrooms", Number(p.get("minBedrooms")));
  if (p.get("category")) q = q.contains("category_ids", [p.get("category")!]);
  if (p.get("featured") === "1") q = q.eq("featured", true).order("featured_order", { ascending: true });
  else q = q.order("available_from", { ascending: true });
  q = q.limit(Math.min(Number(p.get("limit") ?? 60), 200));

  const { data, error } = await q;
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data });
});

/** POST /api/properties — an agent registers an owner's home; it goes to admin review. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, propertyCreateSchema);

  if (b.agentId && profile.role !== "admin") throw new ApiError(403, "forbidden", "Only admins can set agentId");

  const { data: property, error } = await supabase
    .from("properties")
    .insert({
      slug: b.slug,
      status: b.submitForReview ? "pending_review" : "draft",
      city_id: b.cityId,
      neighborhood_id: b.neighborhoodId,
      agent_id: b.agentId ?? profile.id,
      owner_id: b.ownerId,
      owner_request_id: b.ownerRequestId,
      title: b.title,
      description: b.description,
      address: b.address,
      lng: b.lng,
      lat: b.lat,
      bedrooms: b.bedrooms,
      area_m2: b.areaM2,
      rent: b.rent,
      bills: b.bills,
      internet: b.internet,
      deposit_months: b.depositMonths,
      min_months: b.minMonths,
      max_months: b.maxMonths,
      available_from: b.availableFrom,
      furnished: b.furnished,
      pets_allowed: b.petsAllowed,
      visited_on: b.visitedOn,
      video_url: b.videoUrl,
    })
    .select()
    .single();
  if (error) throw new ApiError(error.code === "23505" ? 409 : 400, "insert_failed", error.message);

  if (b.categoryIds.length) {
    const { error: catErr } = await supabase
      .from("property_categories")
      .insert(b.categoryIds.map((category_id) => ({ property_id: property.id, category_id })));
    if (catErr) throw new ApiError(400, "categories_failed", catErr.message);
  }

  // The owner's original request is now handled.
  if (b.ownerRequestId) {
    await supabase
      .from("owner_requests")
      .update(b.ownerId ? { status: "converted", owner_id: b.ownerId } : { status: "converted" })
      .eq("id", b.ownerRequestId);
  }

  await logActivity(supabase, profile.id, "property", property.id, b.submitForReview ? "submitted" : "created");
  refreshListings();
  return json({ data: property }, 201);
});
