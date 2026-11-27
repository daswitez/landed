import { after } from "next/server";
import { logActivity } from "@/lib/server/activity";
import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { visitCreateSchema } from "@/lib/server/schemas";
import { sendEmail, staffContacts } from "@/lib/server/email";
import { visitScheduled, visitToAgent } from "@/lib/server/email-templates";

/** A private video room per visit (Jitsi needs no accounts; replace with Meet/Zoom later). */
const meetingRoom = () => `https://meet.jit.si/landed-${crypto.randomUUID().slice(0, 13)}`;

/**
 * POST /api/visits — staff book a video visit. The request (if any) moves to "visit booked",
 * and both the person (in their time zone) and the agent get the details by email.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, visitCreateSchema);

  const { data: visit, error } = await supabase
    .from("visits")
    .insert({
      lead_id: b.leadId ?? null,
      property_id: b.propertyId ?? null,
      agent_id: profile.id,
      tenant_name: b.tenantName,
      tenant_email: b.tenantEmail,
      tenant_time_zone: b.tenantTimeZone ?? null,
      lang: b.lang,
      starts_at: b.startsAt,
      duration_min: b.durationMin,
      meeting_url: b.meetingUrl ?? meetingRoom(),
      notes: b.notes ?? null,
    })
    .select("*, properties(title)")
    .single();
  if (error) throw new ApiError(400, "insert_failed", error.message);
  if (b.leadId) {
    await supabase.from("assistant_leads").update({ status: "visit_scheduled", assigned_agent_id: profile.id }).eq("id", b.leadId);
    await logActivity(supabase, profile.id, "lead", b.leadId, "visit_booked", { at: visit.starts_at });
  }
  await logActivity(supabase, profile.id, "visit", visit.id, "booked", { at: visit.starts_at });

  after(async () => {
    const titles = (visit.properties?.title ?? null) as Record<string, string> | null;
    const [agent] = await staffContacts([profile.id]);
    const toPerson = visitScheduled({
      lang: b.lang,
      name: b.tenantName.split(" ")[0],
      agent: (agent?.name ?? "Landed").split(" ")[0],
      homeTitle: titles?.[b.lang] ?? titles?.en,
      startsAt: visit.starts_at,
      tz: b.tenantTimeZone,
      minutes: visit.duration_min,
      url: visit.meeting_url,
    });
    await sendEmail({ to: b.tenantEmail, ...toPerson, template: "visit_scheduled", relatedId: visit.id });
    if (agent) {
      const m = visitToAgent({ lang: agent.lang, tenant: b.tenantName, homeTitle: titles?.[agent.lang] ?? titles?.en, startsAt: visit.starts_at, minutes: visit.duration_min, url: visit.meeting_url });
      await sendEmail({ to: agent.email, ...m, template: "visit_to_agent", relatedId: visit.id });
    }
  });
  return json({ data: visit }, 201);
});
