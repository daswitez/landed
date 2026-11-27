"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarPlus, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { tpl } from "@/lib/tpl";
import { formatInZone, zonedToIso } from "@/lib/zoned";
import { panelApi } from "./api";

export type VisitTarget = {
  leadId?: string;
  propertyId?: string | null;
  name: string;
  email: string;
  timeZone?: string | null;
  lang: string;
  homeTitle?: string | null;
};

const tomorrow = () => {
  const d = new Date(Date.now() + 86400000);
  return d.toISOString().slice(0, 10);
};

/** Button + native modal dialog to book a video visit. Times are entered in Lisbon time. */
export function ScheduleVisit({ target, lang, p, className = "ld-btn ld-btn--sm ld-btn--primary" }: { target: VisitTarget; lang: Locale; p: PanelCopy; className?: string }) {
  const a = p.agenda;
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [date, setDate] = useState(tomorrow());
  const [time, setTime] = useState("17:00");
  const [duration, setDuration] = useState(30);
  const [link, setLink] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [error, setError] = useState("");

  const iso = date && time ? zonedToIso(date, time, "Europe/Lisbon") : null;
  const theirs = iso && target.timeZone ? formatInZone(iso, lang, target.timeZone, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }) : null;

  async function book(e: React.FormEvent) {
    e.preventDefault();
    if (!iso) return;
    setState("saving");
    try {
      await panelApi("/api/visits", "POST", {
        leadId: target.leadId,
        propertyId: target.propertyId ?? undefined,
        tenantName: target.name,
        tenantEmail: target.email,
        tenantTimeZone: target.timeZone ?? undefined,
        lang: ["en", "pt", "es"].includes(target.lang) ? target.lang : "en",
        startsAt: iso,
        durationMin: duration,
        meetingUrl: link.trim() || undefined,
      });
      setState("done");
      router.refresh();
    } catch (err) {
      setState("error");
      const m = err instanceof Error ? err.message : "";
      setError(/slot_taken|just taken|visit then/i.test(m) ? p.agenda.clash : m);
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          setState("idle");
          ref.current?.showModal();
        }}
      >
        <CalendarPlus aria-hidden strokeWidth={1.75} />
        {a.new}
      </button>
      <dialog ref={ref} className="ld-dialog" aria-labelledby={`${id}-t`} {...({ closedby: "any" } as object)}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 id={`${id}-t`} className="m-0 text-[22px] font-semibold leading-7">{a.dialogTitle}</h1>
            <p className="m-0 text-[14px] text-ink-muted">
              {target.name}
              {target.homeTitle ? ` · ${target.homeTitle}` : ""}
            </p>
          </div>
          <form method="dialog">
            <button type="submit" aria-label={p.common.cancel} className="ld-press grid h-10 w-10 place-items-center rounded-full hover:bg-surface-sunk">
              <X aria-hidden size={20} strokeWidth={1.75} />
            </button>
          </form>
        </div>

        {state === "done" ? (
          <div className="flex flex-col items-start gap-4">
            <p role="status" className="m-0 rounded-lg bg-success-100 px-4 py-3 text-[15px] text-success">{a.booked}</p>
            <form method="dialog">
              <button type="submit" autoFocus className="ld-btn ld-btn--primary">OK</button>
            </form>
          </div>
        ) : (
          <form onSubmit={book} className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <label className="ld-field">
                <span className="ld-field__label">{a.date}</span>
                <input type="date" required value={date} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} className="ld-field__control" autoFocus />
              </label>
              <label className="ld-field">
                <span className="ld-field__label">{a.time}</span>
                <input type="time" required step={900} value={time} onChange={(e) => setTime(e.target.value)} className="ld-field__control" />
              </label>
              <label className="ld-field col-span-2 sm:col-span-1">
                <span className="ld-field__label">{a.duration}</span>
                <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className="ld-field__control">
                  {[20, 30, 45, 60].map((m) => (
                    <option key={m} value={m}>{m} {a.minutes}</option>
                  ))}
                </select>
              </label>
            </div>
            {theirs && (
              <p className="m-0 rounded-lg bg-azulejo-100 px-4 py-3 text-[14px] text-brand">
                {tpl(a.tenantTime, { name: target.name.split(" ")[0], time: theirs })}
              </p>
            )}
            <label className="ld-field">
              <span className="ld-field__label">{a.link}</span>
              <input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/…" className="ld-field__control" />
              <span className="text-[13px] text-ink-muted">{a.linkHint}</span>
            </label>
            {state === "error" && (
              <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px]">{p.common.error} {error}</p>
            )}
            <button type="submit" className="ld-btn ld-btn--highlight self-stretch sm:self-end" disabled={state === "saving"}>
              {state === "saving" ? p.common.saving : a.book}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
