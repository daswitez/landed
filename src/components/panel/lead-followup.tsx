"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, Send, X } from "lucide-react";
import type { PanelCopy } from "@/lib/panel-copy";
import { replyTemplate, type ReplyTemplateId } from "@/lib/reply-templates";
import { dayInZone, zonedToIso } from "@/lib/zoned";
import { panelApi } from "./api";

/** "Next step": a date (Lisbon) and a short note. Quick picks for tomorrow / in 3 days. */
export function NextAction({ leadId, at, note, now, p }: { leadId: string; at: string | null; note: string | null; now: number; p: PanelCopy }) {
  const f = p.leads.follow;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "saving">("idle");
  const inDays = (d: number) => dayInZone(new Date(now + d * 86400000).toISOString());

  async function save(date: string | null, text: string | null) {
    setState("saving");
    await panelApi(`/api/leads/${leadId}`, "PATCH", {
      nextActionAt: date ? zonedToIso(date, "09:00", "Europe/Lisbon") : null,
      nextActionNote: date ? text || null : null,
    }).catch(() => {});
    setState("idle");
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => setOpen(true)}>
        <CalendarCheck aria-hidden strokeWidth={1.75} />
        {at ? f.change : f.set}
      </button>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap items-end gap-2 rounded-lg bg-surface-sunk p-3"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        save(String(d.get("date")), String(d.get("note") ?? "").trim());
      }}
    >
      <label className="ld-field">
        <span className="ld-field__label">{f.when}</span>
        <input name="date" type="date" required min={inDays(0)} defaultValue={at ? dayInZone(at) : inDays(1)} className="ld-field__control" />
      </label>
      <label className="ld-field min-w-[180px] flex-1">
        <span className="ld-field__label">{f.what}</span>
        <input name="note" maxLength={300} defaultValue={note ?? ""} placeholder={f.placeholder} className="ld-field__control" />
      </label>
      <button type="submit" className="ld-btn ld-btn--sm ld-btn--primary" disabled={state === "saving"}>{p.common.save}</button>
      {at && (
        <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => save(null, null)}>{f.clear}</button>
      )}
      <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => setOpen(false)}>{p.common.cancel}</button>
    </form>
  );
}

/** Reply by email from the panel, starting from a template in the person's language. */
export function ReplyDialog({
  leadId, lang, name, agent, home, link, docs, p,
}: { leadId: string; lang: string; name: string; agent: string; home: string | null; link: string | null; docs: string[]; p: PanelCopy }) {
  const r = p.leads.replyBox;
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const router = useRouter();
  const vars = { name: name.split(" ")[0], agent: agent.split(" ")[0], home, link, docs: docs.map((d) => `- ${d}`).join("\n") };
  const [tpl, setTpl] = useState<ReplyTemplateId>("first");
  const [draft, setDraft] = useState(() => replyTemplate(lang, "first", vars));
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  function pick(t: ReplyTemplateId) {
    setTpl(t);
    setDraft(replyTemplate(lang, t, vars));
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    try {
      await panelApi(`/api/leads/${leadId}/reply`, "POST", draft);
      setState("sent");
      router.refresh();
    } catch {
      setState("error");
    }
  }

  return (
    <>
      <button
        type="button"
        className="ld-btn ld-btn--sm ld-btn--primary"
        onClick={() => {
          setState("idle");
          ref.current?.showModal();
        }}
      >
        <Send aria-hidden strokeWidth={1.75} />
        {r.open}
      </button>
      <dialog ref={ref} className="ld-dialog" aria-labelledby={`${id}-t`} {...({ closedby: "any" } as object)}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h2 id={`${id}-t`} className="m-0 text-[20px] font-semibold">{r.title.replace("{name}", name)}</h2>
            <p className="m-0 text-[13px] text-ink-muted">{r.lang.replace("{lang}", lang.toUpperCase())}</p>
          </div>
          <form method="dialog">
            <button type="submit" aria-label={p.common.cancel} className="ld-press grid h-10 w-10 place-items-center rounded-full hover:bg-surface-sunk">
              <X aria-hidden size={20} strokeWidth={1.75} />
            </button>
          </form>
        </div>
        {state === "sent" ? (
          <div className="flex flex-col items-start gap-4">
            <p role="status" className="body m-0">{r.sent}</p>
            <form method="dialog"><button type="submit" className="ld-btn ld-btn--primary" autoFocus>{r.close}</button></form>
          </div>
        ) : (
          <form onSubmit={send} className="flex flex-col gap-3">
            <fieldset className="m-0 min-w-0 border-0 p-0">
              <legend className="ld-field__label mb-2 p-0">{r.template}</legend>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(r.templates) as ReplyTemplateId[]).map((t) => (
                  <label key={t} className="ld-chip ld-chip--check">
                    <input type="radio" name="tpl" className="sr-only" checked={tpl === t} onChange={() => pick(t)} />
                    {r.templates[t]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="ld-field">
              <span className="ld-field__label">{r.subject}</span>
              <input value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })} required maxLength={160} className="ld-field__control" />
            </label>
            <label className="ld-field">
              <span className="ld-field__label">{r.body}</span>
              <textarea value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} required rows={10} maxLength={5000} className="ld-field__control py-3" />
            </label>
            <p className="m-0 text-[13px] text-ink-muted">{r.hint}</p>
            {state === "error" && <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px]">{p.common.error}</p>}
            <button type="submit" className="ld-btn ld-btn--primary self-end" disabled={state === "sending"}>
              {state === "sending" ? r.sending : r.send}
            </button>
          </form>
        )}
      </dialog>
    </>
  );
}
