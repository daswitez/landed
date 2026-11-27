import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { refreshListings } from "@/lib/server/listings-cache";
import { rentalUpdateSchema } from "@/lib/server/schemas";

/** PATCH /api/rentals/:id — end or cancel a rental; the property goes back to published. */
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/rentals/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, rentalUpdateSchema);

  const patch: Record<string, unknown> = {};
  if (b.status) patch.status = b.status;
  if (b.endDate) patch.end_date = b.endDate;
  if (!Object.keys(patch).length) throw new ApiError(400, "nothing_to_update");

  const { data, error } = await supabase.from("rentals").update(patch).eq("id", id).select("*").single();
  if (error) throw new ApiError(400, "update_failed", error.message);
  if (b.status) await logActivity(supabase, profile.id, "property", data.property_id, b.status === "ended" ? "rental_ended" : "rental_cancelled");
  refreshListings();
  return json({ data });
});
