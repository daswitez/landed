"use client";

import { useRouter } from "next/navigation";
import { Video } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { dayInZone, formatInZone } from "@/lib/zoned";
import { Badge } from "./panel-shell";
import { alertError } from "./leads-board";
import { panelApi } from "./api";

export type Visit = {
  id: string;
  starts_at: string;
  duration_min: number;
  meeting_url: string;
  status: "scheduled" | "done" | "cancelled" | "no_show";
  tenant_name: string;
  tenant_email: string;
  tenant_time_zone: string | null;
  home: string | null;
  homeSlug: string | null;
  agent: string;
};

const TONE = { scheduled: "brand", done: "success", cancelled: "neutral", no_show: "danger" } as const;

export function AgendaBoard({ lang, visits, now, p }: { lang: Locale; visits: Visit[]; now: number; p: PanelCopy }) {
  const a = p.agenda;
  const router = useRouter();
  const upcoming = visits.filter((v) => new Date(v.starts_at).getTime() + v.duration_min * 60000 >= now && v.status === "scheduled");
  const past = visits.filter((v) => !upcoming.includes(v)).reverse();
  const today = dayInZone(new Date(now).toISOString());
  const tomorrow = dayInZone(new Date(now + 86400000).toISOString());

  const days = new Map<string, Visit[]>();
  for (const v of upcoming) {
    const d = dayInZone(v.starts_at);
    days.set(d, [...(days.get(d) ?? []), v]);
  }

  async function set(id: string, status: Visit["status"]) {
    await panelApi(`/api/visits/${id}`, "PATCH", { status }).catch(() => alertError(p));
    router.refresh();
  }

  const row = (v: Visit, actions: boolean) => (
    <li key={v.id} className="flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card sm:flex-row sm:items-center">
      <div className="flex w-24 shrink-0 flex-col">
        <strong className="text-[20px] font-semibold tabular-nums">{formatInZone(v.starts_at, lang, "Europe/Lisbon", { hour: "2-digit", minute: "2-digit" })}</strong>
        <span className="text-[12px] text-ink-muted">{v.duration_min} {a.minutes}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={TONE[v.status]}>{a.statuses[v.status]}</Badge>
          <strong className="truncate text-[15px] font-semibold">{v.tenant_name}</strong>
          <span className="text-[13px] text-ink-muted">{a.with} {v.agent}</span>
        </div>
        <span className="truncate text-[13px] text-ink-muted">
          {v.home ?? v.tenant_email}
          {v.tenant_time_zone && ` · ${a.theirTime}: ${formatInZone(v.starts_at, lang, v.tenant_time_zone, { hour: "2-digit", minute: "2-digit", timeZoneName: "short" })}`}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">
        {actions && (
          <a href={v.meeting_url} target="_blank" rel="noopener noreferrer" className="ld-btn ld-btn--sm ld-btn--primary">
            <Video aria-hidden strokeWidth={1.75} />
            {a.join}
          </a>
        )}
        {v.status === "scheduled" && (
          <>
            <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => set(v.id, "done")}>{a.markDone}</button>
            <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => set(v.id, "no_show")}>{a.noShow}</button>
            <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => set(v.id, "cancelled")}>{a.cancel}</button>
          </>
        )}
      </div>
    </li>
  );

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4">
        <h2 className="m-0 text-[18px] font-semibold">{a.upcoming} <span className="font-normal text-ink-muted">({upcoming.length})</span></h2>
        {upcoming.length === 0 && <p className="body m-0 rounded-xl bg-surface-sunk p-6 text-ink-muted">{p.common.empty}</p>}
        {[...days.entries()].map(([day, list]) => (
          <div key={day} className="flex flex-col gap-2">
            <h3 className="m-0 text-[14px] font-semibold text-ink-muted first-letter:uppercase">
              {day === today ? a.today : day === tomorrow ? a.tomorrow : formatInZone(list[0].starts_at, lang, "Europe/Lisbon", { weekday: "long", day: "numeric", month: "long" })}
            </h3>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">{list.map((v) => row(v, true))}</ul>
          </div>
        ))}
      </section>
      {past.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="m-0 text-[18px] font-semibold">{a.past} <span className="font-normal text-ink-muted">({past.length})</span></h2>
          <ul className="m-0 flex list-none flex-col gap-2 p-0">{past.map((v) => row(v, false))}</ul>
        </section>
      )}
    </div>
  );
}
