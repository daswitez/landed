import { z } from "zod";
import { ApiError, assertSameOrigin, forbidDemo, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { env, isServiceRoleConfigured } from "@/lib/server/env";
import { sendEmail } from "@/lib/server/email";
import { agentInvite } from "@/lib/server/email-templates";
import { supabaseAdmin } from "@/lib/server/supabase";

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  fullName: z.string().trim().min(2).max(120),
  role: z.enum(["agent", "admin"]).default("agent"),
  cityId: z.string().min(1).max(40).nullable().optional(),
  languages: z.array(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/)).max(8).default([]),
  lang: z.enum(["en", "pt", "es"]).default("en"),
});

/**
 * POST /api/admin/invite — an admin adds a teammate. Creates the account (no password yet),
 * gives it the role, and emails a one-time link to choose a password. Without an email
 * provider the email is "simulated" and the link shows in the panel's email log.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { profile } = await requireUser("admin");
  forbidDemo(profile);
  if (!isServiceRoleConfigured()) throw new ApiError(503, "not_configured");
  const b = await parseBody(req, inviteSchema);
  const db = supabaseAdmin();

  const { data, error } = await db.auth.admin.generateLink({
    type: "invite",
    email: b.email,
    options: { data: { full_name: b.fullName, lang: b.lang } },
  });
  if (error || !data.user) {
    const exists = /already|registered|exists/i.test(error?.message ?? "");
    throw new ApiError(exists ? 409 : 400, exists ? "already_exists" : "invite_failed", error?.message);
  }

  // The sign-up trigger created a tenant profile: promote it.
  const { error: roleErr } = await db
    .from("profiles")
    .update({ role: b.role, full_name: b.fullName, city_id: b.cityId ?? null, languages: b.languages, preferred_lang: b.lang })
    .eq("id", data.user.id);
  if (roleErr) throw new ApiError(500, "role_failed", roleErr.message);

  const link = `${env.siteUrl}/api/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=invite&next=${encodeURIComponent(`/${b.lang}/reset-password`)}`;
  const mail = agentInvite({ lang: b.lang, name: b.fullName, inviter: profile.full_name ?? "Landed", role: b.role, url: link });
  const status = await sendEmail({ to: b.email, ...mail, template: "agent_invite", relatedId: data.user.id });
  return json({ ok: true, id: data.user.id, email: status }, 201);
});
