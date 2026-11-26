import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit } from "@/lib/server/api";
import { signInSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";

/** POST /api/auth/sign-in — sets the session as httpOnly cookies; tokens never reach JS. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  rateLimit(`sign-in:${clientIp(req)}`, 10, 15 * 60 * 1000);
  const { email, password } = await parseBody(req, signInSchema);
  const supabase = await supabaseForUser();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  // Same message for unknown email and wrong password.
  if (error || !data.user) throw new ApiError(401, "invalid_credentials");

  const { data: profile } = await supabase.from("profiles").select("role, full_name, preferred_lang").eq("id", data.user.id).single();
  return json({ user: { id: data.user.id, email: data.user.email, ...profile } });
});
