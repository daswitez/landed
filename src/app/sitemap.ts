import type { MetadataRoute } from "next";
import { locales } from "@/i18n/config";
import { getListings } from "@/lib/data/listings";
import { env } from "@/lib/server/env";

/** Every public page in the 3 languages, plus one entry per published home (with hreflang alternates). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = env.siteUrl.replace(/\/$/, "");
  const { apartments, neighborhoods } = await getListings();
  const entry = (path: string, priority: number) =>
    locales.map((lang) => ({
      url: `${base}/${lang}${path}`,
      changeFrequency: "weekly" as const,
      priority,
      alternates: { languages: Object.fromEntries(locales.map((l) => [l, `${base}/${l}${path}`])) },
    }));
  return [
    ...entry("", 1),
    ...entry("/apartments", 0.9),
    ...apartments.flatMap((a) => entry(`/apartments/${a.slug}`, 0.8)),
    ...entry("/neighborhoods", 0.7),
    ...neighborhoods.flatMap((n) => entry(`/neighborhoods/${n.id}`, 0.6)),
    ...entry("/owners", 0.6),
    ...entry("/careers", 0.3),
    ...entry("/faq", 0.5),
    ...entry("/contact", 0.4),
    ...entry("/privacy", 0.2),
    ...entry("/terms", 0.2),
  ];
}
