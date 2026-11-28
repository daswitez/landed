import { NextResponse } from "next/server";
import { ApiError, assertSameOrigin, clientIp, rateLimit } from "@/lib/server/api";
import { formLang } from "@/lib/server/auth-forms";
import { env, isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";
import { DEMO_ACCOUNTS } from "@/lib/server/demo";


/**
 * POST /api/auth/demo (form: role=tenant|searcher|agent|admin|viewer) — signs into a demo account so anyone can try
 * the product without signing up. The password lives only on the server (DEMO_PASSWORD).
 * Demo accounts can't delete, change the team or send real emails (see forbidDemo / sendEmail).
 */
export async function POST(req: Request) {
  const lang = await formLang(req);
  try {
    assertSameOrigin(req);
    if (!isSupabaseConfigured() || !env.demoPassword) throw new ApiError(503, "demo_unavailable");
    await rateLimit(`demo:${clientIp(req)}`, 20, 15 * 60 * 1000);
    const form = await req.formData().catch(() => null);
    const role = String(form?.get("role") ?? "") as keyof typeof DEMO_ACCOUNTS;
    const account = DEMO_ACCOUNTS[role];
    if (!account) throw new ApiError(400, "invalid_input");
    const supabase = await supabaseForUser();
    const { error } = await supabase.auth.signInWithPassword({ email: account.email, password: env.demoPassword });
    if (error) throw new ApiError(503, "demo_unavailable", error.message);
    return NextResponse.redirect(new URL(`/${lang}${account.landing}`, req.url), 303);
  } catch (err) {
    const code = err instanceof ApiError ? err.code : "internal_error";
    return NextResponse.redirect(new URL(`/${lang}/sign-in?error=${code}`, req.url), 303);
  }
}
