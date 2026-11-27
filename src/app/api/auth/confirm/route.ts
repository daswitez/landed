import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { isSupabaseConfigured } from "@/lib/server/env";
import { safePath } from "@/lib/server/auth-forms";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * GET /api/auth/confirm?token_hash=…&type=invite&next=/es/reset-password — links we build ourselves
 * (team invites). Verifies the one-time token server-side and starts a session in cookies.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = safePath(url.searchParams.get("next"), "/");
  if (tokenHash && type && isSupabaseConfigured()) {
    const supabase = await supabaseForUser();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    console.error("[confirm]", error.message);
  }
  const lang = next.match(/^\/(en|pt|es)(\/|$)/)?.[1] ?? "en";
  return NextResponse.redirect(new URL(`/${lang}/sign-in?error=link_failed`, url.origin));
}
