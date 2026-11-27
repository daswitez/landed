import { ApiError, assertSameOrigin, clientIp, parseBody, rateLimit } from "@/lib/server/api";
import { done, fail, formLang, safePath } from "@/lib/server/auth-forms";
import { isSupabaseConfigured } from "@/lib/server/env";
import { signInSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";

/** POST /api/auth/sign-in — sets the session as httpOnly cookies; tokens never reach JS. */
export async function POST(req: Request) {
  const lang = await formLang(req);
  try {
    assertSameOrigin(req);
    if (!isSupabaseConfigured()) throw new ApiError(503, "not_configured");
    await rateLimit(`sign-in:${clientIp(req)}`, 10, 15 * 60 * 1000);
    const { email, password, next } = await parseBody(req, signInSchema);
    const supabase = await supabaseForUser();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error?.code === "email_not_confirmed") throw new ApiError(403, "email_not_confirmed");
    // Same message for unknown email and wrong password.
    if (error || !data.user) throw new ApiError(401, "invalid_credentials");

    const { data: profile } = await supabase.from("profiles").select("role, full_name, preferred_lang").eq("id", data.user.id).single();
    // After signing in, people land on the home page (or wherever they were going)
    const to = safePath(next, `/${lang}`);
    return done(req, { user: { id: data.user.id, email: data.user.email, ...profile }, next: to }, to);
  } catch (err) {
    return fail(req, err, `/${lang}/sign-in`);
  }
}
