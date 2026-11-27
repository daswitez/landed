import { ApiError, assertSameOrigin, handle, json, requireUser } from "@/lib/server/api";

/** DELETE /api/alerts/:id — stop a search alert (RLS: only your own). */
export const DELETE = handle(async (req: Request, ctx: RouteContext<"/api/alerts/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("saved_searches").delete().eq("id", id);
  if (error) throw new ApiError(400, "delete_failed", error.message);
  return json({ ok: true });
});
