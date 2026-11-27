import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { done, fail, formLang } from "@/lib/server/auth-forms";
import { profileUpdateSchema } from "@/lib/server/schemas";

const FIELDS = "id, role, full_name, phone, preferred_lang, situation, move_in, stay_months, budget_max, timezone, about";

/** GET /api/me: the signed-in user's profile (401 if signed out). */
export const GET = handle(async () => {
  const { user, supabase } = await requireUser();
  const { data: profile } = await supabase.from("profiles").select(FIELDS).eq("id", user.id).single();
  return json({ user: { id: user.id, email: user.email }, profile });
});

/**
 * POST /api/me: update your own profile. Only these fields; the role is guarded by a
 * database trigger. Works as a plain form post too (redirects back to the account page).
 */
export async function POST(req: Request) {
  const lang = await formLang(req);
  try {
    assertSameOrigin(req);
    const { user, supabase } = await requireUser();
    const b = await parseBody(req, profileUpdateSchema);
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: b.fullName,
        phone: b.phone ?? null,
        preferred_lang: b.preferredLang,
        situation: b.situation ?? null,
        move_in: b.moveIn ?? null,
        stay_months: b.stayMonths ?? null,
        budget_max: b.budgetMax ?? null,
        timezone: b.timezone ?? null,
        about: b.about ?? null,
      })
      .eq("id", user.id);
    if (error) {
      console.error("[me] update", error.message);
      throw new ApiError(500, "save_failed");
    }
    return done(req, { ok: true }, `/${lang}/account?saved=1`);
  } catch (err) {
    return fail(req, err, `/${lang}/account`);
  }
}
