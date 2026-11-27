import { ApiError, clientIp, handle, json, rateLimit } from "@/lib/server/api";
import { isServiceRoleConfigured } from "@/lib/server/env";
import { freeSlots } from "@/lib/server/slots";
import { supabaseAdmin } from "@/lib/server/supabase";

/**
 * GET /api/visits/slots?slug=… — free 30-min video-visit times for the agent who visited
 * that home, next two weeks (ISO instants; the browser shows them in the person's time zone).
 * Only times are public: never names or other visits.
 */
export const GET = handle(async (req: Request) => {
  await rateLimit(`slots:${clientIp(req)}`, 60, 60 * 1000);
  const slug = new URL(req.url).searchParams.get("slug") ?? "";
  if (!/^[a-z0-9-]{1,160}$/.test(slug)) throw new ApiError(400, "invalid_input");
  if (!isServiceRoleConfigured()) return json({ slots: [] });
  const { data: home } = await supabaseAdmin().from("public_properties").select("agent_id").eq("slug", slug).maybeSingle();
  if (!home) throw new ApiError(404, "unknown_home");
  const slots = await freeSlots(home.agent_id);
  return json({ slots }, 200, { "Cache-Control": "no-store" });
});
