import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { cities } from "@/lib/data/catalog";
import { photoUrl } from "@/lib/data/listings";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { PropertiesTable, type PropertyRow } from "@/components/panel/properties-table";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelPropertiesPage({ params }: PageProps<"/[lang]/panel/properties">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const p = panelCopy[lang];
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="properties">
      <PanelHeading
        title={p.properties.title}
        body={p.properties.body}
        action={
          <Link href={`/${lang}/panel/properties/new`} className="ld-btn ld-btn--primary">
            <Plus aria-hidden strokeWidth={1.75} />
            {p.properties.add}
          </Link>
        }
      />
      <Properties lang={lang} />
    </PanelShell>
  );
}

async function Properties({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase, profile } = await getStaff(lang, `/${lang}/panel/properties`);
  const [props, hoods, staff] = await Promise.all([
    supabase
      .from("properties")
      .select("id, slug, status, city_id, neighborhood_id, title, total_monthly, bedrooms, featured, agent_id, updated_at, property_images(storage_path, sort_order)")
      .order("updated_at", { ascending: false })
      .limit(500),
    supabase.from("neighborhoods").select("id, name"),
    supabase.from("profiles").select("id, full_name").in("role", ["agent", "admin"]),
  ]);
  const hoodName = Object.fromEntries((hoods.data ?? []).map((h) => [h.id, h.name]));
  const agentName = Object.fromEntries((staff.data ?? []).map((s) => [s.id, s.full_name ?? "—"]));
  const cityName = Object.fromEntries(cities.map((c) => [c.id, c.name]));
  const rows: PropertyRow[] = (props.data ?? []).map((r) => {
    const imgs = [...((r.property_images as { storage_path: string; sort_order: number }[]) ?? [])].sort((a, b) => a.sort_order - b.sort_order);
    return {
      id: r.id,
      slug: r.slug,
      status: r.status,
      title: r.title,
      neighborhood: hoodName[r.neighborhood_id ?? ""] ?? "—",
      city: cityName[r.city_id] ?? r.city_id,
      total_monthly: r.total_monthly,
      bedrooms: r.bedrooms,
      featured: r.featured,
      photos: imgs.length,
      cover: imgs[0] ? photoUrl(imgs[0].storage_path) : null,
      agent: agentName[r.agent_id] ?? "—",
      mine: r.agent_id === profile.id,
    };
  });
  return <PropertiesTable lang={lang} rows={rows} isAdmin={profile.role === "admin"} p={p} />;
}
