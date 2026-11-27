import { handle, json } from "@/lib/server/api";
import { assertCron } from "@/lib/server/cron";
import { sendEmail, staffContacts } from "@/lib/server/email";
import { visitReminder } from "@/lib/server/email-templates";
import { isDemoEmail } from "@/lib/server/demo";
import { supabaseAdmin } from "@/lib/server/supabase";

/**
 * GET /api/cron/reminders — email people before their video visit: the day before (visits in
 * the next 36 h) and 1 hour before (next 75 min). Each reminder goes out once (flag columns),
 * so the job can run as often as you like: daily on Vercel Hobby, hourly on Pro or from GitHub Actions.
 */
export const GET = handle(async (req: Request) => {
  assertCron(req);
  const db = supabaseAdmin();
  const now = Date.now();
  const { data: visits, error } = await db
    .from("visits")
    .select("id, agent_id, tenant_name, tenant_email, tenant_time_zone, lang, starts_at, meeting_url, reminder_24h_at, reminder_1h_at, properties(title)")
    .eq("status", "scheduled")
    .gt("starts_at", new Date(now).toISOString())
    .lt("starts_at", new Date(now + 36 * 3600000).toISOString());
  if (error) throw error;

  let sent = 0;
  for (const v of visits ?? []) {
    const msLeft = Date.parse(v.starts_at) - now;
    const soon = msLeft <= 75 * 60000;
    if (soon ? v.reminder_1h_at : v.reminder_24h_at) continue;
    if (!soon && v.reminder_1h_at) continue;
    const [agent] = await staffContacts([v.agent_id]);
    const titles = ((v.properties as { title?: Record<string, string> } | null)?.title ?? null);
    const m = visitReminder({
      lang: v.lang, name: v.tenant_name.split(" ")[0], agent: (agent?.name ?? "Landed").split(" ")[0],
      homeTitle: titles?.[v.lang] ?? titles?.en, startsAt: v.starts_at, tz: v.tenant_time_zone, url: v.meeting_url, soon,
    });
    await sendEmail({ to: v.tenant_email, ...m, template: soon ? "visit_reminder_1h" : "visit_reminder_24h", relatedId: v.id, simulate: isDemoEmail(v.tenant_email) });
    await db.from("visits").update(soon ? { reminder_1h_at: new Date().toISOString() } : { reminder_24h_at: new Date().toISOString() }).eq("id", v.id);
    sent++;
  }
  return json({ ok: true, checked: visits?.length ?? 0, sent });
});
