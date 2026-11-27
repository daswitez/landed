import type { Apartment, CityId, Office } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { commuteMinutes } from "@/lib/format";

/**
 * Search state for /[lang]/apartments. The URL is the source of truth, so a
 * search can be shared, bookmarked and restored with the back button.
 * Also accepts the landing hero form (city, from, max, to, f[]).
 */
export type SortKey = "best" | "price" | "available" | "visited";

export interface Filters {
  city: CityId;
  /** Office/university id, "pin" for a custom spot, or null for "anywhere". */
  to: string | null;
  pin: [number, number] | null;
  /** Name of a searched address for "pin" (null = dropped on the map). */
  label: string | null;
  /** Max commute in minutes; null = any. */
  mins: number | null;
  /** Max total per month in €; null = any. */
  max: number | null;
  /** 0 = studio, 3 = 3 or more. Empty = any. */
  beds: number[];
  /** Move-in date: homes available on or before it. */
  from: string | null;
  pets: boolean;
  cats: string[];
  hoods: string[];
  sort: SortKey;
}

export const COMMUTE_STEPS = [15, 25, 35, 45] as const;
export const BUDGET = { min: 500, max: 2500, step: 50 } as const;
const SORTS: SortKey[] = ["best", "price", "available", "visited"];

type Raw = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : v ? [v] : []).flatMap((x) => x.split(",")).filter(Boolean);
const num = (v: string) => {
  const n = Number(v);
  return v !== "" && Number.isFinite(n) ? n : null;
};

export function parseFilters(raw: Raw, offices: Office[]): Filters {
  // A known place wins over the city field (the hero lists places from both cities).
  const toOffice = offices.find((o) => o.id === one(raw.to));
  const city: CityId = toOffice?.cityId ?? (one(raw.city) === "porto" ? "porto" : "lisboa");

  const pinParts = one(raw.pin).split(",").map(Number);
  const pin: [number, number] | null =
    pinParts.length === 2 && pinParts.every(Number.isFinite) ? [pinParts[0], pinParts[1]] : null;

  let to: string | null = one(raw.to) || null;
  if (to === "pin") to = pin ? "pin" : null;
  else if (to && !offices.some((o) => o.id === to && o.cityId === city)) {
    // Free text from older links: match it against the place names.
    const q = to.toLowerCase();
    to = offices.find((o) => o.cityId === city && Object.values(o.label).some((l) => l.toLowerCase().includes(q)))?.id ?? null;
  }

  const mins = num(one(raw.mins));
  const max = num(one(raw.max));

  // Hero quick chips arrive as f=pets&f=studio&f=1br&f=2br
  const f = many(raw.f);
  const beds = new Set(many(raw.beds).map(Number).filter((n) => n >= 0 && n <= 3));
  if (f.includes("studio")) beds.add(0);
  if (f.includes("1br")) beds.add(1);
  if (f.includes("2br")) [2, 3].forEach((n) => beds.add(n));

  const from = /^\d{4}-\d{2}-\d{2}$/.test(one(raw.from)) ? one(raw.from) : null;
  const sort = SORTS.includes(one(raw.sort) as SortKey) ? (one(raw.sort) as SortKey) : "best";

  return {
    city,
    to,
    pin: to === "pin" ? pin : null,
    label: to === "pin" ? one(raw.label).slice(0, 80) || null : null,
    mins: mins && COMMUTE_STEPS.includes(mins as (typeof COMMUTE_STEPS)[number]) ? mins : null,
    max: max && max >= BUDGET.min ? Math.min(max, BUDGET.max) : null,
    beds: [...beds].sort(),
    from,
    pets: one(raw.pets) === "1" || f.includes("pets"),
    cats: many(raw.cats),
    hoods: many(raw.hoods),
    sort,
  };
}

export function toSearchParams(f: Filters) {
  const p = new URLSearchParams();
  p.set("city", f.city);
  if (f.to) p.set("to", f.to);
  if (f.to === "pin" && f.pin) p.set("pin", f.pin.map((n) => n.toFixed(5)).join(","));
  if (f.to === "pin" && f.label) p.set("label", f.label);
  if (f.mins) p.set("mins", String(f.mins));
  if (f.max) p.set("max", String(f.max));
  if (f.beds.length) p.set("beds", f.beds.join(","));
  if (f.from) p.set("from", f.from);
  if (f.pets) p.set("pets", "1");
  if (f.cats.length) p.set("cats", f.cats.join(","));
  if (f.hoods.length) p.set("hoods", f.hoods.join(","));
  if (f.sort !== "best") p.set("sort", f.sort);
  return p;
}

export function anchorPoint(f: Filters, offices: Office[]): [number, number] | null {
  if (f.to === "pin") return f.pin;
  return offices.find((o) => o.id === f.to)?.location ?? null;
}

export interface Result {
  a: Apartment;
  total: number;
  minutes: number | null;
}

/** Real minutes per home id (null = not reachable in 90 min), when available. */
export type Times = Record<string, number | null>;

export function search(apartments: Apartment[], f: Filters, offices: Office[], times?: Times | null): Result[] {
  const anchor = anchorPoint(f, offices);
  const minutesFor = (a: Apartment) =>
    !anchor ? null : times ? (times[a.id] ?? null) : commuteMinutes(a.location, anchor);
  const results = apartments
    .filter((a) => a.cityId === f.city)
    .map((a) => ({ a, total: totalMonthly(a), minutes: minutesFor(a) }))
    .filter(
      ({ a, total, minutes }) =>
        (!anchor || f.mins === null || (minutes !== null && minutes <= f.mins)) &&
        (f.max === null || total <= f.max) &&
        (f.beds.length === 0 || f.beds.includes(Math.min(a.bedrooms, 3))) &&
        (f.from === null || a.availableFrom <= f.from) &&
        (!f.pets || a.petsAllowed) &&
        (f.cats.length === 0 || f.cats.every((c) => a.categoryIds.includes(c))) &&
        (f.hoods.length === 0 || f.hoods.includes(a.neighborhoodId)),
    );

  const by: Record<SortKey, (x: Result, y: Result) => number> = {
    best: (x, y) =>
      x.minutes !== null && y.minutes !== null
        ? x.minutes - y.minutes || x.total - y.total
        : anchor
          ? Number(x.minutes === null) - Number(y.minutes === null) || x.total - y.total
          : Number(y.a.featured) - Number(x.a.featured) || y.a.visitedOn.localeCompare(x.a.visitedOn),
    price: (x, y) => x.total - y.total,
    available: (x, y) => x.a.availableFrom.localeCompare(y.a.availableFrom),
    visited: (x, y) => y.a.visitedOn.localeCompare(x.a.visitedOn),
  };
  return results.sort(by[f.sort]);
}

/** When nothing (or very little) matches: which single change would show more homes. */
export type Relax =
  | { kind: "mins"; value: number; gain: number }
  | { kind: "max"; value: number; gain: number }
  | { kind: "beds" | "from" | "pets" | "cats" | "hoods"; gain: number };

export function relaxations(apartments: Apartment[], f: Filters, offices: Office[], current: number, times?: Times | null): Relax[] {
  const count = (g: Filters) => search(apartments, g, offices, times).length;
  const out: Relax[] = [];
  if (f.mins !== null) {
    const next = COMMUTE_STEPS.find((s) => s > f.mins!);
    const g = { ...f, mins: next ?? null };
    const gain = count(g) - current;
    if (gain > 0) out.push({ kind: "mins", value: next ?? 0, gain });
  }
  if (f.max !== null && f.max < BUDGET.max) {
    const value = Math.min(BUDGET.max, f.max + 300);
    const gain = count({ ...f, max: value }) - current;
    if (gain > 0) out.push({ kind: "max", value, gain });
  }
  const simple: [Relax["kind"], Partial<Filters>, boolean][] = [
    ["beds", { beds: [] }, f.beds.length > 0],
    ["from", { from: null }, f.from !== null],
    ["pets", { pets: false }, f.pets],
    ["cats", { cats: [] }, f.cats.length > 0],
    ["hoods", { hoods: [] }, f.hoods.length > 0],
  ];
  for (const [kind, patch, on] of simple) {
    if (!on) continue;
    const gain = count({ ...f, ...patch }) - current;
    if (gain > 0) out.push({ kind, gain } as Relax);
  }
  return out.sort((x, y) => y.gain - x.gain).slice(0, 3);
}
