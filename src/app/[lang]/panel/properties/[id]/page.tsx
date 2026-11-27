import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck } from "lucide-react";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { cities } from "@/lib/data/catalog";
import { photoUrl } from "@/lib/data/listings";
import { param } from "@/lib/search-param";
import { Badge, PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { PropertyForm, type PropertyValues } from "@/components/panel/property-form";
import { PhotoManager } from "@/components/panel/photo-manager";
import { ActivityList } from "@/components/panel/activity-list";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function EditPropertyPage({ params, searchParams }: PageProps<"/[lang]/panel/properties/[id]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="properties">
      <EditProperty lang={lang} params={params} searchParams={searchParams} />
    </PanelShell>
  );
}

async function EditProperty({
  lang,
  params,
  searchParams,
}: {
  lang: Locale;
  params: PageProps<"/[lang]/panel/properties/[id]">["params"];
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = panelCopy[lang];
  const { id } = await params;
  const { supabase } = await getStaff(lang, `/${lang}/panel/properties/${id}`);
  const [prop, hoods, cats, ownersRes, acts, staff] = await Promise.all([
    supabase.from("properties").select("*, property_categories(category_id), property_images(id, storage_path, sort_order)").eq("id", id).maybeSingle(),
    supabase.from("neighborhoods").select("id, name, city_id").order("name"),
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.rpc("staff_list_owners"),
    supabase.from("activity_log").select("id, action, details, actor_id, created_at").eq("entity", "property").eq("entity_id", id).order("created_at", { ascending: false }).limit(100),
    supabase.from("profiles").select("id, full_name").in("role", ["agent", "admin"]),
  ]);
  const r = prop.data;
  if (!r) notFound();
  const created = param((await searchParams).created) === "1";
  const s = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n));
  const loc = (o: unknown) => ({ es: "", en: "", pt: "", ...((o as Record<string, string>) ?? {}) });

  const initial: PropertyValues = {
    slug: r.slug,
    cityId: r.city_id,
    neighborhoodId: r.neighborhood_id ?? "",
    title: loc(r.title),
    description: loc(r.description),
    address: r.address,
    lat: s(r.lat),
    lng: s(r.lng),
    bedrooms: s(r.bedrooms),
    areaM2: s(r.area_m2),
    rent: s(r.rent),
    bills: s(r.bills),
    internet: s(r.internet),
    depositMonths: s(r.deposit_months),
    minMonths: s(r.min_months),
    maxMonths: s(r.max_months),
    availableFrom: r.available_from ?? "",
    visitedOn: r.visited_on ?? "",
    videoUrl: r.video_url ?? "",
    furnished: r.furnished,
    petsAllowed: r.pets_allowed,
    categoryIds: (r.property_categories as { category_id: string }[]).map((c) => c.category_id),
    ownerId: r.owner_id ?? "",
  };
  const photos = [...(r.property_images as { id: string; storage_path: string; sort_order: number }[])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((ph) => ({ id: ph.id, src: photoUrl(ph.storage_path) }));

  return (
    <>
      <Link href={`/${lang}/panel/properties`} className="mb-4 inline-flex items-center gap-2 text-[14px] font-medium text-ink-muted no-underline hover:text-ink">
        <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
        {p.properties.title}
      </Link>
      <PanelHeading
        title={(r.title as Record<string, string>)[lang] || p.form.editTitle}
        action={<Badge tone={r.status === "published" ? "success" : r.status === "pending_review" ? "warning" : "neutral"}>{p.properties.statuses[r.status as keyof typeof p.properties.statuses]}</Badge>}
      />
      {created && (
        <p role="status" className="ld-rise m-0 mb-6 flex items-center gap-2 rounded-lg bg-success-100 px-4 py-3 text-[15px] text-success">
          <CircleCheck aria-hidden size={18} strokeWidth={1.75} />
          {p.form.created}
        </p>
      )}
      <div className="flex flex-col gap-6">
        <PhotoManager propertyId={r.id} photos={photos} p={p} />
        <section className="rounded-xl bg-surface p-5 shadow-card sm:p-6">
          <ActivityList
            lang={lang}
            p={p}
            entries={(acts.data ?? []).map((x) => ({ id: x.id, action: x.action, details: x.details ?? {}, actor: (staff.data ?? []).find((s) => s.id === x.actor_id)?.full_name ?? "—", created_at: x.created_at }))}
          />
        </section>
        <PropertyForm
          lang={lang}
          p={p}
          mode="edit"
          id={r.id}
          initial={initial}
          cities={cities.map((c) => ({ id: c.id, name: c.name }))}
          hoods={(hoods.data ?? []).map((h) => ({ id: h.id, name: h.name, cityId: h.city_id }))}
          categories={(cats.data ?? []).map((c) => ({ id: c.id, name: (c.name as Record<string, string>)[lang] ?? c.id }))}
        owners={((ownersRes.data ?? []) as { id: string; email: string; full_name: string | null }[]).map((o) => ({ id: o.id, name: o.full_name ? `${o.full_name} · ${o.email}` : o.email }))}
        />
      </div>
    </>
  );
}
