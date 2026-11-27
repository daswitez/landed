import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { ownerRequestUpdateSchema } from "@/lib/server/schemas";

/** PATCH /api/owner-requests/:id — an agent takes the request, updates status and notes. */
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/owner-requests/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const body = await parseBody(req, ownerRequestUpdateSchema);

  const patch: Record<string, unknown> = {};
  if (body.status) patch.status = body.status;
  if (body.agentNotes !== undefined) patch.agent_notes = body.agentNotes;
  if (body.assignToMe) patch.assigned_agent_id = profile.id;
  if (body.assignedAgentId !== undefined) {
    if (profile.role !== "admin") throw new ApiError(403, "forbidden", "Only admins can assign other agents");
    patch.assigned_agent_id = body.assignedAgentId;
  }
  if (!Object.keys(patch).length) throw new ApiError(400, "nothing_to_update");

  const { data, error } = await supabase.from("owner_requests").update(patch).eq("id", id).select().single();
  if (error) throw new ApiError(error.code === "PGRST116" ? 404 : 400, "update_failed", error.message);
  if (body.status) await logActivity(supabase, profile.id, "owner_request", id, "status", { to: body.status });
  if (body.assignToMe || body.assignedAgentId !== undefined) await logActivity(supabase, profile.id, "owner_request", id, "assigned");
  if (body.agentNotes !== undefined) await logActivity(supabase, profile.id, "owner_request", id, "note");
  return json({ data });
});
