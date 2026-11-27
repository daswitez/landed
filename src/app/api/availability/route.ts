import { ApiError, assertSameOrigin, handle, json, parseBody, requireUser } from "@/lib/server/api";
import { logActivity } from "@/lib/server/activity";
import { availabilitySchema } from "@/lib/server/schemas";
import { DEFAULT_AVAILABILITY } from "@/lib/server/slots";

/** GET /api/availability?agentId= — weekly hours (Lisbon). Defaults when none are saved. */
export const GET = handle(async (req: Request) => {
  const { supabase, profile } = await requireUser("agent", "admin");
  const agentId = new URL(req.url).searchParams.get("agentId") ?? profile.id;
  const { data } = await supabase.from("agent_availability").select("weekday, start_time, end_time").eq("agent_id", agentId).order("weekday").order("start_time");
  const rows = data?.length ? data : DEFAULT_AVAILABILITY;
  return json({ windows: rows.map((r) => ({ weekday: r.weekday, start: r.start_time.slice(0, 5), end: r.end_time.slice(0, 5) })), custom: !!data?.length });
});

/** PUT /api/availability — replace an agent's weekly hours. Agents edit their own; admins anyone's. */
export const PUT = handle(async (req: Request) => {
  assertSameOrigin(req);
  const { supabase, profile } = await requireUser("agent", "admin");
  const b = await parseBody(req, availabilitySchema);
  const agentId = b.agentId ?? profile.id;
  if (agentId !== profile.id && profile.role !== "admin") throw new ApiError(403, "forbidden");
  for (const w of b.windows) if (w.end <= w.start) throw new ApiError(400, "invalid_window", `${w.start}–${w.end}`);

  const { error: delErr } = await supabase.from("agent_availability").delete().eq("agent_id", agentId);
  if (delErr) throw new ApiError(400, "update_failed", delErr.message);
  if (b.windows.length) {
    const { error } = await supabase
      .from("agent_availability")
      .insert(b.windows.map((w) => ({ agent_id: agentId, weekday: w.weekday, start_time: w.start, end_time: w.end })));
    if (error) throw new ApiError(400, "update_failed", error.message);
  }
  await logActivity(supabase, profile.id, "user", agentId, "availability", { windows: b.windows.length });
  return json({ ok: true });
});
