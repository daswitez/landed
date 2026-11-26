import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { roleUpdateSchema } from "@/lib/server/schemas";

/** PATCH /api/admin/users/:id — admin promotes someone to agent/admin or sets their city. */
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/admin/users/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("admin");
  const b = await parseBody(req, roleUpdateSchema);
  if (id === profile.id && b.role && b.role !== "admin") {
    throw new ApiError(400, "cannot_demote_self", "Ask another admin to change your role");
  }

  const patch: Record<string, unknown> = {};
  if (b.role) patch.role = b.role;
  if (b.cityId !== undefined) patch.city_id = b.cityId;
  if (!Object.keys(patch).length) throw new ApiError(400, "nothing_to_update");

  const { data, error } = await supabase.from("profiles").update(patch).eq("id", id).select("id, role, full_name, city_id").single();
  if (error) throw new ApiError(400, "update_failed", error.message);
  return json({ data });
});
