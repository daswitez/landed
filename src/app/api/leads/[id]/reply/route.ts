import { ApiError, assertSameOrigin, handle, json, parseBody, rateLimit, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { sendEmail } from "@/lib/server/email";
import { agentReply } from "@/lib/server/email-templates";
import { leadReplySchema } from "@/lib/server/schemas";

/**
 * POST /api/leads/:id/reply — the agent answers the person from the panel (usually from a
 * template they edited). The email is logged, the request moves to "contacted" and the
 * follow-up date is cleared.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/leads/[id]/reply">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, profile } = await requireUser("agent", "admin");
  await rateLimit(`reply:${profile.id}`, 60, 60 * 60 * 1000);
  const b = await parseBody(req, leadReplySchema);
  const { data: lead } = await supabase.from("assistant_leads").select("id, email, lang, status").eq("id", id).maybeSingle();
  if (!lead) throw new ApiError(404, "not_found");

  const mail = agentReply({ lang: lead.lang, subject: b.subject, body: b.body, agent: profile.full_name ?? "Landed" });
  const status = await sendEmail({ to: lead.email, ...mail, template: "agent_reply", relatedId: id, simulate: profile.is_demo });
  if (status === "failed") throw new ApiError(502, "send_failed");

  const patch: Record<string, unknown> = { last_reply_at: new Date().toISOString(), next_action_at: null, next_action_note: null };
  if (lead.status === "new") patch.status = "contacted";
  if (!lead.status || lead.status === "new") patch.assigned_agent_id = profile.id;
  await supabase.from("assistant_leads").update(patch).eq("id", id);
  await logActivity(supabase, profile.id, "lead", id, "replied", { subject: b.subject, email: status });
  return json({ ok: true, email: status });
});
