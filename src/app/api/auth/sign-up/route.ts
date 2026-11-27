import { ApiError, assertSameOrigin, clientIp, parseBody, rateLimit } from "@/lib/server/api";
import { done, fail, formLang } from "@/lib/server/auth-forms";
import { env, isSupabaseConfigured } from "@/lib/server/env";
import { signUpSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * POST /api/auth/sign-up — people moving (tenant) or owners. The role travels as metadata
 * and the database trigger only accepts tenant/owner; agents and admins are promoted by an admin.
 * With "Confirm email" on, Supabase sends a link that lands on /api/auth/callback.
 */
export async function POST(req: Request) {
  const lang = await formLang(req);
  try {
    assertSameOrigin(req);
    if (!isSupabaseConfigured()) throw new ApiError(503, "not_configured");
    await rateLimit(`sign-up:${clientIp(req)}`, 5, 60 * 60 * 1000);
    const b = await parseBody(req, signUpSchema);
    const supabase = await supabaseForUser();
    const { data, error } = await supabase.auth.signUp({
      email: b.email,
      password: b.password,
      options: {
        data: { full_name: b.fullName, role: b.accountType, lang: b.lang },
        emailRedirectTo: `${env.siteUrl}/api/auth/callback?next=${encodeURIComponent(`/${b.lang}/account?welcome=1`)}`,
      },
    });
    if (error) {
      const code = /password/i.test(error.message) ? "weak_password" : error.status === 429 ? "rate_limited" : "sign_up_failed";
      console.error("[sign-up]", error.message);
      throw new ApiError(error.status === 429 ? 429 : 400, code);
    }
    // With email confirmation on, an existing email also "succeeds" (no account enumeration).
    const needsEmailConfirmation = !data.session;
    return done(req, { needsEmailConfirmation }, needsEmailConfirmation ? `/${lang}/sign-up/check-email` : `/${lang}/account`, 201);
  } catch (err) {
    return fail(req, err, `/${lang}/sign-up`);
  }
}
