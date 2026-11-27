"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { ArrowUp, Check, Sparkles, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

const STORE = "ld-chat-v1";
const EVENT = "landed:assistant";
type HomeCard = { slug: string; title: Record<string, string>; neighborhood: string; total: number; bedrooms: number; image: string; minutes: number | null };
type Msg = { role: "user" | "assistant"; content: string; homes?: HomeCard[] };
type Ctx = { slug: string; title: string } | null;

/** Opens the assistant from anywhere. On a listing, pass `context` so it knows which home you mean. */
export function AssistantTrigger({ className, children, label, context }: { className?: string; children: ReactNode; label?: string; context?: Ctx }) {
  return (
    <button type="button" className={className} aria-label={label} onClick={() => window.dispatchEvent(new CustomEvent(EVENT, { detail: context ?? null }))}>
      {children}
    </button>
  );
}

/**
 * The AI assistant (DeepSeek through /api/assistant). It only collects what an agent needs,
 * then hands over; it never books or promises anything. Lives once in the layout.
 */
export function AssistantChat({
  lang,
  labels: t,
  docs,
}: {
  lang: Locale;
  labels: Dictionary["chat"];
  docs: Dictionary["detail"]["docs"];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const id = useId();
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", content: t.greeting }]);
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"ok" | "unavailable" | "error" | "limited">("ok");
  const [handoff, setHandoff] = useState<{ documents: string[]; visit: boolean; agent: string | null; bookedAt?: string | null; tz?: string | null } | null>(null);
  const [ctx, setCtx] = useState<Ctx>(null);

  useEffect(() => {
    const open = (e: Event) => {
      const next = (e as CustomEvent<Ctx>).detail ?? null;
      setCtx(next);
      // Fresh conversation (only the greeting so far): greet about the home being viewed
      setMsgs((m) => (m.length === 1 ? [{ role: "assistant", content: next ? (next.title ? tpl(t.greetingHome, { title: next.title }) : t.greetingThisHome) : t.greeting }] : m));
      ref.current?.showModal();
    };
    window.addEventListener(EVENT, open);
    return () => window.removeEventListener(EVENT, open);
  }, [t.greeting, t.greetingHome, t.greetingThisHome]);

  // Keep the conversation across reloads and page changes in this tab (sessionStorage: per tab, gone when it closes)
  const restored = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null") as { msgs: Msg[]; handoff: typeof handoff } | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore after hydration
      if (saved && saved.msgs?.length > 1) setMsgs(saved.msgs.slice(-40));
      if (saved?.handoff) setHandoff(saved.handoff);
    } catch {}
    restored.current = true;
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    try {
      if (msgs.length > 1) sessionStorage.setItem(STORE, JSON.stringify({ msgs: msgs.slice(-40), handoff }));
      else sessionStorage.removeItem(STORE);
    } catch {}
  }, [msgs, handoff]);

  function restart() {
    setMsgs([{ role: "assistant", content: ctx ? (ctx.title ? tpl(t.greetingHome, { title: ctx.title }) : t.greetingThisHome) : t.greeting }]);
    setHandoff(null);
    setState("ok");
  }

  useEffect(() => {
    listRef.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [msgs, busy]);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const input = e.currentTarget.elements.namedItem("msg") as HTMLTextAreaElement;
    const text = input.value.trim();
    if (!text || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: text }];
    setMsgs(next);
    input.value = "";
    setBusy(true);
    setState("ok");
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lang,
        messages: next.slice(-30).map(({ role, content }) => ({ role, content })),
        ...(ctx ? { context: { slug: ctx.slug } } : {}),
        shown: [...new Set(next.flatMap((m) => m.homes?.map((h) => h.slug) ?? []))].slice(-12),
      }),
    }).catch(() => null);
    setBusy(false);
    if (!res?.ok) {
      setState(res?.status === 503 ? "unavailable" : res?.status === 429 ? "limited" : "error");
      return;
    }
    const d = (await res.json()) as { reply: string; handoff: { documents: string[]; visit: boolean; agent: string | null; bookedAt?: string | null; tz?: string | null } | null; homes?: HomeCard[] };
    if (d.reply || d.homes?.length) setMsgs((m) => [...m, { role: "assistant", content: d.reply, homes: d.homes }]);
    if (d.handoff) setHandoff(d.handoff);
  }

  const titleId = `${id}-title`;
  return (
    <dialog ref={ref} className="ld-chat" aria-labelledby={titleId} {...({ closedby: "any" } as object)}>
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
        <h1 id={titleId} className="m-0 flex items-center gap-2 text-[17px] font-semibold">
          <span className="grid h-8 w-8 place-items-center rounded-full bg-azulejo-100 text-brand">
            <Sparkles aria-hidden size={16} strokeWidth={1.75} />
          </span>
          {t.title}
          <span className="rounded-full bg-surface-sunk px-2 py-0.5 text-[11px] font-bold tracking-[0.08em] text-ink-muted">{t.aiTag}</span>
        </h1>
        <div className="flex items-center gap-1">
        {msgs.length > 1 && (
          <button type="button" onClick={restart} className="ld-btn ld-btn--sm ld-btn--ghost whitespace-nowrap">
            {t.restart}
          </button>
        )}
        <form method="dialog">
          <button type="submit" aria-label={t.close} className="ld-press grid h-10 w-10 place-items-center rounded-full hover:bg-surface-sunk">
            <X aria-hidden size={20} strokeWidth={1.75} />
          </button>
        </form>
        </div>
      </header>

      <ol ref={listRef} className="m-0 flex flex-1 list-none flex-col gap-3 overflow-y-auto p-5" aria-live="polite">
        {msgs.map((m, i) => (
          <li key={i} className={`flex max-w-[90%] flex-col gap-2 ${m.role === "assistant" ? "self-start" : "self-end"}`}>
            {m.content && (
              <span
                className={`whitespace-pre-wrap rounded-lg px-4 py-3 text-[15px] leading-[22px] ${
                  m.role === "assistant" ? "rounded-bl-sm bg-surface-sunk" : "rounded-br-sm bg-ink text-white"
                }`}
              >
                {m.content}
              </span>
            )}
            {m.homes && m.homes.length > 0 && (
              <ul className="ld-rise m-0 flex list-none flex-col gap-2 p-0" aria-label={t.homesTitle}>
                {m.homes.map((h) => (
                  <li key={h.slug}>
                    <Link
                      href={`/${lang}/apartments/${h.slug}`}
                      onClick={() => ref.current?.close()}
                      className="ld-press flex items-center gap-3 rounded-lg border border-line bg-surface p-2 pr-3 text-ink no-underline hover:border-[var(--pedra-400)]"
                    >
                      <span className="relative h-14 w-[72px] shrink-0 overflow-hidden rounded-md bg-surface-sunk">
                        {/* eslint-disable-next-line @next/next/no-img-element -- tiny chat thumbnail */}
                        <img src={h.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                      </span>
                      <span className="flex min-w-0 flex-col">
                        <strong className="truncate text-[14px] font-semibold">{h.title[lang] ?? h.title.en}</strong>
                        <span className="place-name text-[14px] text-telha">{h.neighborhood}</span>
                        <span className="text-[13px] tabular-nums">
                          <strong>{formatEUR(h.total, lang)}</strong>
                          {h.minutes !== null && <span className="text-ink-muted"> · {tpl(t.minutesTo, { n: h.minutes })}</span>}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
        {busy && (
          <li className="self-start rounded-lg rounded-bl-sm bg-surface-sunk px-4 py-3 text-[14px] text-ink-muted" role="status">
            {t.thinking}
          </li>
        )}
        {handoff && (
          <li className="ld-rise flex flex-col gap-2 rounded-lg border border-[var(--azulejo-100)] bg-azulejo-100/60 p-4 text-[14px]">
            <strong className="font-semibold text-brand">{handoff.bookedAt ? tpl(t.handoffBooked, { agent: handoff.agent ?? "Landed", when: (() => { const o: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }; try { return new Intl.DateTimeFormat(lang, { ...o, timeZone: handoff.tz ?? undefined }).format(new Date(handoff.bookedAt)); } catch { return new Intl.DateTimeFormat(lang, o).format(new Date(handoff.bookedAt)); } })() }) : handoff.visit ? tpl(t.handoffVisit, { agent: handoff.agent ?? "Landed" }) : t.handoff}</strong>
            {handoff.documents.length > 0 && (
              <>
                <span>{t.docs}</span>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {handoff.documents.map((d) => (
                    <li key={d} className="flex items-center gap-2">
                      <Check aria-hidden size={14} strokeWidth={2} className="text-success" />
                      {docs[d as keyof typeof docs] ?? d}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </li>
        )}
        {state !== "ok" && (
          <li role="alert" className="flex flex-col items-start gap-3 rounded-lg bg-telha-100 p-4 text-[14px]">
            {state === "unavailable" ? t.unavailable : state === "limited" ? t.limited : t.error}
            {(state === "unavailable" || state === "limited") && (
              <Link href={`/${lang}/contact`} className="ld-btn ld-btn--sm ld-btn--primary" onClick={() => ref.current?.close()}>
                {t.contactCta}
              </Link>
            )}
          </li>
        )}
      </ol>

      <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
        <label className="sr-only" htmlFor={`${id}-msg`}>
          {t.placeholder}
        </label>
        <textarea
          id={`${id}-msg`}
          name="msg"
          rows={1}
          maxLength={1000}
          autoFocus
          placeholder={t.placeholder}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          className="ld-field__control max-h-32 min-h-12 flex-1 resize-none py-3 [field-sizing:content]"
        />
        <button type="submit" aria-label={t.send} disabled={busy} className="ld-press grid h-12 w-12 shrink-0 place-items-center rounded-full bg-ink text-white disabled:opacity-50">
          <ArrowUp aria-hidden size={20} strokeWidth={2} />
        </button>
      </form>
      <p className="m-0 px-5 pb-3 text-[12px] text-ink-muted">{t.note}</p>
    </dialog>
  );
}
