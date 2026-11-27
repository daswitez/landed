import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";

const requestTime = () => Date.now();
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { AgendaBoard, type Visit } from "@/components/panel/agenda-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelAgendaPage({ params }: PageProps<"/[lang]/panel/agenda">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="agenda">
      <Agenda lang={lang} />
    </PanelShell>
  );
}

async function Agenda({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase } = await getStaff(lang, `/${lang}/panel/agenda`);
  const now = requestTime(); // request-time render (cookies), so the clock is per request
  const [visits, staff] = await Promise.all([
    supabase.from("visits").select("*, properties(slug, title)").order("starts_at").limit(300),
    supabase.from("profiles").select("id, full_name").in("role", ["agent", "admin"]),
  ]);
  const agent = Object.fromEntries((staff.data ?? []).map((s) => [s.id, s.full_name ?? "—"]));
  const rows: Visit[] = (visits.data ?? []).map((v) => ({
    id: v.id,
    starts_at: v.starts_at,
    duration_min: v.duration_min,
    meeting_url: v.meeting_url,
    status: v.status,
    tenant_name: v.tenant_name,
    tenant_email: v.tenant_email,
    tenant_time_zone: v.tenant_time_zone,
    home: v.properties ? ((v.properties.title as Record<string, string>)[lang] ?? (v.properties.title as Record<string, string>).en) : null,
    homeSlug: v.properties?.slug ?? null,
    agent: agent[v.agent_id] ?? "—",
  }));
  return (
    <>
      <PanelHeading title={p.agenda.title} body={p.agenda.body} />
      {visits.error && (
        <p role="alert" className="m-0 mb-4 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {p.common.error} ({visits.error.message})
        </p>
      )}
      <AgendaBoard lang={lang} visits={rows} now={now} p={p} />
    </>
  );
}
