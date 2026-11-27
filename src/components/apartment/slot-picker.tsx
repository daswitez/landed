"use client";

import { useMemo, useState } from "react";

export type SlotLabels = { day: string; time: string; none: string; lisbon: string; loading: string; empty: string };

/**
 * Pick a free video-visit time: first the day, then the time — both native radios (keyboard
 * and screen readers work as usual), shown in the person's own time zone with Lisbon time beside it.
 * "None of these" falls back to writing preferred times.
 */
export function SlotPicker({
  slots,
  loading,
  lang,
  tz,
  t,
  value,
  onChange,
}: {
  slots: string[];
  loading: boolean;
  lang: string;
  tz: string;
  t: SlotLabels;
  value: string | "none" | null;
  onChange: (v: string | "none") => void;
}) {
  const zone = tz || "Europe/Lisbon";
  const dayKey = useMemo(() => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }), [zone]);
  const days = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const s of slots) {
      const k = dayKey.format(new Date(s));
      map.set(k, [...(map.get(k) ?? []), s]);
    }
    return [...map.entries()].slice(0, 10);
  }, [slots, dayKey]);
  const [day, setDay] = useState<string | null>(null);
  const activeDay = day ?? days[0]?.[0] ?? null;
  const times = days.find(([k]) => k === activeDay)?.[1] ?? [];
  const dayLabel = (iso: string) => new Intl.DateTimeFormat(lang, { timeZone: zone, weekday: "short", day: "numeric", month: "short" }).format(new Date(iso));
  const timeLabel = (iso: string, z = zone) => new Intl.DateTimeFormat(lang, { timeZone: z, hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  const sameZone = timeLabel(slots[0] ?? new Date().toISOString()) === timeLabel(slots[0] ?? new Date().toISOString(), "Europe/Lisbon");

  if (loading) return <p className="m-0 text-[14px] text-ink-muted" aria-busy="true">{t.loading}</p>;
  if (!days.length) return <p className="m-0 rounded-md bg-surface-sunk px-4 py-3 text-[14px] text-ink-muted">{t.empty}</p>;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="ld-field__label mb-2 p-0">{t.day}</legend>
        <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
          {days.map(([k, list]) => (
            <label key={k} className="ld-chip ld-chip--check relative shrink-0 capitalize">
              <input
                type="radio"
                name="slot-day"
                value={k}
                checked={k === activeDay}
                onChange={() => {
                  setDay(k);
                  if (value && value !== "none" && !list.includes(value)) onChange(list[0]);
                }}
                className="sr-only"
              />
              {dayLabel(list[0])}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="ld-field__label mb-2 p-0">{t.time}</legend>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {times.map((s) => (
            <label key={s} className="ld-chip ld-chip--check relative justify-center tabular-nums">
              <input type="radio" name="slot" value={s} checked={value === s} onChange={() => onChange(s)} required={value !== "none"} className="sr-only" />
              <span className="flex flex-col items-center leading-tight">
                {timeLabel(s)}
                {!sameZone && <span className="text-[11px] font-normal opacity-70">{t.lisbon} {timeLabel(s, "Europe/Lisbon")}</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-center gap-2 text-[14px]">
        <input type="radio" name="slot" value="none" checked={value === "none"} onChange={() => onChange("none")} className="h-4 w-4 accent-[var(--brand)]" />
        {t.none}
      </label>
    </div>
  );
}
