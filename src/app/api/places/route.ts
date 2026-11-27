import { ApiError, clientIp, handle, json, rateLimit } from "@/lib/server/api";
import { isTravelTimeConfigured } from "@/lib/server/env";
import { searchPlaces } from "@/lib/server/traveltime";
import { cities } from "@/lib/data/catalog";

/** GET /api/places?q=…&city=lisboa&lang=pt — address and place suggestions in Portugal. */
export const GET = handle(
  async (req: Request) => {
    await rateLimit(`places:${clientIp(req)}`, 90, 60 * 1000);
    if (!isTravelTimeConfigured()) throw new ApiError(503, "not_configured");
    const url = new URL(req.url);
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
    if (q.length < 3) return json({ places: [] });
    const city = cities.find((c) => c.id === url.searchParams.get("city")) ?? cities[0];
    const lang = ["en", "pt", "es"].includes(url.searchParams.get("lang") ?? "") ? url.searchParams.get("lang")! : "en";
    const places = await searchPlaces(q, city.center, lang);
    return json({ places }, 200);
  },
  { needsSupabase: false },
);
