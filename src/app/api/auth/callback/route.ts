import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/server/env";
import { safePath } from "@/lib/server/auth-forms";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * GET /api/auth/callback?code=…&next=/es/account — email confirmation and password-reset links.
 * Exchanges the one-time code for a session cookie, then redirects inside the site only.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = safePath(url.searchParams.get("next"), "/");

  if (code && isSupabaseConfigured()) {
    const supabase = await supabaseForUser();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    console.error("[callback]", error.message);
  }
  // The link expired, was used already, or was opened in another browser.
  const lang = next.match(/^\/(en|pt|es)(\/|$)/)?.[1] ?? "en";
  return NextResponse.redirect(new URL(`/${lang}/sign-in?error=link_failed`, url.origin));
}
