import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * GET /api/auth/callback?code=…&next=/es — email confirmation / magic-link landing.
 * Exchanges the one-time code for a session cookie, then redirects inside the site only.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/";
  // Only same-site relative paths: avoids open redirects like next=//evil.com
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";

  if (code && isSupabaseConfigured()) {
    const supabase = await supabaseForUser();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(safeNext, url.origin));
  }
  return NextResponse.redirect(new URL(`${safeNext}?auth=failed`, url.origin));
}
