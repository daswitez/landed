import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { env, isSupabaseConfigured } from "@/lib/server/env";
import * as mock from "./catalog";
import type { Agent, Apartment, Category, Localized, Neighborhood, Photo } from "./types";

/**
 * Public listings data: homes, neighborhoods, categories and agents, read from Supabase
 * (`public_properties` view + reference tables) and cached for a few minutes.
 * Cities and the "places people go" list stay in code (catalog.ts).
 *
 * Until the database has published homes (seed not run yet, or no keys in dev) it falls back
 * to the mock catalog, so the site never renders empty.
 */
export type Listings = {
  apartments: Apartment[];
  neighborhoods: Neighborhood[];
  categories: Category[];
  agents: Agent[];
  source: "supabase" | "mock";
};

const BUCKET = "property-photos";

/** Storage path → public URL. Absolute URLs and /public paths pass through. */
export function photoUrl(path: string) {
  if (!path || path.startsWith("/") || /^https?:\/\//.test(path)) return path;
  return `${env.supabaseUrl}/storage/v1/object/public/${BUCKET}/${path}`;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "L";

type Row = {
  id: string;
  slug: string;
  city_id: Apartment["cityId"];
  neighborhood_id: string | null;
  title: Localized;
  lng: number;
  lat: number;
  bedrooms: number;
  area_m2: number | null;
  rent: number;
  bills: number;
  internet: number;
  deposit_months: number;
  min_months: number;
  max_months: number;
  available_from: string | null;
  furnished: boolean;
  pets_allowed: boolean;
  featured: boolean;
  featured_order: number | null;
  visited_on: string | null;
  video_url: string | null;
  agent_id: string;
  category_ids: string[];
  images: { path: string; alt: Localized; credit: Photo["credit"] }[];
  agent: { name: string; languages: string[] } | null;
};

function mockListings(): Listings {
  return {
    apartments: mock.apartments.map((a) => ({ ...a, images: mock.galleryFor(a).map((src) => ({ src, alt: a.imageAlt })) })),
    neighborhoods: mock.neighborhoods,
    categories: mock.categories,
    agents: mock.agents,
    source: "mock",
  };
}

export async function getListings(): Promise<Listings> {
  "use cache";
  cacheLife("minutes");
  cacheTag("listings");

  if (!isSupabaseConfigured()) {
    console.warn("[listings] Supabase not configured, using mock data");
    return mockListings();
  }
  const db = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false } });

  const [homes, hoods, cats] = await Promise.all([
    db.from("public_properties").select("*").eq("status", "published"),
    db.from("neighborhoods").select("id, city_id, name, center_lng, center_lat, image_url, vibe, typical_t1"),
    db.from("categories").select("id, slug, name, sort_order").order("sort_order"),
  ]);
  if (homes.error || hoods.error || cats.error) {
    console.error("[listings] Supabase read failed, using mock data:", homes.error?.message ?? hoods.error?.message ?? cats.error?.message);
    return mockListings();
  }
  const rows = (homes.data ?? []) as Row[];
  if (rows.length === 0) {
    console.warn("[listings] No published homes in public_properties yet, using mock data");
    return mockListings();
  }

  const agents = new Map<string, Agent>();
  const apartments: Apartment[] = rows.map((r) => {
    if (r.agent && !agents.has(r.agent_id)) {
      agents.set(r.agent_id, { id: r.agent_id, name: r.agent.name, initials: initials(r.agent.name), languages: r.agent.languages });
    }
    const images: Photo[] = r.images.map((i) => ({ src: photoUrl(i.path), alt: i.alt, credit: i.credit }));
    return {
      id: r.id,
      slug: r.slug,
      cityId: r.city_id,
      neighborhoodId: r.neighborhood_id ?? "",
      title: r.title,
      location: [r.lng, r.lat],
      bedrooms: r.bedrooms,
      areaM2: r.area_m2 ?? 0,
      price: { rent: r.rent, bills: r.bills, internet: r.internet },
      depositMonths: r.deposit_months,
      minMonths: r.min_months,
      maxMonths: r.max_months,
      availableFrom: r.available_from ?? new Date().toISOString().slice(0, 10),
      furnished: r.furnished,
      petsAllowed: r.pets_allowed,
      categoryIds: r.category_ids,
      featured: r.featured,
      featuredOrder: r.featured_order ?? undefined,
      visitedOn: r.visited_on ?? "",
      agentId: r.agent_id,
      image: images[0]?.src ?? "/placeholder/apt-1.webp",
      imageAlt: images[0]?.alt ?? r.title,
      images,
      videoUrl: r.video_url ?? undefined,
    };
  });

  const neighborhoods: Neighborhood[] = hoods.data.map((n) => ({
    id: n.id,
    cityId: n.city_id,
    name: n.name,
    center: [n.center_lng, n.center_lat],
    image: photoUrl(n.image_url ?? ""),
    vibe: n.vibe,
    typicalT1: n.typical_t1 ?? 0,
  }));
  const categories: Category[] = cats.data.map((c) => ({ id: c.id, slug: c.slug, name: c.name, sortOrder: c.sort_order }));

  return { apartments, neighborhoods, categories, agents: [...agents.values()], source: "supabase" };
}

/** Homes an admin picked for the landing page, in their order. */
export const featuredOf = (l: Listings) =>
  l.apartments.filter((a) => a.featured).sort((x, y) => (x.featuredOrder ?? 99) - (y.featuredOrder ?? 99));

export async function getApartment(slug: string) {
  const l = await getListings();
  return l.apartments.find((a) => a.slug === slug) ?? null;
}
