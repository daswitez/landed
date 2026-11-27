import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit, requireUser } from "@/lib/server/api";
import { savedHomeSchema } from "@/lib/server/schemas";
import { supabaseForUser } from "@/lib/server/supabase";
import { getApartment } from "@/lib/data/listings";

/** GET /api/saved: the slugs this person saved, newest first. Signed out: an empty list, not an error. */
export const GET = handle(async () => {
  const supabase = await supabaseForUser();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return json({ signedIn: false, slugs: [] });
  const { data, error } = await supabase
    .from("saved_homes")
    .select("home_slug")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error) throw new ApiError(500, "read_failed", error.message);
  return json({ signedIn: true, slugs: data.map((r) => r.home_slug) });
});

/** POST /api/saved { slug }: save a home. Saving twice is fine. */
export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  await rateLimit(`saved:${clientIp(req)}`, 60, 60 * 1000);
  const { user, supabase } = await requireUser();
  const { slug } = await parseBody(req, savedHomeSchema);
  if (!(await getApartment(slug))) throw new ApiError(404, "unknown_home");
  const { error } = await supabase
    .from("saved_homes")
    .upsert({ user_id: user.id, home_slug: slug }, { onConflict: "user_id,home_slug", ignoreDuplicates: true });
  if (error) throw new ApiError(500, "save_failed", error.message);
  return json({ ok: true }, 201);
});

/** DELETE /api/saved?slug=…: remove a saved home. */
export const DELETE = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { user, supabase } = await requireUser();
  const parsed = savedHomeSchema.safeParse({ slug: new URL(req.url).searchParams.get("slug") });
  if (!parsed.success) throw new ApiError(400, "invalid_input");
  const { error } = await supabase.from("saved_homes").delete().eq("user_id", user.id).eq("home_slug", parsed.data.slug);
  if (error) throw new ApiError(500, "delete_failed", error.message);
  return json({ ok: true });
});
