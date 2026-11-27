import Image from "next/image";
import { CalendarRange, FileText, KeyRound, MapPin, UserRound } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";

export type Lease = {
  id: string;
  status: "active" | "ended" | "cancelled";
  start_date: string;
  end_date: string | null;
  monthly_rent: number;
  title: Record<string, string>;
  address: string;
  neighborhood: string | null;
  city: string;
  deposit_months: number;
  cover: string | null;
  agent_name: string | null;
  docs: { id: string; doc_type: string; file_name: string }[];
};

type T = Dictionary["auth"]["account"]["lease"];

/** The home a person rents through Landed: where, how long, how much, who to call, and the papers. */
export function MyLease({ lang, t, leases, docLabels, today }: { lang: Locale; t: T; leases: Lease[]; docLabels: Record<string, string>; today: string }) {
  const current = leases.find((l) => l.status === "active");
  const past = leases.filter((l) => l !== current && l.status !== "cancelled");
  if (!current && !past.length) return null;
  const upcoming = current && current.start_date > today;

  return (
    <section aria-labelledby="lease-title" className="flex flex-col gap-4">
      <h2 id="lease-title" className="heading-l m-0">{t.title}</h2>
      {current && (
        <article className="grid grid-cols-1 overflow-hidden rounded-xl bg-surface shadow-card md:grid-cols-5">
          {current.cover && (
            <div className="relative min-h-[200px] md:col-span-2">
              <Image src={current.cover} alt="" fill sizes="(min-width: 768px) 400px, 100vw" className="object-cover" />
            </div>
          )}
          <div className={`flex min-w-0 flex-col gap-4 p-5 sm:p-8 ${current.cover ? "md:col-span-3" : "md:col-span-5"}`}>
            <div className="flex flex-col gap-1">
              <span className="self-start rounded-full bg-[var(--success-100)] px-3 py-1 text-[13px] font-semibold text-[var(--success-600)]">
                {upcoming ? tpl(t.startsOn, { date: formatDate(current.start_date, lang) }) : t.active}
              </span>
              <h3 className="m-0 mt-2 text-[22px] font-semibold leading-tight">{current.title[lang] ?? current.title.en}</h3>
              <p className="m-0 flex items-center gap-1.5 text-[14px] text-ink-muted">
                <MapPin aria-hidden size={14} strokeWidth={1.75} />
                {current.address}
                {current.neighborhood ? ` · ${current.neighborhood}` : ""} · {current.city}
              </p>
            </div>
            <dl className="m-0 grid grid-cols-1 gap-3 text-[14px] sm:grid-cols-2">
              <div className="flex items-start gap-2">
                <CalendarRange aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
                <div>
                  <dt className="text-ink-muted">{t.dates}</dt>
                  <dd className="m-0 font-semibold">
                    {formatDate(current.start_date, lang)} → {current.end_date ? formatDate(current.end_date, lang) : t.open}
                  </dd>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <KeyRound aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
                <div>
                  <dt className="text-ink-muted">{t.rent}</dt>
                  <dd className="m-0 font-semibold tabular-nums">
                    {formatEUR(current.monthly_rent, lang)}/{t.month} · {tpl(t.deposit, { n: current.deposit_months })}
                  </dd>
                </div>
              </div>
              {current.agent_name && (
                <div className="flex items-start gap-2">
                  <UserRound aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
                  <div>
                    <dt className="text-ink-muted">{t.agent}</dt>
                    <dd className="m-0 font-semibold">{current.agent_name}</dd>
                  </div>
                </div>
              )}
            </dl>
            <div className="flex flex-col gap-2">
              <h4 className="m-0 text-[14px] font-semibold">{t.papers}</h4>
              {current.docs.length ? (
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {current.docs.map((d) => (
                    <li key={d.id}>
                      <a href={`/api/rental-documents/${d.id}`} target="_blank" className="flex items-center gap-2 text-[14px] text-brand underline-offset-2 hover:underline">
                        <FileText aria-hidden size={15} strokeWidth={1.75} />
                        {docLabels[d.doc_type] ?? t.docTypes[d.doc_type as keyof typeof t.docTypes] ?? d.doc_type}: {d.file_name}
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="m-0 text-[14px] text-ink-muted">{t.noPapers}</p>
              )}
            </div>
          </div>
        </article>
      )}
      {past.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {past.map((l) => (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-4 py-3 text-[14px] shadow-card">
              <span className="font-semibold">{l.title[lang] ?? l.title.en}</span>
              <span className="text-ink-muted">
                {t.ended} · {formatDate(l.start_date, lang)} → {l.end_date ? formatDate(l.end_date, lang) : "—"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
