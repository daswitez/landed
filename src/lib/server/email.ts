import "server-only";
import { env, isServiceRoleConfigured } from "./env";
import { supabaseAdmin } from "./supabase";
import { isDemoEmail } from "./demo";
import nodemailer from "nodemailer";

const smtpReady = () => Boolean(env.smtpHost && env.smtpUser && env.smtpPass);
let transport: ReturnType<typeof nodemailer.createTransport> | null = null;
function smtp() {
  // 465 = TLS from the start; 587 = STARTTLS (required, never plain text)
  transport ??= nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    requireTLS: env.smtpPort !== 465,
    auth: { user: env.smtpUser, pass: env.smtpPass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transport;
}

export type Attachment = { filename: string; content: string; contentType?: string };
export type Email = { to: string; subject: string; html: string; template: string; relatedId?: string | null; /** e.g. the action was done from a demo account */ simulate?: boolean; attachments?: Attachment[] };

/** "Landed <hola@x.com>" -> { name, email } */
function parseFrom(from: string) {
  const m = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  return m ? { name: m[1].replace(/^"|"$/g, "") || undefined, email: m[2] } : { name: undefined, email: from.trim() };
}

/** One provider call; returns null when it went out, or the error text. */
async function deliver(e: Email): Promise<string | null> {
  if (smtpReady()) {
    await smtp().sendMail({
      from: env.emailFrom,
      to: e.to,
      subject: e.subject,
      html: e.html,
      attachments: e.attachments?.map((a) => ({ filename: a.filename, content: a.content, encoding: "base64", contentType: a.contentType })),
    });
    return null;
  }
  const signal = AbortSignal.timeout(10_000);
  let res: Response;
  if (env.brevoApiKey) {
    // https://developers.brevo.com/reference/sendtransacemail
    res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.brevoApiKey, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        sender: parseFrom(env.emailFrom),
        to: [{ email: e.to }],
        subject: e.subject,
        htmlContent: e.html,
        ...(e.attachments?.length ? { attachment: e.attachments.map((a) => ({ name: a.filename, content: a.content })) } : {}),
      }),
      signal,
    });
  } else {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resendApiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.emailFrom, to: [e.to], subject: e.subject, html: e.html, ...(e.attachments?.length ? { attachments: e.attachments.map((a) => ({ filename: a.filename, content: a.content, content_type: a.contentType })) } : {}) }),
      signal,
    });
  }
  return res.ok ? null : (await res.text()).slice(0, 300) || `http_${res.status}`;
}

/**
 * Sends an email through SMTP (SMTP_*), Brevo (BREVO_API_KEY) or Resend (RESEND_API_KEY); with none, records it
 * as "simulated". Every email is logged in email_log so the team can see what went out from the panel.
 * Best effort: it never throws, so a failed email never breaks the action that triggered it.
 */
export async function sendEmail(e: Email) {
  let status: "sent" | "simulated" | "failed" = "simulated";
  let error: string | null = null;
  if ((smtpReady() || env.brevoApiKey || env.resendApiKey) && !e.simulate && !isDemoEmail(e.to)) {
    try {
      error = await deliver(e);
      status = error ? "failed" : "sent";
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
