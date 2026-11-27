import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "./api";
import { logActivity } from "./activity";
import { sendEmail, staffContacts } from "./email";
import { visitScheduled, visitToAgent } from "./email-templates";
import { googleCalendarLink, visitIcs } from "./ics";

/** A private video room per visit (Jitsi needs no accounts). */
export const meetingRoom = () => `https://meet.jit.si/landed-${crypto.randomUUID().slice(0, 13)}`;

export type BookVisit = {
  leadId?: string | null;
  propertyId?: string | null;
  agentId: string;
  tenantName: string;
  tenantEmail: string;
  tenantTimeZone?: string | null;
  lang: "en" | "pt" | "es";
  startsAt: string;
  durationMin?: number;
  meetingUrl?: string | null;
  notes?: string | null;
  bookedBy: "agent" | "tenant" | "assistant";
  actorId?: string | null;
  simulateEmails?: boolean;
};

/** Postgres exclusion violation = that agent already has a visit at that time. */
const isClash = (e: { code?: string } | null) => e?.code === "23P01";

/**
 * Books a video visit (from the panel, the home page or the assistant). The database refuses
 * overlapping visits for the same agent; both people get the details plus a calendar invite.
 */
export async function bookVisit(db: SupabaseClient, b: BookVisit, after: (fn: () => Promise<void>) => void) {
  const { data: visit, error } = await db
    .from("visits")
    .insert({
      lead_id: b.leadId ?? null,
      property_id: b.propertyId ?? null,
      agent_id: b.agentId,
      tenant_name: b.tenantName,
      tenant_email: b.tenantEmail,
      tenant_time_zone: b.tenantTimeZone ?? null,
      lang: b.lang,
      starts_at: b.startsAt,
      duration_min: b.durationMin ?? 30,
      meeting_url: b.meetingUrl || meetingRoom(),
      notes: b.notes ?? null,
      booked_by: b.bookedBy,
    })
    .select("*, properties(title)")
    .single();
  if (isClash(error)) throw new ApiError(409, "slot_taken", "That time was just taken");
  if (error || !visit) throw new ApiError(400, "insert_failed", error?.message);

  if (b.leadId) {
    await db.from("assistant_leads").update({ status: "visit_scheduled", assigned_agent_id: b.agentId }).eq("id", b.leadId);
    await logActivity(db, b.actorId ?? b.agentId, "lead", b.leadId, "visit_booked", { at: visit.starts_at, by: b.bookedBy });
  }
  await logActivity(db, b.actorId ?? b.agentId, "visit", visit.id, "booked", { at: visit.starts_at, by: b.bookedBy });

  after(() => sendVisitEmails(visit, { simulate: b.simulateEmails }));
  return visit;
}

type VisitRow = {
  id: string;
  agent_id: string;
  tenant_name: string;
  tenant_email: string;
  tenant_time_zone: string | null;
  lang: "en" | "pt" | "es";
  starts_at: string;
  duration_min: number;
  meeting_url: string;
  properties?: { title?: Record<string, string> } | null;
};

/** Details + .ics to the person and to the agent (also used after a reschedule). */
export async function sendVisitEmails(visit: VisitRow, o: { simulate?: boolean; rescheduled?: boolean; sequence?: number } = {}) {
  const titles = visit.properties?.title ?? null;
  const [agent] = await staffContacts([visit.agent_id]);
  const homeTitle = titles?.[visit.lang] ?? titles?.en ?? null;
  const calTitle = `Landed · ${homeTitle ?? "Video visit"}`;
  const ics = visitIcs({ id: visit.id, startsAt: visit.starts_at, minutes: visit.duration_min, title: calTitle, description: homeTitle ?? "", url: visit.meeting_url, sequence: o.sequence });
  const toPerson = visitScheduled({
    lang: visit.lang,
    name: visit.tenant_name.split(" ")[0],
    agent: (agent?.name ?? "Landed").split(" ")[0],
    homeTitle,
    startsAt: visit.starts_at,
    tz: visit.tenant_time_zone,
    minutes: visit.duration_min,
    url: visit.meeting_url,
    calendarUrl: googleCalendarLink({ startsAt: visit.starts_at, minutes: visit.duration_min, title: calTitle, url: visit.meeting_url }),
    rescheduled: o.rescheduled,
  });
  await sendEmail({ to: visit.tenant_email, ...toPerson, template: o.rescheduled ? "visit_rescheduled" : "visit_scheduled", relatedId: visit.id, simulate: o.simulate, attachments: [ics] });
  if (agent) {
    const m = visitToAgent({ lang: agent.lang, tenant: visit.tenant_name, homeTitle: titles?.[agent.lang] ?? homeTitle, startsAt: visit.starts_at, minutes: visit.duration_min, url: visit.meeting_url });
    await sendEmail({ to: agent.email, ...m, template: "visit_to_agent", relatedId: visit.id, simulate: o.simulate, attachments: [ics] });
  }
}
