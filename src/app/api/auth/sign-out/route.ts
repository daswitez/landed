import { assertSameOrigin, json } from "@/lib/server/api";
import { formLang, wantsJson } from "@/lib/server/auth-forms";
import { isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";
import { NextResponse } from "next/server";

/** POST /api/auth/sign-out — clears the session cookies and this site's browser storage. */
export async function POST(req: Request) {
  const lang = await formLang(req);
  assertSameOrigin(req);
  if (isSupabaseConfigured()) await (await supabaseForUser()).auth.signOut();
  const res = wantsJson(req) ? json({ ok: true }) : NextResponse.redirect(new URL(`/${lang}`, req.url), 303);
  // Wipe this site's browser storage (e.g. the assistant chat kept in sessionStorage) so the next
  // person on this device doesn't see it. Cookies are handled by signOut() above.
  res.headers.set("Clear-Site-Data", '"storage"');
  return res;
}
