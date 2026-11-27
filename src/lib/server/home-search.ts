import "server-only";
import { offices } from "@/lib/data/catalog";
import { getListings } from "@/lib/data/listings";
import type { Apartment } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { commuteMinutes } from "@/lib/format";

/** What the assistant (or anything else) can ask for. Every field is optional. */
export type HomeQuery = {
  city?: "lisboa" | "porto";
  maxBudget?: number;
  minBedrooms?: number;
  moveIn?: string; // YYYY-MM-DD: available by then (or up to 30 days later)
  months?: number;
  pets?: boolean;
  place?: string; // office/university id or free text matched against their names
  maxMinutes?: number;
  neighborhood?: string;
};

export type HomeHit = {
  slug: string;
  title: Record<string, string>;
  neighborhood: string;
  city: string;
  total: number;
  bedrooms: number;
  areaM2: number;
  availableFrom: string;
  minMonths: number;
  maxMonths: number;
  pets: boolean;
  image: string;
  minutes: number | null;
  placeName: string | null;
};

// "In February" arrives as the 1st: homes free a few weeks later still fit
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Find a known place (university, office area, station) by id or by words in its name. */
export function findPlace(q: string | undefined, city?: string) {
  if (!q) return null;
  const n = norm(q);
  return (
    offices.find((o) => o.id === q) ??
    offices
      .filter((o) => !city || o.cityId === city)
      .find((o) => Object.values(o.label).some((l) => norm(l).includes(n) || n.split(/\s+/).every((w) => w.length > 2 && norm(l).includes(w)))) ??
    null
  );
}

/** Ranks published homes for a query; relaxes nothing silently (empty means nothing fits). */
export async function searchHomes(q: HomeQuery, limit = 4): Promise<{ homes: HomeHit[]; total: number }> {
  const { apartments, neighborhoods } = await getListings();
  const hood = (id: string) => neighborhoods.find((n) => n.id === id)?.name ?? "";
  const place = findPlace(q.place, q.city);

  const fits = (a: Apartment) =>
    (!q.city || a.cityId === q.city) &&
    (!q.maxBudget || totalMonthly(a) <= q.maxBudget) &&
    (q.minBedrooms === undefined || a.bedrooms >= q.minBedrooms) &&
    (!q.moveIn || a.availableFrom <= addDays(q.moveIn, 30)) &&
    (!q.months || (a.minMonths <= q.months && a.maxMonths >= q.months)) &&
    (!q.pets || a.petsAllowed) &&
    (!q.neighborhood || norm(hood(a.neighborhoodId)).includes(norm(q.neighborhood)));

  const scored = apartments
    .filter(fits)
    .map((a) => ({ a, minutes: place ? commuteMinutes(a.location, place.location) : null }))
    .filter((x) => !q.maxMinutes || x.minutes === null || x.minutes <= q.maxMinutes)
    .sort((x, y) => (x.minutes ?? 0) - (y.minutes ?? 0) || totalMonthly(x.a) - totalMonthly(y.a));

  return {
    total: scored.length,
    homes: scored.slice(0, limit).map(({ a, minutes }) => ({
      slug: a.slug,
      title: a.title,
      neighborhood: hood(a.neighborhoodId),
      city: a.cityId === "lisboa" ? "Lisboa" : "Porto",
      total: totalMonthly(a),
      bedrooms: a.bedrooms,
      areaM2: a.areaM2,
      availableFrom: a.availableFrom,
      minMonths: a.minMonths,
      maxMonths: a.maxMonths,
      pets: a.petsAllowed,
      image: a.image,
      minutes,
      placeName: place ? place.label.en : null,
    })),
  };
}

/** Facts about one home, for when the person opens the assistant from its page. */
export async function homeFacts(slug: string) {
  const { apartments, neighborhoods, agents } = await getListings();
  const a = apartments.find((x) => x.slug === slug);
  if (!a) return null;
  return {
    slug: a.slug,
    title: a.title.en,
    neighborhood: neighborhoods.find((n) => n.id === a.neighborhoodId)?.name,
    city: a.cityId,
    totalPerMonth: totalMonthly(a),
    rent: a.price.rent,
    bills: a.price.bills,
    internet: a.price.internet,
    depositMonths: a.depositMonths,
    depositEur: a.price.rent * a.depositMonths,
    bedrooms: a.bedrooms,
    areaM2: a.areaM2,
    stayMonths: `${a.minMonths}-${a.maxMonths}`,
    availableFrom: a.availableFrom,
    furnished: a.furnished,
    petsAllowed: a.petsAllowed,
    visitedByLandedOn: a.visitedOn,
    agent: agents.find((g) => g.id === a.agentId)?.name ?? null,
  };
}
