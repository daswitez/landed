import { after } from "next/server";
import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit } from "@/lib/server/api";
import { isServiceRoleConfigured } from "@/lib/server/env";
import { selfBookSchema } from "@/lib/server/schemas";
import { freeSlots } from "@/lib/server/slots";
import { supabaseAdmin, supabaseForUser } from "@/lib/server/supabase";
import { bookVisit } from "@/lib/server/visits";
import { isDemoEmail } from "@/lib/server/demo";

/**
 * POST /api/visits/book — a person books a free slot on a home page, with no back-and-forth.
 * The slot must be one of the agent's free slots right now; the database also refuses overlaps.
 * Creates the request (status "visit booked") and the visit, and emails both with an invite.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await rateLimit(`book:${clientIp(req)}`, 6, 60 * 60 * 1000);
  const b = await parseBody(req, selfBookSchema);
  if (b.website) return json({ ok: true }, 201); // honeypot
  if (!isServiceRoleConfigured()) throw new ApiError(503, "not_configured");

  const db = supabaseAdmin();
  const { data: home } = await db.from("public_properties").select("id, city_id, agent_id").eq("slug", b.slug).maybeSingle();
  if (!home) throw new ApiError(404, "unknown_home");
  const slots = await freeSlots(home.agent_id);
  const wanted = new Date(b.startsAt).toISOString();
  if (!slots.includes(wanted)) throw new ApiError(409, "slot_taken", "That time isn't free any more");

  const sb = await supabaseForUser();
  const { data: auth } = await sb.auth.getUser();
  const { data: me } = auth.user ? await sb.from("profiles").select("*").eq("id", auth.user.id).maybeSingle() : { data: null };

  const { data: lead, error } = await db
    .from("assistant_leads")
    .insert({
      intent: "visit",
      status: "visit_scheduled",
      lang: b.lang,
      property_id: home.id,
      city_id: home.city_id,
      assigned_agent_id: home.agent_id,
      user_id: auth.user?.id ?? null,
      full_name: b.name,
      email: b.email,
      phone: b.phone,
      notes: b.notes,
      home_time_zone: b.timeZone,
    })
    .select("id")
    .single();
  if (error || !lead) throw new ApiError(500, "insert_failed", error?.message);

  try {
    const visit = await bookVisit(
      db,
      {
        leadId: lead.id,
        propertyId: home.id,
        agentId: home.agent_id,
        tenantName: b.name,
        tenantEmail: b.email,
        tenantTimeZone: b.timeZone,
        lang: b.lang,
        startsAt: wanted,
        notes: b.notes,
        bookedBy: "tenant",
        actorId: auth.user?.id ?? home.agent_id,
        simulateEmails: Boolean(me?.is_demo) || isDemoEmail(b.email),
      },
      after,
    );
    return json({ ok: true, startsAt: visit.starts_at, meetingUrl: visit.meeting_url }, 201);
  } catch (err) {
    // Someone took the slot in between: keep it as a normal visit request for the agent
    await db.from("assistant_leads").update({ status: "new", preferred_times: `Wanted ${wanted} (taken)` }).eq("id", lead.id);
    throw err;
  }
});
