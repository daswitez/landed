import { after } from "next/server";
import { z } from "zod";
import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { isServiceRoleConfigured } from "@/lib/server/env";
import { sendEmail, staffContacts } from "@/lib/server/email";
import { visitChangeToAgent } from "@/lib/server/email-templates";
import { supabaseAdmin } from "@/lib/server/supabase";

const schema = z.object({
  action: z.enum(["cancel", "reschedule"]),
  message: z.string().trim().max(500).optional(),
});

/**
 * POST /api/visits/:id/tenant — the person who booked the visit cancels it or asks for another time.
 * Only their own visit (matched by their account email). Rescheduling doesn't move the visit by itself:
 * it reopens the request so the agent books a new time, and the agent gets an email.
 */
export const POST = handle(async (req: Request, ctx: RouteContext<"/api/visits/[id]/tenant">) => {
  assertSameOrigin(req);
  const { id } = await ctx.params;
  const { supabase, user, profile } = await requireUser();
  const b = await parseBody(req, schema);
  if (!isServiceRoleConfigured()) throw new ApiError(503, "not_configured");

  // RLS: people only see visits sent to their own email
  const { data: visit } = await supabase
    .from("visits")
    .select("id, lead_id, agent_id, tenant_name, tenant_email, starts_at, status, notes, properties(title)")
    .eq("id", id)
    .single();
  if (!visit || visit.tenant_email.toLowerCase() !== (user.email ?? "").toLowerCase()) throw new ApiError(404, "not_found");
  if (visit.status !== "scheduled") throw new ApiError(409, "not_scheduled");

  const db = supabaseAdmin();
  const note = `[${b.action === "cancel" ? "Cancelled by tenant" : "Tenant asked for another time"}] ${b.message ?? ""}`.trim();
  const { error } = await db
    .from("visits")
    .update({ status: "cancelled", notes: [visit.notes, note].filter(Boolean).join("\n") })
    .eq("id", id);
  if (error) throw new ApiError(400, "update_failed", error.message);
  if (visit.lead_id) {
    await db
      .from("assistant_leads")
      .update({ status: b.action === "reschedule" ? "contacted" : "closed" })
      .eq("id", visit.lead_id);
    await db.from("activity_log").insert({
      actor_id: user.id,
      entity: "lead",
      entity_id: visit.lead_id,
      action: b.action === "cancel" ? "tenant_cancelled_visit" : "tenant_reschedule",
      details: b.message ? { message: b.message } : {},
    });
  }

  after(async () => {
    const [agent] = visit.agent_id ? await staffContacts([visit.agent_id]) : [];
    if (!agent) return;
    const titles = ((visit.properties as { title?: Record<string, string> } | null)?.title ?? null);
    const m = visitChangeToAgent({
      lang: agent.lang,
      tenant: visit.tenant_name,
      action: b.action,
      message: b.message,
      homeTitle: titles?.[agent.lang] ?? titles?.en,
      startsAt: visit.starts_at,
    });
    await sendEmail({ to: agent.email, ...m, template: "visit_change_to_agent", relatedId: id, simulate: profile.is_demo });
  });
  return json({ ok: true });
});
