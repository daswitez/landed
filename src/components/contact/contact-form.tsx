"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { tpl } from "@/lib/tpl";

/** General contact form: lands in the agents' queue as a "contact" lead. */
export function ContactForm({ lang, t, c }: { lang: Locale; t: Dictionary["inquiry"]; c: Dictionary["contact"] }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error" | "limited">("idle");
  const [email, setEmail] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("sending");
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...Object.fromEntries(form),
        intent: "contact",
        lang,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        consent: form.get("consent") ? true : undefined,
      }),
    }).catch(() => null);
    if (res?.ok) {
      setEmail(String(form.get("email")));
      setState("sent");
    } else setState(res?.status === 429 ? "limited" : "error");
  }

  if (state === "sent") {
    return (
      <div className="ld-rise flex flex-col items-start gap-4 rounded-xl bg-surface p-8 shadow-card" role="status">
        <CircleCheck aria-hidden size={40} strokeWidth={1.5} className="text-success" />
        <h2 className="heading-m m-0">{t.sentTitle}</h2>
        <p className="body-l m-0">{tpl(t.sent, { name: "Landed", email })}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4 rounded-xl bg-surface p-6 shadow-card sm:p-8">
      <h2 className="heading-m m-0">{c.formTitle}</h2>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="ld-field">
          <span className="ld-field__label">{t.name}</span>
          <input name="name" required minLength={2} maxLength={120} autoComplete="name" className="ld-field__control" />
        </label>
        <label className="ld-field">
          <span className="ld-field__label">{t.email}</span>
          <input name="email" type="email" required maxLength={200} autoComplete="email" className="ld-field__control" />
        </label>
      </div>
      <label className="ld-field">
        <span className="ld-field__label">{t.message}</span>
        <textarea name="message" required rows={5} maxLength={2000} placeholder={c.messagePlaceholder} className="ld-field__control min-h-[140px] py-3" />
      </label>
      <label className="ld-field">
        <span className="ld-field__label">{t.phone}</span>
        <input name="phone" type="tel" maxLength={40} autoComplete="tel" className="ld-field__control" />
      </label>
      <label className="flex items-start gap-3 text-[14px] leading-5">
        <input type="checkbox" name="consent" required className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--brand)]" />
        <span>
          {t.consent}{" "}
          <Link href={`/${lang}/privacy`} className="underline underline-offset-2">{t.privacy}</Link>.
        </span>
      </label>
      {(state === "error" || state === "limited") && (
        <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {state === "limited" ? t.rateLimited : t.error}
        </p>
      )}
      <button type="submit" className="ld-btn ld-btn--primary self-start" disabled={state === "sending"}>
        {state === "sending" ? t.sending : t.send}
      </button>
    </form>
  );
}
