import "server-only";

/**
 * Server-only configuration. None of these use the NEXT_PUBLIC_ prefix, so Next.js
 * never inlines them into browser bundles. The browser only talks to /api/*.
 */
export const env = {
  supabaseUrl: process.env.SUPABASE_URL ?? "",
  // New Supabase keys (sb_publishable_… / sb_secret_…); legacy anon/service_role names still work.
  supabaseAnonKey: process.env.SUPABASE_PUBLISHABLE_KEY ?? process.env.SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  deepseekApiKey: process.env.DEEPSEEK_API_KEY ?? "",
  deepseekModel: process.env.DEEPSEEK_MODEL ?? "deepseek-chat",
  traveltimeAppId: process.env.TRAVELTIME_APP_ID ?? "",
  traveltimeApiKey: process.env.TRAVELTIME_API_KEY ?? "",
  siteUrl: process.env.SITE_URL ?? "http://localhost:3100",
  // Optional: real emails through Brevo (preferred when set) or Resend. Without a key, emails are
  // logged as "simulated" in the panel. EMAIL_FROM must be a sender verified with that provider.
  brevoApiKey: process.env.BREVO_API_KEY ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Landed <onboarding@resend.dev>",
  // Shared password of the demo accounts (created by scripts/seed-demo.mjs). Never sent to the browser.
  demoPassword: process.env.DEMO_PASSWORD ?? "",
  // Shared secret for scheduled jobs (Vercel Cron sends it as "Authorization: Bearer …")
  cronSecret: process.env.CRON_SECRET ?? "",
};

export const isSupabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
export const isServiceRoleConfigured = () => Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
export const isDeepseekConfigured = () => Boolean(env.deepseekApiKey);
export const isTravelTimeConfigured = () => Boolean(env.traveltimeAppId && env.traveltimeApiKey);
