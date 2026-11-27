"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarSync, X } from "lucide-react";

export type VisitActionLabels = {
  change: string;
  cancel: string;
  changeTitle: string;
  cancelTitle: string;
  messageLabel: string;
  changePlaceholder: string;
  confirmChange: string;
  confirmCancel: string;
  back: string;
  sending: string;
  doneChange: string;
  doneCancel: string;
  error: string;
};

/** Cancel or ask for another time, inline (no modal): the card expands into a short form. */
export function VisitActions({ id, t }: { id: string; t: VisitActionLabels }) {
  const router = useRouter();
  const [mode, setMode] = useState<null | "cancel" | "reschedule">(null);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!mode) return;
    setState("sending");
    const message = String(new FormData(e.currentTarget).get("message") ?? "").trim();
    const res = await fetch(`/api/visits/${id}/tenant`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: mode, message: message || undefined }),
    }).catch(() => null);
    if (!res?.ok) return setState("error");
    setState("done");
    router.refresh();
  }

  if (state === "done") {
    return <p role="status" className="m-0 text-[14px] font-semibold">{mode === "cancel" ? t.doneCancel : t.doneChange}</p>;
  }
  if (!mode) {
    return (
      <div className="flex flex-wrap gap-2">
        <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => setMode("reschedule")}>
          <CalendarSync aria-hidden strokeWidth={1.75} />
          {t.change}
        </button>
        <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => setMode("cancel")}>
          <X aria-hidden strokeWidth={1.75} />
          {t.cancel}
        </button>
      </div>
    );
  }
  return (
    <form onSubmit={submit} className="flex w-full flex-col gap-3 rounded-lg bg-surface p-4 text-ink">
      <strong className="text-[15px]">{mode === "cancel" ? t.cancelTitle : t.changeTitle}</strong>
      <label className="ld-field">
        <span className="ld-field__label">{t.messageLabel}</span>
        <textarea name="message" rows={2} maxLength={500} placeholder={mode === "reschedule" ? t.changePlaceholder : undefined} className="ld-field__control" />
      </label>
      {state === "error" && <p role="alert" className="m-0 text-[14px] text-telha">{t.error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={state === "sending"} className={`ld-btn ld-btn--sm ${mode === "cancel" ? "bg-telha text-white" : "ld-btn--primary"}`}>
          {state === "sending" ? t.sending : mode === "cancel" ? t.confirmCancel : t.confirmChange}
        </button>
        <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => { setMode(null); setState("idle"); }}>
          {t.back}
        </button>
      </div>
    </form>
  );
}
