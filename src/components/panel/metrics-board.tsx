import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { formatInZone } from "@/lib/zoned";

export type Kpi = { key: "leads" | "visits" | "rentals"; now: number; prev: number };
export type Metrics = {
  kpis: Kpi[];
  commission: number;
  published: number;
  leadToVisit: number | null;
  visitToRental: number | null;
  weekly: { start: string; count: number }[];
  byIntent: { intent: string; count: number }[];
  topSaved: { slug: string; title: string; count: number }[];
  topRequested: { slug: string; title: string; count: number }[];
};

const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x * 100)}%`);

/**
 * Admin metrics. Headline numbers are stat tiles (not charts); the one trend is a
 * single-series bar chart in the brand hue (no legend: the title names it), with
 * per-bar tooltips and the same numbers in a table for screen readers.
 */
export function MetricsBoard({ lang, m, p }: { lang: Locale; m: Metrics; p: PanelCopy }) {
  const t = p.metrics;
  const max = Math.max(1, ...m.weekly.map((w) => w.count));
  const intentMax = Math.max(1, ...m.byIntent.map((i) => i.count));
  const delta = (k: Kpi) => {
    const d = k.now - k.prev;
    return tpl(t.vsPrev, { delta: `${d > 0 ? "+" : ""}${d}` });
  };

  return (
    <div className="flex flex-col gap-8">
      {/* Stat tiles */}
      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {m.kpis.map((k) => (
          <div key={k.key} className="flex flex-col gap-1 rounded-xl bg-surface p-5 shadow-card">
            <dt className="text-[13px] font-semibold text-ink-muted">{t[k.key]}</dt>
            <dd className="m-0 text-[34px] font-light leading-10 tabular-nums">{k.now}</dd>
            <dd className={`m-0 text-[13px] ${k.now >= k.prev ? "text-success" : "text-telha"}`}>{delta(k)}</dd>
          </div>
        ))}
        <div className="flex flex-col gap-1 rounded-xl bg-surface p-5 shadow-card">
          <dt className="text-[13px] font-semibold text-ink-muted">{t.commission}</dt>
          <dd className="m-0 text-[34px] font-light leading-10 tabular-nums">{formatEUR(m.commission, lang)}</dd>
        </div>
        <div className="flex flex-col gap-1 rounded-xl bg-surface p-5 shadow-card">
          <dt className="text-[13px] font-semibold text-ink-muted">{t.leadToVisit}</dt>
          <dd className="m-0 text-[34px] font-light leading-10 tabular-nums">{pct(m.leadToVisit)}</dd>
        </div>
        <div className="flex flex-col gap-1 rounded-xl bg-surface p-5 shadow-card">
          <dt className="text-[13px] font-semibold text-ink-muted">{t.visitToRental}</dt>
          <dd className="m-0 text-[34px] font-light leading-10 tabular-nums">{pct(m.visitToRental)}</dd>
        </div>
        <div className="flex flex-col gap-1 rounded-xl bg-surface p-5 shadow-card">
          <dt className="text-[13px] font-semibold text-ink-muted">{t.published}</dt>
          <dd className="m-0 text-[34px] font-light leading-10 tabular-nums">{m.published}</dd>
        </div>
      </dl>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] [&>*]:min-w-0">
        {/* Requests per week: single series, one hue */}
        <figure className="m-0 flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card sm:p-6">
          <figcaption className="flex items-baseline justify-between gap-3">
            <span className="text-[16px] font-semibold">{t.weekly}</span>
            <span className="text-[13px] text-ink-muted">{t.weeklyHint}</span>
          </figcaption>
          <div className="relative h-48 border-b border-line" aria-hidden>
            {/* Recessive gridline at the max */}
            <span className="absolute inset-x-0 top-0 border-t border-dashed border-line" />
            <span className="absolute -top-2.5 right-0 bg-surface pl-1 text-[11px] tabular-nums text-ink-muted">{max}</span>
            <ul className="m-0 flex h-full list-none items-end gap-[2px] p-0 pr-6">
              {m.weekly.map((w) => (
                <li key={w.start} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
                  <span
                    className="w-full max-w-9 rounded-t-[4px] bg-brand transition-opacity group-hover:opacity-80 group-focus-visible:outline group-focus-visible:outline-2 group-focus-visible:outline-[var(--focus)]"
                    style={{ height: `${Math.max(w.count ? 3 : 0, (w.count / max) * 100)}%` }}
                  />
                  <span className="pointer-events-none absolute bottom-[calc(100%+4px)] left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-[12px] text-white shadow-float group-hover:block group-focus-visible:block">
                    {tpl(t.week, { date: formatInZone(`${w.start}T12:00:00Z`, lang, "Europe/Lisbon", { day: "numeric", month: "short" }) })}: <strong>{w.count}</strong>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex gap-[2px] pr-6 text-[11px] text-ink-muted" aria-hidden>
            {m.weekly.map((w, i) => (
              <span key={w.start} className="flex-1 text-center">
                {i % 2 === 0 ? formatInZone(`${w.start}T12:00:00Z`, lang, "Europe/Lisbon", { day: "numeric", month: "short" }) : ""}
              </span>
            ))}
          </div>
          <table className="sr-only">
            <caption>{t.weekly}</caption>
            <tbody>
              {m.weekly.map((w) => (
                <tr key={w.start}>
                  <th scope="row">{tpl(t.week, { date: w.start })}</th>
                  <td>{w.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </figure>

        {/* Requests by type: labelled bars, values in text ink */}
        <section className="flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card sm:p-6">
          <h2 className="m-0 text-[16px] font-semibold">{t.byIntent}</h2>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {m.byIntent.map((i) => (
              <li key={i.intent} className="grid grid-cols-[96px_minmax(0,1fr)_32px] items-center gap-3 text-[14px]">
                <span className="truncate">{p.leads.intents[i.intent as keyof typeof p.leads.intents] ?? i.intent}</span>
                <span className="h-2.5 overflow-hidden rounded-full bg-surface-sunk">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${(i.count / intentMax) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums">{i.count}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
        <Ranked title={t.topSaved} unit={t.saves} items={m.topSaved} lang={lang} empty={p.common.empty} />
        <Ranked title={t.topRequested} unit={t.requests} items={m.topRequested} lang={lang} empty={p.common.empty} />
      </div>
    </div>
  );
}

function Ranked({ title, unit, items, lang, empty }: { title: string; unit: string; items: { slug: string; title: string; count: number }[]; lang: Locale; empty: string }) {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-surface p-5 shadow-card sm:p-6">
      <h2 className="m-0 text-[16px] font-semibold">{title}</h2>
      {items.length === 0 ? (
        <p className="m-0 text-[14px] text-ink-muted">{empty}</p>
      ) : (
        <ol className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((h, i) => (
            <li key={h.slug} className="flex items-center gap-3 text-[14px]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-surface-sunk text-[12px] font-semibold tabular-nums">{i + 1}</span>
              <Link href={`/${lang}/apartments/${h.slug}`} target="_blank" className="min-w-0 flex-1 truncate underline-offset-2 hover:underline">
                {h.title}
              </Link>
              <span className="shrink-0 tabular-nums text-ink-muted">
                {h.count} {unit}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
