import "server-only";
import { env, isServiceRoleConfigured } from "./env";
import { supabaseAdmin } from "./supabase";
import { isDemoEmail } from "./demo";

export type Attachment = { filename: string; content: string; contentType?: string };
export type Email = { to: string; subject: string; html: string; template: string; relatedId?: string | null; /** e.g. the action was done from a demo account */ simulate?: boolean; attachments?: Attachment[] };

/**
 * Sends an email through Resend when RESEND_API_KEY is set; otherwise records it as "simulated".
 * Every email is logged in email_log so the team can see what went out from the panel.
 * Best effort: it never throws, so a failed email never breaks the action that triggered it.
 */
export async function sendEmail(e: Email) {
  let status: "sent" | "simulated" | "failed" = "simulated";
  let error: string | null = null;
  if (env.resendApiKey && !e.simulate && !isDemoEmail(e.to)) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: env.emailFrom, to: [e.to], subject: e.subject, html: e.html, ...(e.attachments?.length ? { attachments: e.attachments.map((a) => ({ filename: a.filename, content: a.content, content_type: a.contentType })) } : {}) }),
        signal: AbortSignal.timeout(10_000),
      });
      status = res.ok ? "sent" : "failed";
      if (!res.ok) error = (await res.text()).slice(0, 300);
    } catch (err) {
      status = "failed";
      error = err instanceof Error ? err.message : "send_failed";
    }
  }
  if (isServiceRoleConfigured()) {
    const { error: logErr } = await supabaseAdmin()
      .from("email_log")
      .insert({ to_email: e.to, subject: e.subject, html: e.html, template: e.template, related_id: e.relatedId ?? null, status, error });
    if (logErr) console.error("[email] log", logErr.message);
  }
  return status;
}

/** Email + name of staff members (service key; auth.users is never exposed to the browser). */
export async function staffContacts(ids: string[]) {
  if (!isServiceRoleConfigured() || !ids.length) return [];
  const db = supabaseAdmin();
  const { data: profiles } = await db.from("profiles").select("id, full_name, preferred_lang").in("id", ids);
  const out: { id: string; email: string; name: string; lang: "en" | "pt" | "es" }[] = [];
  for (const p of profiles ?? []) {
    const { data } = await db.auth.admin.getUserById(p.id);
    if (data.user?.email) out.push({ id: p.id, email: data.user.email, name: p.full_name ?? data.user.email, lang: (p.preferred_lang as "en") ?? "en" });
  }
  return out;
}

/** Agents of a city (plus admins) — who to tell about a new owner request. */
export async function cityStaffIds(cityId: string) {
  if (!isServiceRoleConfigured()) return [];
  const { data } = await supabaseAdmin().from("profiles").select("id, role, city_id").in("role", ["agent", "admin"]);
  return (data ?? []).filter((p) => p.role === "admin" || p.city_id === cityId).map((p) => p.id);
}
