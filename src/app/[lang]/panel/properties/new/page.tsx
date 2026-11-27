import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { cities } from "@/lib/data/catalog";
import { tpl } from "@/lib/tpl";
import { param } from "@/lib/search-param";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { PropertyForm, type PropertyValues } from "@/components/panel/property-form";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function NewPropertyPage({ params, searchParams }: PageProps<"/[lang]/panel/properties/new">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="properties">
      <NewProperty lang={lang} searchParams={searchParams} />
    </PanelShell>
  );
}

const BEDROOMS = { studio: "0", t1: "1", t2: "2", t3: "3" } as const;

async function NewProperty({ lang, searchParams }: { lang: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = panelCopy[lang];
  const { supabase } = await getStaff(lang, `/${lang}/panel/properties/new`);
  const requestId = param((await searchParams).request);
  const [hoods, cats, ownersRes, req] = await Promise.all([
    supabase.from("neighborhoods").select("id, name, city_id").order("name"),
    supabase.from("categories").select("id, name").order("sort_order"),
    supabase.rpc("staff_list_owners"),
    requestId ? supabase.from("owner_requests").select("*").eq("id", requestId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const r = req.data as { id: string; full_name: string; city_id: string; address: string; property_type: keyof typeof BEDROOMS; furnished: string | null; available_from: string | null; expected_rent: number | null } | null;

  const initial: PropertyValues = {
    slug: "",
    cityId: r?.city_id ?? "lisboa",
    neighborhoodId: "",
    title: { es: "", en: "", pt: "" },
    description: { es: "", en: "", pt: "" },
    address: r?.address ?? "",
    lat: "",
    lng: "",
    bedrooms: r ? BEDROOMS[r.property_type] : "1",
    areaM2: "",
    rent: r?.expected_rent ? String(r.expected_rent) : "",
    bills: "80",
    internet: "40",
    depositMonths: "2",
    minMonths: "3",
    maxMonths: "12",
    availableFrom: r?.available_from ?? "",
    visitedOn: new Date().toISOString().slice(0, 10),
    videoUrl: "",
    furnished: r ? r.furnished !== "no" : true,
    petsAllowed: false,
    categoryIds: [],
    ownerId: "",
  };

  return (
    <>
      <PanelHeading title={p.form.newTitle} body={r ? tpl(p.form.fromRequest, { name: r.full_name }) : undefined} />
      <PropertyForm
        lang={lang}
        p={p}
        mode="create"
        initial={initial}
        cities={cities.map((c) => ({ id: c.id, name: c.name }))}
        hoods={(hoods.data ?? []).map((h) => ({ id: h.id, name: h.name, cityId: h.city_id }))}
        categories={(cats.data ?? []).map((c) => ({ id: c.id, name: (c.name as Record<string, string>)[lang] ?? c.id }))}
        owners={((ownersRes.data ?? []) as { id: string; email: string; full_name: string | null }[]).map((o) => ({ id: o.id, name: o.full_name ? `${o.full_name} · ${o.email}` : o.email }))}
        ownerRequestId={r?.id}
      />
    </>
  );
}
