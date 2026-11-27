import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { leadUpdateSchema } from "@/lib/server/schemas";

/** PATCH /api/leads/:id — an agent takes a lead, moves it along and keeps notes. */
export const PATCH = handle(async (req: Request, ctx: RouteContext<"/api/leads/[id]">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, leadUpdateSchema);
  const patch: Record<string, unknown> = {};
  if (b.status) patch.status = b.status;
  if (b.agentNotes !== undefined) patch.agent_notes = b.agentNotes;
  if (b.assignToMe) patch.assigned_agent_id = profile.id;
  if (b.assignedAgentId !== undefined) {
    if (profile.role !== "admin") throw new ApiError(403, "forbidden", "Only admins can assign other agents");
    patch.assigned_agent_id = b.assignedAgentId;
  }
  if (b.documentsReceived) patch.documents_received = b.documentsReceived;
  if (b.nextActionAt !== undefined) patch.next_action_at = b.nextActionAt;
  if (b.nextActionNote !== undefined) patch.next_action_note = b.nextActionNote;
  if (!Object.keys(patch).length) throw new ApiError(400, "nothing_to_update");
  const { data, error } = await supabase.from("assistant_leads").update(patch).eq("id", id).select().single();
  if (error) throw new ApiError(error.code === "PGRST116" ? 404 : 400, "update_failed", error.message);
  if (b.status) await logActivity(supabase, profile.id, "lead", id, "status", { to: b.status });
  if (b.assignToMe || b.assignedAgentId !== undefined) await logActivity(supabase, profile.id, "lead", id, "assigned", { to: patch.assigned_agent_id ?? null });
  if (b.agentNotes !== undefined) await logActivity(supabase, profile.id, "lead", id, "note");
  if (b.documentsReceived) await logActivity(supabase, profile.id, "lead", id, "docs", { docs: b.documentsReceived });
  if (b.nextActionAt !== undefined) await logActivity(supabase, profile.id, "lead", id, "next_action", { at: b.nextActionAt, note: b.nextActionNote ?? null });
  return json({ data });
});
