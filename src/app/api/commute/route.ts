import { z } from "zod";
import { ApiError, assertSameOrigin, clientIp, handle, json, parseBody, rateLimit } from "@/lib/server/api";
import { isTravelTimeConfigured } from "@/lib/server/env";
import { commuteTimes, reachableArea } from "@/lib/server/traveltime";
import { cities } from "@/lib/data/catalog";
import { getListings } from "@/lib/data/listings";

const schema = z.object({
  city: z.enum(["lisboa", "porto"]),
  lng: z.number().min(-10).max(-6),
  lat: z.number().min(36.5).max(42.5),
  mins: z.union([z.literal(15), z.literal(25), z.literal(35), z.literal(45)]).nullable().optional(),
});

/**
 * POST /api/commute — real public-transport minutes from every home in the city
 * to one place, plus the area reachable in `mins`. The client falls back to
 * straight-line estimates when this answers an error.
 */
export const POST = handle(
  async (req: Request) => {
    assertSameOrigin(req);
    await rateLimit(`commute:${clientIp(req)}`, 60, 60 * 1000);
    if (!isTravelTimeConfigured()) throw new ApiError(503, "not_configured");
    const body = await parseBody(req, schema);

    const city = cities.find((c) => c.id === body.city)!;
    const to: [number, number] = [body.lng, body.lat];
    // Keep the request inside the chosen city (≈ 40 km)
    if (Math.abs(to[0] - city.center[0]) > 0.5 || Math.abs(to[1] - city.center[1]) > 0.4) {
      throw new ApiError(400, "out_of_area");
    }

    const { apartments } = await getListings();
    const homes = apartments.filter((a) => a.cityId === body.city).map((a) => ({ id: a.id, location: a.location }));
    const [times, area] = await Promise.all([
      commuteTimes(to, homes),
      body.mins ? reachableArea(to, body.mins) : Promise.resolve(null),
    ]);
    return json({ source: "traveltime", times, area });
  },
  { needsSupabase: false },
);
