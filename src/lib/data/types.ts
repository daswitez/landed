import type { Locale } from "@/i18n/config";

/**
 * Shapes mirror the future Supabase tables (cities, neighborhoods, categories,
 * apartments, apartment_categories). For now the data lives in /lib/data as mocks.
 */
export type Localized = Record<Locale, string>;

export type CityId = "lisboa" | "porto";

export interface City {
  id: CityId;
  name: string; // place names stay in the local language
  center: [number, number]; // [lng, lat]
  zoom: number;
  /** Per-city rules come from config, never from code paths. */
  rules: { maxDepositMonths: number };
}

export interface Neighborhood {
  id: string;
  cityId: CityId;
  name: string;
  center: [number, number];
  image: string;
  vibe: Localized;
  typicalT1: number; // € total per month
}

export interface Category {
  id: string;
  slug: string;
  name: Localized;
  sortOrder: number;
}

export interface Agent {
  id: string;
  name: string;
  initials: string;
  languages: string[];
}

export interface Apartment {
  id: string;
  slug: string;
  cityId: CityId;
  neighborhoodId: string;
  title: Localized;
  location: [number, number]; // [lng, lat]
  bedrooms: number; // 0 = studio
  areaM2: number;
  price: { rent: number; bills: number; internet: number }; // € per month
  depositMonths: number;
  minMonths: number;
  maxMonths: number;
  availableFrom: string; // ISO date
  furnished: boolean;
  petsAllowed: boolean;
  categoryIds: string[];
  /** Set by an admin to show it on the landing page. */
  featured: boolean;
  featuredOrder?: number;
  visitedOn: string; // ISO date of the Landed visit
  agentId: string;
  image: string;
  imageAlt: Localized;
  /** All photos, cover first (from Supabase Storage). */
  images?: Photo[];
  /** Unedited video of the visit (YouTube, Vimeo or a video file). */
  videoUrl?: string;
}

export interface Photo {
  src: string;
  alt: Localized;
  /** Stock / Creative Commons photos keep their author and license. */
  credit?: { title?: string | null; author?: string | null; author_url?: string | null; license?: string; license_url?: string; source_url?: string };
}

export type PlaceKind = "university" | "work" | "station";

/** A place people go every day (work, university, a station). Used to rank homes by commute. */
export interface Office {
  id: string;
  cityId: CityId;
  kind: PlaceKind;
  label: Localized;
  location: [number, number];
}

export const totalMonthly = (a: Apartment) =>
  a.price.rent + a.price.bills + a.price.internet;
