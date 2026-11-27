import { after } from "next/server";
import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit, requireUser } from "@/lib/server/api";
import { isServiceRoleConfigured } from "@/lib/server/env";
import { leadSchema } from "@/lib/server/schemas";
import { supabaseAdmin, supabaseForUser } from "@/lib/server/supabase";
import { cityStaffIds, sendEmail, staffContacts } from "@/lib/server/email";
import { leadReceived, leadToAgent } from "@/lib/server/email-templates";

/**
 * POST /api/leads — a person asks about a home (visit / apply / question) or writes to us.
 * Validated here, then stored with the server key in the agents' queue (assistant_leads).
 * The agent answers by email; nothing is booked or approved automatically.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await rateLimit(`lead:${clientIp(req)}`, 8, 10 * 60 * 1000);
  const b = await parseBody(req, leadSchema);
  if (b.website) return json({ ok: true }, 201); // honeypot: pretend it worked
  if (!isServiceRoleConfigured()) throw new ApiError(503, "not_configured");

  const db = supabaseAdmin();
  let property: { id: string; city_id: string; agent_id: string; title: Record<string, string> } | null = null;
  if (b.slug) {
    const { data } = await db.from("public_properties").select("id, city_id, agent_id, title").eq("slug", b.slug).maybeSingle();
    if (!data) throw new ApiError(404, "unknown_home");
    property = data;
  }

  // Signed in? Link the lead to the account so the person can see it later.
  const {
    data: { user },
  } = await (await supabaseForUser()).auth.getUser();

  const { data: lead, error } = await db.from("assistant_leads").insert({
    intent: b.intent,
    lang: b.lang,
    property_id: property?.id ?? null,
    city_id: property?.city_id ?? null,
    assigned_agent_id: property?.agent_id ?? null, // the agent who visited the home
    user_id: user?.id ?? null,
    full_name: b.name,
    email: b.email,
    phone: b.phone,
    notes: b.message,
    preferred_times: b.preferredTimes,
    move_in: b.moveIn,
    months: b.months,
    situation: b.situation,
    home_time_zone: b.timeZone,
  }).select("id").single();
  if (error) {
    console.error("[leads] insert", error.message);
    throw new ApiError(500, "insert_failed");
  }
  // After the response: confirm to the person, tell the agent (or the city's team / admins).
  after(async () => {
    const homeTitle = property?.title?.[b.lang] ?? property?.title?.en ?? null;
    const agentIds = property?.agent_id ? [property.agent_id] : await cityStaffIds(property?.city_id ?? "");
    const agents = await staffContacts(agentIds);
    const mine = leadReceived({ lang: b.lang, name: b.name, agent: agents[0]?.name.split(" ")[0] ?? "Landed", homeTitle });
    await sendEmail({ to: b.email, ...mine, template: "lead_received", relatedId: lead?.id });
    for (const a of agents) {
      const m = leadToAgent({ lang: a.lang, intent: b.intent, name: b.name, email: b.email, homeTitle, message: b.message, times: b.preferredTimes, moveIn: b.moveIn });
      await sendEmail({ to: a.email, ...m, template: "lead_to_agent", relatedId: lead?.id });
    }
  });
  return json({ ok: true }, 201);
});

/** GET /api/leads?status=new&intent=visit — the staff queue. */
export const GET = handle(async (req: Request) => {
  const { supabase } = await requireUser("agent", "admin");
  const p = new URL(req.url).searchParams;
  let q = supabase
    .from("assistant_leads")
    .select("*, properties(slug, title)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (p.get("status")) q = q.eq("status", p.get("status")!);
  if (p.get("intent")) q = q.eq("intent", p.get("intent")!);
  const { data, error } = await q;
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data });
});
