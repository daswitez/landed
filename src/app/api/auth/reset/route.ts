import { ApiError, assertSameOrigin, parseBody } from "@/lib/server/api";
import { done, fail, formLang } from "@/lib/server/auth-forms";
import { isSupabaseConfigured } from "@/lib/server/env";
import { resetPasswordSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";
import { isDemoEmail } from "@/lib/server/demo";

/** POST /api/auth/reset — sets a new password for the session opened by the email link. */
export async function POST(req: Request) {
  const lang = await formLang(req);
  try {
    assertSameOrigin(req);
    if (!isSupabaseConfigured()) throw new ApiError(503, "not_configured");
    const { password } = await parseBody(req, resetPasswordSchema);
    const supabase = await supabaseForUser();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new ApiError(401, "link_expired");
    // Demo accounts share one password: nobody may change it
    if (isDemoEmail(user.email)) throw new ApiError(403, "demo_readonly");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      console.error("[reset]", error.message);
      throw new ApiError(400, /password/i.test(error.message) ? "weak_password" : "reset_failed");
    }
    return done(req, { ok: true, next: `/${lang}/account` }, `/${lang}/account?password=1`);
  } catch (err) {
    return fail(req, err, `/${lang}/reset-password`);
  }
}
