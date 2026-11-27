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
};

export const isSupabaseConfigured = () => Boolean(env.supabaseUrl && env.supabaseAnonKey);
export const isServiceRoleConfigured = () => Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
export const isDeepseekConfigured = () => Boolean(env.deepseekApiKey);
export const isTravelTimeConfigured = () => Boolean(env.traveltimeAppId && env.traveltimeApiKey);
