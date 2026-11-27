import { ApiError, assertSameOrigin, forbidDemo, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { settingsSchema } from "@/lib/server/schemas";

/** GET /api/admin/settings — agents and admins (agents need the commission %). */
export const GET = handle(async () => {
  const { supabase } = await requireUser("agent", "admin");
  const { data, error } = await supabase.from("settings").select("commission_percent, updated_at").single();
  if (error) throw new ApiError(500, "query_failed", error.message);
  return json({ data });
});

/**
 * PATCH /api/admin/settings — admin sets the agency commission %.
 * Applies automatically to every rental created from now on; existing rentals keep
 * the % they were agreed at (stored on each rental).
 */
export const PATCH = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, profile } = await requireUser("admin");
  forbidDemo(profile);
  const { commissionPercent } = await parseBody(req, settingsSchema);
  const { data, error } = await supabase
    .from("settings")
    .update({ commission_percent: commissionPercent, updated_by: profile.id })
    .eq("id", true)
    .select("commission_percent, updated_at")
    .single();
  if (error) throw new ApiError(400, "update_failed", error.message);
  return json({ data });
});
