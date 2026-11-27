import Link from "next/link";
import { CalendarClock, Video } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/format";
import { formatInZone } from "@/lib/zoned";
import { VisitActions } from "./visit-actions";

type T = Dictionary["auth"]["account"]["requests"];
export type MyRequest = {
  id: string;
  intent: keyof T["intents"];
  status: keyof T["statuses"];
  created_at: string;
  home: { slug: string; title: string } | null;
};
export type MyVisit = { id: string; starts_at: string; duration_min: number; meeting_url: string; home: string | null; agent: string | null };

/** What the person asked for, where it stands, and their next video visit. */
export function MyRequests({ lang, t, requests, visits, timeZone }: { lang: Locale; t: T; requests: MyRequest[]; visits: MyVisit[]; timeZone: string | null }) {
  return (
    <section aria-labelledby="my-requests" className="flex flex-col gap-4">
      <h2 id="my-requests" className="heading-l m-0">{t.title}</h2>

      {visits.map((v) => (
        <div key={v.id} className="flex flex-col gap-3 rounded-xl bg-azulejo-100 p-5 text-azulejo-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CalendarClock aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
            <div className="flex flex-col gap-0.5">
              <strong className="text-[16px] font-semibold">
                {t.visit} · {formatInZone(v.starts_at, lang, timeZone ?? "Europe/Lisbon", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}
              </strong>
              <span className="text-[14px]">
                {v.home ?? ""}
                {v.agent ? ` · ${t.with} ${v.agent}` : ""} · {v.duration_min} min
              </span>
            </div>
          </div>
          <a href={v.meeting_url} target="_blank" rel="noopener noreferrer" className="ld-btn ld-btn--sm ld-btn--primary self-start sm:self-auto">
            <Video aria-hidden strokeWidth={1.75} />
            {t.join}
          </a>
          </div>
          <VisitActions id={v.id} t={t.visitActions} />
        </div>
      ))}

      {requests.length === 0 ? (
        <p className="body-l m-0 rounded-xl bg-surface-sunk p-5 text-ink-muted sm:p-8">{t.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-col gap-1 rounded-xl bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="rounded-full bg-azulejo-100 px-2.5 py-1 font-semibold text-brand">{t.intents[r.intent]}</span>
                  <span className="text-ink-muted">{formatDate(r.created_at.slice(0, 10), lang)}</span>
                </div>
                {r.home ? (
                  <Link href={`/${lang}/apartments/${r.home.slug}`} className="truncate text-[15px] font-semibold text-ink underline-offset-2 hover:underline">
                    {r.home.title}
                  </Link>
                ) : (
                  <span className="text-[15px] font-semibold">Landed</span>
                )}
              </div>
              <span className="text-[14px] font-medium text-success">{t.statuses[r.status]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
