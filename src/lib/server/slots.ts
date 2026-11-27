import "server-only";
import { zonedToIso } from "@/lib/zoned";
import { isServiceRoleConfigured } from "./env";
import { supabaseAdmin } from "./supabase";

export const SLOT_MINUTES = 30;
const MIN_NOTICE_HOURS = 12;
const DAYS_AHEAD = 14;

/** Default hours when an agent hasn't set any: Mon–Fri 10:00–13:00 and 15:00–19:00 (Lisbon). */
export const DEFAULT_AVAILABILITY = [1, 2, 3, 4, 5].flatMap((weekday) => [
  { weekday, start_time: "10:00", end_time: "13:00" },
  { weekday, start_time: "15:00", end_time: "19:00" },
]);

type Window = { weekday: number; start_time: string; end_time: string };

/** Lisbon calendar date (YYYY-MM-DD) and weekday for an instant. */
function lisbonDay(ms: number) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date(ms));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, weekday };
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const hhmm = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/**
 * Free 30-minute video-visit slots for an agent over the next two weeks, as ISO instants.
 * Built from their weekly hours (Lisbon time), minus visits already booked and anything
 * sooner than 12 hours from now. The database also refuses overlaps (visits_no_overlap).
 */
export async function freeSlots(agentId: string, now = Date.now()): Promise<string[]> {
  if (!isServiceRoleConfigured()) return [];
  const db = supabaseAdmin();
  const until = now + (DAYS_AHEAD + 1) * 86400000;
  const [{ data: hours }, { data: booked }] = await Promise.all([
    db.from("agent_availability").select("weekday, start_time, end_time").eq("agent_id", agentId),
    db
      .from("visits")
      .select("starts_at, duration_min")
      .eq("agent_id", agentId)
      .eq("status", "scheduled")
      .gte("starts_at", new Date(now - 3 * 3600000).toISOString())
      .lte("starts_at", new Date(until).toISOString()),
  ]);
  const windows: Window[] = hours?.length ? hours : DEFAULT_AVAILABILITY;
  const busy = (booked ?? []).map((v) => {
    const s = Date.parse(v.starts_at);
    return [s, s + v.duration_min * 60000] as const;
  });
  const earliest = now + MIN_NOTICE_HOURS * 3600000;

  const slots: string[] = [];
  for (let d = 0; d <= DAYS_AHEAD; d++) {
    const { date, weekday } = lisbonDay(now + d * 86400000);
    for (const w of windows.filter((x) => x.weekday === weekday)) {
      for (let m = toMinutes(w.start_time); m + SLOT_MINUTES <= toMinutes(w.end_time); m += SLOT_MINUTES) {
        const iso = zonedToIso(date, hhmm(m), "Europe/Lisbon");
        const s = Date.parse(iso);
        const e = s + SLOT_MINUTES * 60000;
        if (s < earliest) continue;
        if (busy.some(([bs, be]) => s < be && e > bs)) continue;
        slots.push(new Date(s).toISOString());
      }
    }
  }
  return [...new Set(slots)].sort();
}
