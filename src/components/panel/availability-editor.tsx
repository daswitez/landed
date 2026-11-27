"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { PanelCopy } from "@/lib/panel-copy";
import { panelApi } from "./api";

export type Window = { weekday: number; start: string; end: string };

/**
 * Weekly hours for video visits (Lisbon time). People can only book inside these, in 30-minute
 * slots, never twice at the same time. Native <details> so it stays out of the way.
 */
export function AvailabilityEditor({ initial, custom, weekdays, p }: { initial: Window[]; custom: boolean; weekdays: string[]; p: PanelCopy }) {
  const a = p.agenda.hours;
  const [rows, setRows] = useState<Window[]>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const order = [1, 2, 3, 4, 5, 6, 0];

  const update = (i: number, patch: Partial<Window>) => {
    setRows((r) => r.map((w, j) => (j === i ? { ...w, ...patch } : w)));
    setState("idle");
  };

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
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
        <span>{a.title}</span>
        <span className="text-[13px] font-normal text-ink-muted group-open:hidden">{a.summary.replace("{n}", String(rows.length))}</span>
      </summary>
      <div className="mt-4 flex flex-col gap-3">
        <p className="m-0 text-[14px] text-ink-muted">{custom ? a.body : a.defaults}</p>
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {rows
            .map((w, i) => ({ w, i }))
            .sort((x, y) => order.indexOf(x.w.weekday) - order.indexOf(y.w.weekday) || x.w.start.localeCompare(y.w.start))
            .map(({ w, i }) => (
              <li key={i} className="flex flex-wrap items-end gap-2">
                <label className="ld-field min-w-[140px] flex-1">
                  <span className="ld-field__label">{a.day}</span>
                  <select value={w.weekday} onChange={(e) => update(i, { weekday: Number(e.target.value) })} className="ld-field__control">
                    {order.map((d) => (
                      <option key={d} value={d}>{weekdays[d]}</option>
                    ))}
                  </select>
                </label>
                <label className="ld-field">
                  <span className="ld-field__label">{a.from}</span>
                  <input type="time" step={1800} value={w.start} onChange={(e) => update(i, { start: e.target.value })} className="ld-field__control" />
                </label>
                <label className="ld-field">
                  <span className="ld-field__label">{a.to}</span>
                  <input type="time" step={1800} value={w.end} onChange={(e) => update(i, { end: e.target.value })} className="ld-field__control" />
                </label>
                <button type="button" aria-label={a.remove} className="ld-btn ld-btn--sm ld-btn--ghost mb-1" onClick={() => setRows((r) => r.filter((_, j) => j !== i))}>
                  <Trash2 aria-hidden strokeWidth={1.75} />
                </button>
              </li>
            ))}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => setRows((r) => [...r, { weekday: 1, start: "10:00", end: "13:00" }])}>
            <Plus aria-hidden strokeWidth={1.75} />
            {a.add}
          </button>
          <button type="button" className="ld-btn ld-btn--sm ld-btn--primary" disabled={state === "saving"} onClick={save}>
            {state === "saving" ? p.common.saving : a.save}
          </button>
          <span role="status" className="text-[14px]">
            {state === "saved" ? a.saved : state === "error" ? p.common.error : ""}
          </span>
        </div>
      </div>
    </details>
  );
}
