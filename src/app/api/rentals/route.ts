import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { refreshListings } from "@/lib/server/listings-cache";
import { rentalCreateSchema } from "@/lib/server/schemas";

/** GET /api/rentals?status=active — staff see all; owners/tenants see their own (RLS). */
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser();
  const status = new URL(req.url).searchParams.get("status");
  let q = supabase
    .from("rentals")
    .select("*, properties(id, slug, title, city_id)")
    .order("start_date", { ascending: false })
    .limit(200);
  if (status) q = q.eq("status", status);
  const { data, error } = await q;
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data });
});

/**
 * POST /api/rentals — mark a property as rented at a given monthly rent.
 * The commission % is copied from admin settings by a database trigger and
 * commission_amount is computed by Postgres; callers cannot set either.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, rentalCreateSchema);

  const { data, error } = await supabase
    .from("rentals")
    .insert({
      property_id: b.propertyId,
      tenant_id: b.tenantId,
      tenant_name: b.tenantName,
      tenant_email: b.tenantEmail,
      start_date: b.startDate,
      end_date: b.endDate,
      monthly_rent: b.monthlyRent,
      commission_percent: 0, // replaced by the trigger with settings.commission_percent
    })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") throw new ApiError(409, "already_rented", "This property already has an active rental");
    throw new ApiError(400, "insert_failed", error.message);
  }
  await logActivity(supabase, profile.id, "property", b.propertyId, "rented", { tenant: b.tenantName ?? null, rent: b.monthlyRent });
  refreshListings();
  return json({ data }, 201);
});
