import { ApiError, assertSameOrigin, clientIp, parseBody, rateLimit } from "@/lib/server/api";
import { done, fail, formLang } from "@/lib/server/auth-forms";
import { env, isSupabaseConfigured } from "@/lib/server/env";
import { forgotPasswordSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * POST /api/auth/forgot — emails a link to choose a new password.
 * Always answers the same way, whether or not the email has an account.
 */
export async function POST(req: Request) {
  const lang = await formLang(req);
  try {
    assertSameOrigin(req);
    if (!isSupabaseConfigured()) throw new ApiError(503, "not_configured");
    await rateLimit(`forgot:${clientIp(req)}`, 5, 60 * 60 * 1000);
    const { email, lang: l } = await parseBody(req, forgotPasswordSchema);
    const supabase = await supabaseForUser();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(`/${l}/reset-password`)}`,
    });
    if (error) console.error("[forgot]", error.message);
    return done(req, { ok: true }, `/${lang}/forgot-password?sent=1`);
  } catch (err) {
    return fail(req, err, `/${lang}/forgot-password`);
  }
}
