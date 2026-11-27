import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { cities } from "@/lib/data/catalog";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { RequestsBoard, type OwnerRequest } from "@/components/panel/requests-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelRequestsPage({ params }: PageProps<"/[lang]/panel/requests">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="requests">
      <Requests lang={lang} />
    </PanelShell>
  );
}

async function Requests({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase, profile, show } = await getStaff(lang, `/${lang}/panel/requests`);
  const { data } = await supabase.from("owner_requests").select("*, properties(id, title, status)").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PanelHeading title={p.requests.title} body={p.requests.body} />
      <RequestsBoard
        lang={lang}
        requests={show((data ?? []) as OwnerRequest[])}
        me={profile.id}
        cities={Object.fromEntries(cities.map((c) => [c.id, c.name]))}
        p={p}
      />
    </>
  );
}
