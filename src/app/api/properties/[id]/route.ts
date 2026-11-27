import { ApiError, assertSameOrigin, forbidDemo, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { refreshListings } from "@/lib/server/listings-cache";
import { propertyUpdateSchema } from "@/lib/server/schemas";

type Ctx = RouteContext<"/api/properties/[id]">;

/** GET /api/properties/:id — full record (address included) for staff and the owner. */
export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("properties")
    .select("*, property_categories(category_id), property_images(*), rentals(*)")
    .eq("id", id)
    .single();
  if (error) throw new ApiError(404, "not_found");
  return json({ data });
});

/** PATCH /api/properties/:id — agents edit their own; admins edit any and set featured. */
export const PATCH = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, propertyUpdateSchema);

  if ((b.featured !== undefined || b.featuredOrder !== undefined) && profile.role !== "admin") {
    throw new ApiError(403, "forbidden", "Only admins can feature properties");
  }
  // Agents only edit their own homes (RLS enforces it too; this gives a clear 404 and
  // also protects the category rows, which are written separately below)
  if (profile.role !== "admin") {
    const { data: own } = await supabase.from("properties").select("id").eq("id", id).eq("agent_id", profile.id).maybeSingle();
    if (!own) throw new ApiError(404, "not_found");
  }

  const map: Record<string, string> = {
    cityId: "city_id", neighborhoodId: "neighborhood_id", ownerId: "owner_id", areaM2: "area_m2",
    depositMonths: "deposit_months", minMonths: "min_months", maxMonths: "max_months",
    availableFrom: "available_from", petsAllowed: "pets_allowed", visitedOn: "visited_on",
    videoUrl: "video_url", featuredOrder: "featured_order",
  };
  const patch: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(b)) {
    if (v === undefined || k === "categoryIds") continue;
    patch[map[k] ?? k] = v;
  }

  if (Object.keys(patch).length) {
    const { data: changed, error } = await supabase.from("properties").update(patch).eq("id", id).select("id");
    if (error) throw new ApiError(400, "update_failed", error.message);
    // RLS hides other agents' homes: nothing updated means "not yours" (or it doesn't exist)
    if (!changed?.length) throw new ApiError(404, "not_found");
  }

  if (b.categoryIds) {
    await supabase.from("property_categories").delete().eq("property_id", id);
    if (b.categoryIds.length) {
      const { error } = await supabase
        .from("property_categories")
        .insert(b.categoryIds.map((category_id) => ({ property_id: id, category_id })));
      if (error) throw new ApiError(400, "categories_failed", error.message);
    }
  }

  await logActivity(supabase, profile.id, "property", id, b.status === "pending_review" ? "submitted" : b.status === "archived" ? "archived" : b.featured !== undefined ? "featured" : "updated", b.featured !== undefined ? { featured: b.featured } : {});
  refreshListings();
  const { data } = await supabase.from("properties").select("*").eq("id", id).single();
  return json({ data });
});

/** DELETE /api/properties/:id — admins only (agents archive instead). */
export const DELETE = handle(async (req: Request, ctx: Ctx) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("admin");
  forbidDemo(profile);
  const { error } = await supabase.from("properties").delete().eq("id", id);
  if (error) throw new ApiError(400, "delete_failed", error.message);
  refreshListings();
  return json({ ok: true });
});
