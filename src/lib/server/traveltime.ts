import "server-only";
import { env } from "./env";

/**
 * TravelTime API (https://docs.traveltime.com): real public-transport times,
 * reachable areas and address search. Keys stay on the server; results are cached
 * in memory so a demo stays well inside the free plan.
 */
const BASE = "https://api.traveltimeapp.com/v4";
const MAX_MINUTES = 90;

type LngLat = [number, number];

function headers(lang = "en") {
  return {
    "X-Application-Id": env.traveltimeAppId,
    "X-Api-Key": env.traveltimeApiKey,
    "Content-Type": "application/json",
    Accept: "application/json",
    "Accept-Language": { en: "en-GB", pt: "pt-PT", es: "es-ES" }[lang] ?? "en-GB",
  };
}

async function call<T>(path: string, init: RequestInit & { lang?: string } = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: headers(init.lang),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`traveltime ${path} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

// ---------- Small TTL cache ----------
const cache = new Map<string, { at: number; value: unknown }>();
const TTL = 24 * 60 * 60 * 1000;
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value as T;
  const value = await load(); // errors are not cached
  if (cache.size > 1000) cache.delete(cache.keys().next().value!);
  cache.set(key, { at: Date.now(), value });
  return value;
}
const k = ([lng, lat]: LngLat) => `${lat.toFixed(4)},${lng.toFixed(4)}`;

/** Arrive by 09:00 Lisbon time on the next Tuesday: a typical commute. */
function nextWeekdayMorning() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + (((9 - d.getUTCDay()) % 7) || 7));
  const offset = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", timeZoneName: "shortOffset" })
    .formatToParts(d)
    .find((p) => p.type === "timeZoneName")?.value; // "GMT" or "GMT+1"
  const hours = Number(offset?.replace("GMT", "") || 0);
  d.setUTCHours(9 - hours, 0, 0, 0);
  return d.toISOString();
}

// ---------- Commute times ----------
/** Minutes by public transport from each home to `to`; null when not reachable in 90 min. */
export function commuteTimes(to: LngLat, homes: { id: string; location: LngLat }[]) {
  const key = `times:${k(to)}:${homes.map((h) => h.id).join(",")}`;
  return cached(key, async () => {
    const data = await call<{
      results: { locations: { id: string; properties: { travel_time: number }[] }[]; unreachable: string[] }[];
    }>("/time-filter", {
      method: "POST",
      body: JSON.stringify({
        locations: [
          { id: "to", coords: { lat: to[1], lng: to[0] } },
          ...homes.map((h) => ({ id: h.id, coords: { lat: h.location[1], lng: h.location[0] } })),
        ],
        arrival_searches: [
          {
            id: "commute",
            arrival_location_id: "to",
            departure_location_ids: homes.map((h) => h.id),
            arrival_time: nextWeekdayMorning(),
            travel_time: MAX_MINUTES * 60,
            transportation: { type: "public_transport" },
            properties: ["travel_time"],
          },
        ],
      }),
    });
    const out: Record<string, number | null> = Object.fromEntries(homes.map((h) => [h.id, null]));
    for (const l of data.results[0]?.locations ?? []) out[l.id] = Math.round(l.properties[0].travel_time / 60);
    return out;
  });
}

// ---------- Reachable area ----------
type Shape = { shell: { lat: number; lng: number }[]; holes: { lat: number; lng: number }[][] };

/** Area from which `to` is reachable in `minutes` by public transport, as GeoJSON. */
export function reachableArea(to: LngLat, minutes: number) {
  return cached(`area:${k(to)}:${minutes}`, async () => {
    const data = await call<{ results: { shapes: Shape[] }[] }>("/time-map", {
      method: "POST",
      body: JSON.stringify({
        arrival_searches: [
          {
            id: "area",
            coords: { lat: to[1], lng: to[0] },
            arrival_time: nextWeekdayMorning(),
            travel_time: minutes * 60,
            transportation: { type: "public_transport" },
          },
        ],
      }),
    });
    const ring = (pts: { lat: number; lng: number }[]) => {
      const r = pts.map((p) => [Number(p.lng.toFixed(5)), Number(p.lat.toFixed(5))]);
      if (r.length && (r[0][0] !== r.at(-1)![0] || r[0][1] !== r.at(-1)![1])) r.push(r[0]);
      return r;
    };
    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "MultiPolygon" as const,
        coordinates: (data.results[0]?.shapes ?? []).map((s) => [ring(s.shell), ...s.holes.map(ring)]),
      },
    };
  });
}

// ---------- Address search ----------
export interface Place {
  label: string;
  name: string;
  location: LngLat;
}

export function searchPlaces(query: string, near: LngLat, lang: string) {
  const q = query.trim().toLowerCase();
  return cached(`geo:${lang}:${k(near)}:${q}`, async () => {
    const params = new URLSearchParams({
      query: q,
      "within.country": "PRT",
      "focus.lat": String(near[1]),
      "focus.lng": String(near[0]),
      limit: "6",
    });
    const data = await call<{
      features: { geometry: { coordinates: LngLat }; properties: { label?: string; name?: string } }[];
    }>(`/geocoding/search?${params}`, { lang });
    return data.features.map<Place>((f) => {
      const label = f.properties.label ?? f.properties.name ?? "";
      return {
        label,
        // Short name: first two parts of the label ("Rua Augusta, Santa Maria Maior")
        name: label.split(",").slice(0, 2).join(",").trim(),
        location: f.geometry.coordinates,
      };
    });
  });
}
