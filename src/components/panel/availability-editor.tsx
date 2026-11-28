"use client";

import { useState } from "react";
import { Copy, Plus, Trash2 } from "lucide-react";
import type { PanelCopy } from "@/lib/panel-copy";
import { panelApi } from "./api";

export type Window = { weekday: number; start: string; end: string };

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first
const WORKDAYS = [2, 3, 4, 5];

/**
 * Weekly hours for video visits (Lisbon time). People can only book inside these, in 30-minute
 * slots, never twice at the same time. One row per weekday with its time ranges on single lines,
 * so the whole week fits on a phone screen. Native <details> keeps it out of the way.
 */
export function AvailabilityEditor({ initial, custom, weekdays, p }: { initial: Window[]; custom: boolean; weekdays: string[]; p: PanelCopy }) {
  const a = p.agenda.hours;
  const [rows, setRows] = useState<Window[]>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const change = (next: (r: Window[]) => Window[]) => {
    setRows(next);
    setState("idle");
  };
  const update = (i: number, patch: Partial<Window>) => change((r) => r.map((w, j) => (j === i ? { ...w, ...patch } : w)));
  const add = (weekday: number) =>
    change((r) => {
      const last = r.filter((w) => w.weekday === weekday).sort((x, y) => x.end.localeCompare(y.end)).at(-1);
      // After the last range of that day, or the usual morning block
      return [...r, last && last.end < "20:00" ? { weekday, start: last.end, end: `${String(Math.min(21, Number(last.end.slice(0, 2)) + 3)).padStart(2, "0")}:00` } : { weekday, start: "10:00", end: "13:00" }];
    });
  const copyMonday = () => change((r) => [...r.filter((w) => !WORKDAYS.includes(w.weekday)), ...WORKDAYS.flatMap((d) => r.filter((w) => w.weekday === 1).map((w) => ({ ...w, weekday: d })))]);
  const bad = rows.some((w) => w.end <= w.start);

  async function save() {
    setState("saving");
    try {
      await panelApi("/api/availability", "PUT", { windows: rows });
      setState("saved");
    } catch {
      setState("error");
    }
  }

  return (
    <details className="group rounded-xl bg-surface p-4 shadow-card sm:p-5" open={!custom}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
        <span>{a.title}</span>
        <span className="text-[13px] font-normal text-ink-muted group-open:hidden">{a.summary.replace("{n}", String(rows.length))}</span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="m-0 text-[14px] text-ink-muted">{custom ? a.body : a.defaults}</p>
        <ul className="m-0 flex list-none flex-col p-0">
          {ORDER.map((d) => {
            const day = rows.map((w, i) => ({ w, i })).filter(({ w }) => w.weekday === d).sort((x, y) => x.w.start.localeCompare(y.w.start));
            return (
              <li key={d} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 border-t border-line py-2 first:border-t-0 sm:grid-cols-[120px_minmax(0,1fr)_auto] sm:items-center">
                <span className="flex min-h-11 items-center text-[15px] font-semibold capitalize">{weekdays[d]}</span>
                <div className="col-span-2 row-start-2 flex flex-col gap-1 sm:col-span-1 sm:col-start-2 sm:row-start-1">
                  {day.length === 0 && <span className="flex min-h-11 items-center text-[14px] text-ink-muted">{a.closed}</span>}
                  {day.map(({ w, i }) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <input
                        type="time"
                        step={1800}
                        value={w.start}
                        aria-label={`${weekdays[d]}, ${a.from}`}
                        onChange={(e) => update(i, { start: e.target.value })}
                        className="ld-field__control ld-field__control--sm w-[7.5rem] tabular-nums"
                      />
                      <span aria-hidden className="text-ink-muted">–</span>
                      <input
                        type="time"
                        step={1800}
                        value={w.end}
                        aria-label={`${weekdays[d]}, ${a.to}`}
                        aria-invalid={w.end <= w.start || undefined}
                        onChange={(e) => update(i, { end: e.target.value })}
                        className="ld-field__control ld-field__control--sm w-[7.5rem] tabular-nums aria-[invalid=true]:outline aria-[invalid=true]:outline-2 aria-[invalid=true]:outline-telha"
                      />
                      <button type="button" aria-label={`${a.remove}: ${weekdays[d]} ${w.start}–${w.end}`} className="ld-btn ld-btn--sm ld-btn--ghost min-h-11 min-w-11 px-0" onClick={() => change((r) => r.filter((_, j) => j !== i))}>
                        <Trash2 aria-hidden strokeWidth={1.75} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  aria-label={a.addFor.replace("{day}", weekdays[d])}
                  title={a.addFor.replace("{day}", weekdays[d])}
                  className="ld-btn ld-btn--sm ld-btn--ghost col-start-2 row-start-1 min-h-11 min-w-11 px-0 sm:col-start-3"
                  onClick={() => add(d)}
                >
                  <Plus aria-hidden strokeWidth={1.75} />
                </button>
              </li>
            );
          })}
        </ul>
        {bad && <p role="alert" className="m-0 text-[14px] font-semibold text-telha">{a.invalid}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="ld-btn ld-btn--sm ld-btn--primary" disabled={state === "saving" || bad} onClick={save}>
            {state === "saving" ? p.common.saving : a.save}
          </button>
          {rows.some((w) => w.weekday === 1) && (
            <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={copyMonday}>
              <Copy aria-hidden strokeWidth={1.75} />
              {a.copyMonday}
            </button>
          )}
          <span role="status" className="text-[14px]">
            {state === "saved" ? a.saved : state === "error" ? p.common.error : ""}
          </span>
        </div>
      </div>
    </details>
  );
}
