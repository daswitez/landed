import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { loadPeople } from "@/lib/server/people";
import { photoUrl } from "@/lib/data/listings";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { TenantsBoard, type HomeRef } from "@/components/panel/tenants-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelTenantsPage({ params }: PageProps<"/[lang]/panel/tenants">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="tenants">
      <Tenants lang={lang} />
    </PanelShell>
  );
}

async function Tenants({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase, show } = await getStaff(lang, `/${lang}/panel/tenants`);
  const [{ people, error }, props] = await Promise.all([
    loadPeople(supabase),
    supabase.from("properties").select("id, slug, title, property_images(storage_path, sort_order)"),
  ]);
  const homes: HomeRef[] = (props.data ?? []).map((h) => {
    const first = [...((h.property_images as { storage_path: string; sort_order: number }[]) ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
    return {
      id: h.id,
      slug: h.slug,
      title: (h.title as Record<string, string>)[lang] ?? (h.title as Record<string, string>).en,
      cover: first ? photoUrl(first.storage_path) : null,
    };
  });
  return (
    <>
      <PanelHeading title={p.tenants.title} body={p.tenants.body} />
      {error && (
        <p role="alert" className="m-0 mb-4 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {p.common.error} ({error})
        </p>
      )}
      <TenantsBoard lang={lang} people={show(people)} homes={homes} p={p} />
    </>
  );
}
