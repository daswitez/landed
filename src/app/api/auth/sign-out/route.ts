import { assertSameOrigin, json } from "@/lib/server/api";
import { formLang, wantsJson } from "@/lib/server/auth-forms";
import { isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";
import { NextResponse } from "next/server";

/** POST /api/auth/sign-out — clears the session cookies. */
export async function POST(req: Request) {
  const lang = await formLang(req);
  assertSameOrigin(req);
  if (isSupabaseConfigured()) await (await supabaseForUser()).auth.signOut();
  return wantsJson(req) ? json({ ok: true }) : NextResponse.redirect(new URL(`/${lang}`, req.url), 303);
}
