import { ApiError, assertSameOrigin, forbidDemo, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { refreshListings } from "@/lib/server/listings-cache";
import { userUpdateSchema } from "@/lib/server/schemas";

/** PATCH /api/admin/users/:id — admin sets someone's role, city, public name or languages. */
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/admin/users/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("admin");
  forbidDemo(profile);
  const b = await parseBody(req, userUpdateSchema);
  if (id === profile.id && b.role && b.role !== "admin") {
    throw new ApiError(400, "cannot_demote_self", "Ask another admin to change your role");
  }
  const patch: Record<string, unknown> = {};
  if (b.role) patch.role = b.role;
  if (b.cityId !== undefined) patch.city_id = b.cityId;
  if (b.fullName !== undefined) patch.full_name = b.fullName;
  if (b.languages !== undefined) patch.languages = b.languages;
  if (!Object.keys(patch).length) throw new ApiError(400, "nothing_to_update");
  const { data, error } = await supabase
    .from("profiles")
    .update(patch)
    .eq("id", id)
    .select("id, role, full_name, city_id, languages")
    .single();
  if (error) throw new ApiError(400, "update_failed", error.message);
  await logActivity(supabase, profile.id, "user", id, b.role ? "role" : "profile", b.role ? { to: b.role } : {});
  refreshListings(); // agent name/languages appear on listings
  return json({ data });
});
