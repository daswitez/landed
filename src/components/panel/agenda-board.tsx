"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Video } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { dayInZone, formatInZone, zonedToIso } from "@/lib/zoned";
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
  agentId: string;
  bookedBy: "agent" | "tenant" | "assistant";
};

const TONE = { scheduled: "brand", done: "success", cancelled: "neutral", no_show: "danger" } as const;

export function AgendaBoard({ lang, visits, now, me, p }: { lang: Locale; visits: Visit[]; now: number; me: string; p: PanelCopy }) {
  const a = p.agenda;
  const router = useRouter();
  const [scope, setScope] = useState<"mine" | "all">("mine");
  const [moving, setMoving] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const shown = scope === "mine" ? visits.filter((v) => v.agentId === me) : visits;
  const upcoming = shown.filter((v) => new Date(v.starts_at).getTime() + v.duration_min * 60000 >= now && v.status === "scheduled");
  const past = shown.filter((v) => !upcoming.includes(v)).reverse();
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

  async function reschedule(e: React.FormEvent<HTMLFormElement>, id: string) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const startsAt = zonedToIso(String(f.get("date")), String(f.get("time")), "Europe/Lisbon");
    setMsg(null);
    try {
      await panelApi(`/api/visits/${id}`, "PATCH", { startsAt });
      setMoving(null);
      setMsg(a.moved);
      router.refresh();
    } catch (err) {
      setMsg(String((err as Error).message).includes("slot_taken") || String((err as Error).message).includes("visit then") ? a.clash : p.common.error);
    }
  }

  const row = (v: Visit, actions: boolean) => (
    <li key={v.id} className="flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex w-24 shrink-0 flex-col">
          <strong className="text-[20px] font-semibold tabular-nums">{formatInZone(v.starts_at, lang, "Europe/Lisbon", { hour: "2-digit", minute: "2-digit" })}</strong>
          <span className="text-[12px] text-ink-muted">{v.duration_min} {a.minutes}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={TONE[v.status]}>{a.statuses[v.status]}</Badge>
            <strong className="truncate text-[15px] font-semibold">{v.tenant_name}</strong>
            <span className="text-[13px] text-ink-muted">{a.with} {v.agent}</span>
            {v.bookedBy !== "agent" && <span className="rounded-full bg-azulejo-100 px-2 py-0.5 text-[12px] font-semibold text-brand">{a.bookedBy[v.bookedBy]}</span>}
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
              {actions && (
                <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" aria-expanded={moving === v.id} onClick={() => setMoving(moving === v.id ? null : v.id)}>
                  <CalendarClock aria-hidden strokeWidth={1.75} />
                  {a.move}
                </button>
              )}
              <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => set(v.id, "done")}>{a.markDone}</button>
              <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => set(v.id, "no_show")}>{a.noShow}</button>
              <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => set(v.id, "cancelled")}>{a.cancel}</button>
            </>
          )}
        </div>
      </div>
      {moving === v.id && (
        <form onSubmit={(e) => reschedule(e, v.id)} className="flex flex-wrap items-end gap-3 rounded-lg bg-surface-sunk p-3">
          <label className="ld-field">
            <span className="ld-field__label">{a.date}</span>
            <input name="date" type="date" required defaultValue={dayInZone(v.starts_at)} min={today} className="ld-field__control" />
          </label>
          <label className="ld-field">
            <span className="ld-field__label">{a.time}</span>
            <input name="time" type="time" required step={900} defaultValue={formatInZone(v.starts_at, "en", "Europe/Lisbon", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} className="ld-field__control" />
          </label>
          <button type="submit" className="ld-btn ld-btn--sm ld-btn--primary">{a.moveSave}</button>
          <p className="m-0 basis-full text-[13px] text-ink-muted">{a.moveHint}</p>
        </form>
      )}
    </li>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={a.scope}>
        {(["mine", "all"] as const).map((s) => (
          <button key={s} type="button" aria-pressed={scope === s} onClick={() => setScope(s)} className={`ld-btn ld-btn--sm ${scope === s ? "ld-btn--primary" : "ld-btn--secondary"}`}>
            {s === "mine" ? a.mine : a.all}
          </button>
        ))}
      </div>
      <p role="status" className="m-0 text-[14px] empty:hidden">{msg}</p>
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
