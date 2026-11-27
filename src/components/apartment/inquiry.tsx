"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CircleCheck, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { tpl } from "@/lib/tpl";
import { SlotPicker } from "./slot-picker";

type Intent = "visit" | "apply" | "ask";
const EVENT = "landed:inquiry";

/** Any button on the page can open the inquiry dialog with a given intent. */
export function InquiryTrigger({ intent, className, children }: { intent: Intent; className?: string; children: ReactNode }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent(EVENT, { detail: intent }))}>
      {children}
    </button>
  );
}

/**
 * One native modal dialog for "book a visit", "apply" and "ask the agent".
 * Sends to /api/leads; the agent who visited the home answers by email.
 */
export function InquiryDialog({
  lang,
  slug,
  homeTitle,
  agentName,
  labels: t,
  situations,
}: {
  lang: Locale;
  slug: string;
  homeTitle: string;
  agentName: string;
  labels: Dictionary["inquiry"];
  situations: Dictionary["detail"]["situations"];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [intent, setIntent] = useState<Intent>("visit");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limited" | "taken">("idle");
  const [sentTo, setSentTo] = useState("");
  const [sentName, setSentName] = useState("");
  const [prefill, setPrefill] = useState({ name: "", email: "" });
  const [tz, setTz] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slot, setSlot] = useState<string | "none" | null>(null);
  const [bookedAt, setBookedAt] = useState<string | null>(null);
  const first = agentName.split(" ")[0];

  useEffect(() => {
    const open = (e: Event) => {
      setTz(Intl.DateTimeFormat().resolvedOptions().timeZone);
      const next = (e as CustomEvent<Intent>).detail;
      setIntent(next);
      setState("idle");
      setBookedAt(null);
      setSlot(null);
      ref.current?.showModal();
      if (next === "visit") {
        // Free times of the agent who visited this home
        setSlotsLoading(true);
        fetch(`/api/visits/slots?slug=${encodeURIComponent(slug)}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : { slots: [] }))
          .then((d: { slots: string[] }) => {
            setSlots(d.slots ?? []);
            if (!d.slots?.length) setSlot("none");
          })
          .catch(() => setSlot("none"))
          .finally(() => setSlotsLoading(false));
      }
    };
    window.addEventListener(EVENT, open);
    // Links from the agent's email (…?visita=1) open the time picker straight away
    const url = new URL(window.location.href);
    if (url.searchParams.has("visita")) {
      url.searchParams.delete("visita");
      history.replaceState(history.state, "", url);
      queueMicrotask(() => window.dispatchEvent(new CustomEvent(EVENT, { detail: "visit" })));
    }
    // Signed in? Fill in name and email (401 just means signed out).
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d && setPrefill({ name: d.profile?.full_name ?? "", email: d.user?.email ?? "" }))
      .catch(() => {});
    return () => window.removeEventListener(EVENT, open);
  }, [slug]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    const fields = Object.fromEntries(form) as Record<string, string>;
    delete fields["slot-day"];
    delete fields.slot;
    const booking = intent === "visit" && slot && slot !== "none";
    const res = await fetch(booking ? "/api/visits/book" : "/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        booking
          ? { slug, lang, startsAt: slot, name: fields.name, email: fields.email, phone: fields.phone || undefined, notes: fields.message || undefined, timeZone: tz, website: fields.website, consent: form.get("consent") ? true : undefined }
          : { ...fields, intent, slug, lang, timeZone: tz, consent: form.get("consent") ? true : undefined },
      ),
    }).catch(() => null);
    if (res?.ok) {
      setSentTo(String(form.get("email")));
      setSentName(String(form.get("name") ?? "").trim().split(/\s+/)[0]);
      setBookedAt(booking ? (slot as string) : null);
      setState("sent");
    } else if (res?.status === 409) {
      // Someone took that time a moment ago: refresh the list
      setState("taken");
      setSlot(null);
      fetch(`/api/visits/slots?slug=${encodeURIComponent(slug)}`, { cache: "no-store" }).then((r) => r.json()).then((d) => setSlots(d.slots ?? [])).catch(() => {});
    } else setState(res?.status === 429 ? "limited" : "error");
  }

  const titleId = `${id}-title`;
  return (
    <dialog ref={ref} className="ld-dialog" aria-labelledby={titleId} {...({ closedby: "any" } as object)}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 id={titleId} className="m-0 text-[22px] font-semibold leading-7 tracking-[-0.01em]">
            {state === "sent" ? t.sentTitle : tpl(t.titles[intent], { name: first })}
          </h1>
          <p className="m-0 text-[14px] text-ink-muted">{homeTitle}</p>
        </div>
        <form method="dialog">
          <button type="submit" aria-label={t.close} className="ld-press grid h-10 w-10 place-items-center rounded-full hover:bg-surface-sunk">
            <X aria-hidden size={20} strokeWidth={1.75} />
          </button>
        </form>
      </div>

      {state === "sent" ? (
        <div className="ld-rise flex flex-col items-start gap-4">
          <CircleCheck aria-hidden size={40} strokeWidth={1.5} className="text-success" />
          <p className="body-l m-0">
            {bookedAt
              ? tpl(t.booked, {
                  name: sentName,
                  email: sentTo,
                  when: new Intl.DateTimeFormat(lang, { timeZone: tz || "Europe/Lisbon", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }).format(new Date(bookedAt)),
                })
              : tpl(t.sent, { name: first, email: sentTo })}
          </p>
          <form method="dialog">
            <button type="submit" autoFocus className="ld-btn ld-btn--primary">{t.close}</button>
          </form>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <p className="body m-0">{tpl(t.intros[intent], { name: first })}</p>
          {/* Honeypot: hidden from people, bots fill it */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t.name}>
              <input name="name" required minLength={2} maxLength={120} autoComplete="name" defaultValue={prefill.name} key={`n${prefill.name}`} className="ld-field__control" autoFocus />
            </Field>
            <Field label={t.email}>
              <input name="email" type="email" required maxLength={200} autoComplete="email" defaultValue={prefill.email} key={`e${prefill.email}`} className="ld-field__control" />
            </Field>
          </div>

          {intent === "visit" && (
            <SlotPicker slots={slots} loading={slotsLoading} lang={lang} tz={tz} t={t.slots} value={slot} onChange={setSlot} />
          )}
          {intent === "visit" && slot === "none" && (
            <Field label={t.times} hint={tpl(t.timesHint, { tz: tz ? (tz.split("/").pop() ?? tz).replace(/_/g, " ") : "—" })}>
              <input name="preferredTimes" required maxLength={300} className="ld-field__control" />
            </Field>
          )}

          {intent === "apply" && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={t.moveIn}>
                  <input name="moveIn" type="date" required className="ld-field__control" />
                </Field>
                <Field label={t.months}>
                  <input name="months" type="number" min={1} max={36} required inputMode="numeric" className="ld-field__control" />
                </Field>
              </div>
              <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
                <legend className="ld-field__label mb-2 p-0">{t.situation}</legend>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(situations) as (keyof typeof situations)[]).map((s, i) => (
                    <label key={s} className="ld-chip ld-chip--check">
                      <input type="radio" name="situation" value={s} required={i === 0} className="sr-only" />
                      {situations[s]}
                    </label>
                  ))}
                </div>
              </fieldset>
            </>
          )}

          <Field label={intent === "ask" ? t.message : t.messageOptional}>
            <textarea
              name="message"
              rows={intent === "ask" ? 4 : 3}
              maxLength={2000}
              required={intent === "ask"}
              placeholder={intent === "ask" ? t.askPlaceholder : t.messagePlaceholder}
              className="ld-field__control min-h-[96px] py-3"
            />
          </Field>

          <Field label={t.phone}>
            <input name="phone" type="tel" maxLength={40} autoComplete="tel" className="ld-field__control" />
          </Field>

          <label className="flex items-start gap-3 text-[14px] leading-5">
            <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
            <span>
              {t.consent}{" "}
              <Link href={`/${lang}/privacy`} target="_blank" className="underline underline-offset-2">{t.privacy}</Link>.
            </span>
          </label>

          {(state === "error" || state === "limited" || state === "taken") && (
            <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px] text-ink">
              {state === "limited" ? t.rateLimited : state === "taken" ? t.slots.taken : t.error}
            </p>
          )}

          <button type="submit" className="ld-btn ld-btn--highlight self-stretch sm:self-end" disabled={state === "sending"}>
            {state === "sending" ? t.sending : intent === "visit" && slot && slot !== "none" ? t.slots.book : t.send}
          </button>
        </form>
      )}
    </dialog>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="ld-field">
      <span className="ld-field__label">{label}</span>
      {children}
      {hint && <span className="text-[13px] text-ink-muted">{hint}</span>}
    </label>
  );
}
