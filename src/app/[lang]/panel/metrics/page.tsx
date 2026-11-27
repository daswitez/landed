import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { MetricsBoard, type Metrics } from "@/components/panel/metrics-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

// Request-time page (cookies): read the clock outside render helpers
const requestTime = () => Date.now();
const DAY = 86400000;

export default async function PanelMetricsPage({ params }: PageProps<"/[lang]/panel/metrics">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="metrics">
      <MetricsContent lang={lang} />
    </PanelShell>
  );
}

async function MetricsContent({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase } = await getStaff(lang, `/${lang}/panel/metrics`);
  const now = requestTime();
  const iso = (ms: number) => new Date(ms).toISOString();
  const from60 = iso(now - 60 * DAY);
  const monthStart = new Date(now);
  monthStart.setUTCDate(1);
  const monthIso = monthStart.toISOString().slice(0, 10);

  const [leads, visits, rentals, published, saved, props] = await Promise.all([
    supabase.from("assistant_leads").select("created_at, intent, property_id").gte("created_at", from60).limit(5000),
    supabase.from("visits").select("created_at").gte("created_at", from60).limit(5000),
    supabase.from("rentals").select("start_date, created_at, status, commission_amount").gte("created_at", from60).limit(5000),
    supabase.from("properties").select("id", { count: "exact", head: true }).eq("status", "published"),
    supabase.rpc("staff_saved_counts"),
    supabase.from("properties").select("id, slug, title"),
  ]);

  const in30 = (d: string) => Date.parse(d) >= now - 30 * DAY;
  const inPrev = (d: string) => Date.parse(d) < now - 30 * DAY;
  const L = leads.data ?? [];
  const V = visits.data ?? [];
  const R = (rentals.data ?? []).filter((r) => r.status !== "cancelled");
  const count = <T,>(rows: T[], key: (r: T) => string, f: (d: string) => boolean) => rows.filter((r) => f(key(r))).length;

  // Weekly buckets (Mondays), last 8 weeks
  const today = new Date(now);
  const monday = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - ((today.getUTCDay() + 6) % 7)));
  const weekly = Array.from({ length: 8 }, (_, i) => {
    const start = monday.getTime() - (7 - i) * 7 * DAY;
    return { start: iso(start).slice(0, 10), count: L.filter((l) => Date.parse(l.created_at) >= start && Date.parse(l.created_at) < start + 7 * DAY).length };
  });

  const leads30 = count(L, (l) => l.created_at, in30);
  const visits30 = count(V, (v) => v.created_at, in30);
  const rentals30 = count(R, (r) => r.created_at, in30);
  const titleOf = new Map((props.data ?? []).map((h) => [h.id, { slug: h.slug, title: (h.title as Record<string, string>)[lang] ?? (h.title as Record<string, string>).en }]));
  const bySlug = new Map([...titleOf.values()].map((v) => [v.slug, v.title]));

  const intents = new Map<string, number>();
  const perHome = new Map<string, number>();
  for (const l of L.filter((x) => in30(x.created_at))) {
    intents.set(l.intent, (intents.get(l.intent) ?? 0) + 1);
    if (l.property_id) perHome.set(l.property_id, (perHome.get(l.property_id) ?? 0) + 1);
  }

  const m: Metrics = {
    kpis: [
      { key: "leads", now: leads30, prev: count(L, (l) => l.created_at, inPrev) },
      { key: "visits", now: visits30, prev: count(V, (v) => v.created_at, inPrev) },
      { key: "rentals", now: rentals30, prev: count(R, (r) => r.created_at, inPrev) },
    ],
    commission: R.filter((r) => r.start_date >= monthIso).reduce((s, r) => s + Number(r.commission_amount ?? 0), 0),
    published: published.count ?? 0,
    leadToVisit: leads30 ? visits30 / leads30 : null,
    visitToRental: visits30 ? rentals30 / visits30 : null,
    weekly,
    byIntent: [...intents.entries()].map(([intent, c]) => ({ intent, count: c })).sort((a, b) => b.count - a.count),
    topSaved: ((saved.data ?? []) as { home_slug: string; saves: number }[])
      .filter((s) => bySlug.has(s.home_slug))
      .sort((a, b) => Number(b.saves) - Number(a.saves))
      .slice(0, 5)
      .map((s) => ({ slug: s.home_slug, title: bySlug.get(s.home_slug)!, count: Number(s.saves) })),
    topRequested: [...perHome.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .flatMap(([id, c]) => (titleOf.has(id) ? [{ ...titleOf.get(id)!, count: c }] : [])),
  };

  return (
    <>
      <PanelHeading title={p.metrics.title} body={p.metrics.body} />
      <MetricsBoard lang={lang} m={m} p={p} />
    </>
  );
}
