import { assertSameOrigin, handle, json } from "@/lib/server/api";
import { supabaseForUser } from "@/lib/server/supabase";

/** POST /api/auth/sign-out — clears the session cookies. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const supabase = await supabaseForUser();
  await supabase.auth.signOut();
  return json({ ok: true });
});
