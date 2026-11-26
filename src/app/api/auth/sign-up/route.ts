import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit } from "@/lib/server/api";
import { env } from "@/lib/server/env";
import { signUpSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";

/**
 * POST /api/auth/sign-up — people moving (tenant) or owners. The role travels as metadata
 * and the database trigger only accepts tenant/owner; agents and admins are promoted by an admin.
 */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  rateLimit(`sign-up:${clientIp(req)}`, 5, 60 * 60 * 1000);
  const b = await parseBody(req, signUpSchema);
  const supabase = await supabaseForUser();
  const { data, error } = await supabase.auth.signUp({
    email: b.email,
    password: b.password,
    options: {
      data: { full_name: b.fullName, role: b.accountType, lang: b.lang },
      emailRedirectTo: `${env.siteUrl}/api/auth/callback?next=/${b.lang}`,
    },
  });
  if (error) throw new ApiError(400, "sign_up_failed", error.message);
  return json({ needsEmailConfirmation: !data.session }, 201);
});
