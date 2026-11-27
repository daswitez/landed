import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { loadPeople } from "@/lib/server/people";
import { cities } from "@/lib/data/catalog";
import { photoUrl } from "@/lib/data/listings";
import { formatDate } from "@/lib/format";
import { param } from "@/lib/search-param";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { RentalsBoard, type FreeHome, type PersonOption, type Rental } from "@/components/panel/rentals-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelRentalsPage({ params, searchParams }: PageProps<"/[lang]/panel/rentals">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="rentals">
      <Rentals lang={lang} searchParams={searchParams} />
    </PanelShell>
  );
}

type Img = { storage_path: string; sort_order: number };
const coverOf = (imgs: Img[] | null) => {
  const first = [...(imgs ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
  return first ? photoUrl(first.storage_path) : null;
};

async function Rentals({ lang, searchParams }: { lang: Locale; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = panelCopy[lang];
  const { supabase, show } = await getStaff(lang, `/${lang}/panel/rentals`);
  const sp = await searchParams;
  const [rentals, free, hoods, settings, { people }] = await Promise.all([
    supabase.from("rentals").select("*, properties(slug, title, property_images(storage_path, sort_order))").order("start_date", { ascending: false }).limit(300),
    supabase
      .from("properties")
      .select("id, title, city_id, neighborhood_id, rent, bills, internet, bedrooms, available_from, min_months, property_images(storage_path, sort_order)")
      .eq("status", "published")
      .order("updated_at", { ascending: false }),
    supabase.from("neighborhoods").select("id, name"),
    supabase.from("settings").select("commission_percent").single(),
    loadPeople(supabase),
  ]);
  const title = (t: unknown) => (t as Record<string, string>)?.[lang] ?? (t as Record<string, string>)?.en ?? "";
  const hoodName = Object.fromEntries((hoods.data ?? []).map((h) => [h.id, h.name]));
  const cityName = Object.fromEntries(cities.map((c) => [c.id, c.name]));

  const ids = (rentals.data ?? []).map((x) => x.id);
  const [{ data: rdocs }, { data: tenantList }, { data: tdocs }] = await Promise.all([
    ids.length ? supabase.from("rental_documents").select("id, rental_id, doc_type, file_name").in("rental_id", ids).order("created_at") : Promise.resolve({ data: [] as { id: string; rental_id: string; doc_type: string; file_name: string }[] }),
    supabase.rpc("staff_list_tenants"),
    supabase.from("tenant_documents").select("id, user_id, doc_type, file_name"),
  ]);
  const accountByEmail = new Map(((tenantList ?? []) as { id: string; email: string }[]).map((t) => [t.email.toLowerCase(), t.id]));
  const rows: Rental[] = (rentals.data ?? []).map((x) => {
    const accountId = x.tenant_id ?? (x.tenant_email ? accountByEmail.get(x.tenant_email.toLowerCase()) : undefined) ?? null;
    return {
      ...x,
      property: x.properties ? { slug: x.properties.slug, title: title(x.properties.title), cover: coverOf(x.properties.property_images) } : null,
      docs: (rdocs ?? []).filter((d) => d.rental_id === x.id).map(({ id, doc_type, file_name }) => ({ id, doc_type, file_name })),
      accountDocs: accountId ? ((tdocs ?? []) as { id: string; user_id: string; doc_type: string; file_name: string }[]).filter((d) => d.user_id === accountId).map(({ id, doc_type, file_name }) => ({ id, doc_type, file_name })) : [],
      hasAccount: !!accountId,
    };
  });
  const homes: FreeHome[] = (free.data ?? []).map((h) => ({
    id: h.id,
    title: title(h.title),
    place: `${hoodName[h.neighborhood_id ?? ""] ?? "—"} · ${cityName[h.city_id] ?? h.city_id}`,
    total: h.rent + h.bills + h.internet,
    bedrooms: h.bedrooms,
    cover: coverOf(h.property_images),
    availableFrom: h.available_from,
    minMonths: h.min_months,
  }));
  const options: PersonOption[] = people
    .filter((x) => x.stage !== "rented")
    .map((x) => ({
      key: x.key,
      name: x.name,
      email: x.email,
      accountId: x.accountId,
      hint: [
        x.accountId ? p.rentals.fromAccount : p.rentals.fromLeads,
        p.tenants.stages[x.stage],
        x.moveIn ? `${p.tenants.moveIn} ${formatDate(x.moveIn, lang)}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
    }));

  return (
    <>
      <PanelHeading title={p.rentals.title} body={p.rentals.body} />
      <RentalsBoard
        lang={lang}
        rentals={show(rows)}
        free={homes}
        people={show(options)}
        commission={settings.data ? Number(settings.data.commission_percent) : null}
        initialHome={param(sp.property) ?? undefined}
        initialPerson={param(sp.person)?.toLowerCase() ?? undefined}
        p={p}
      />
    </>
  );
}
