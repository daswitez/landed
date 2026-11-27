"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { useValidityAria } from "@/components/ui/use-validity-aria";

type T = Dictionary["owners"];

function Err({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="ld-field__error">
      <CircleAlert aria-hidden size={16} strokeWidth={2} />
      {text}
    </p>
  );
}

const req = <span aria-hidden="true"> *</span>;

/**
 * Owner → agent request. Works without JavaScript (plain POST to the API route,
 * which redirects); with JavaScript it submits in place and keeps the user's input on error.
 */
export function OwnerRequestForm({ lang, t, cities }: { lang: Locale; t: T; cities: { id: string; name: string }[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useValidityAria(formRef);
  const f = t.fields;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      // Marks every failing field (:user-invalid) and focuses the first one.
      form.reportValidity();
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/owner-requests", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new FormData(form),
      });
      if (res.ok) {
        router.push(`/${lang}/owners/sent`);
        return;
      }
      setError(res.status === 429 ? t.errors.rateLimited : t.errors.generic);
    } catch {
      setError(t.errors.generic);
    }
    setSending(false);
  }

  return (
    <form
      ref={formRef}
      action="/api/owner-requests"
      method="post"
      onSubmit={onSubmit}
      aria-labelledby="owner-form-title"
      className="flex flex-col gap-10"
    >
      <input type="hidden" name="lang" value={lang} />
      {/* Honeypot: hidden from people and assistive tech, bots tend to fill it */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="o-website">Website</label>
        <input id="o-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      <fieldset className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0">
        <legend className="heading-m mb-5 p-0">{t.sections.you}</legend>
        <div className="ld-field">
          <label className="ld-field__label" htmlFor="o-name">
            {f.name}
            {req}
          </label>
          <input id="o-name" name="name" className="ld-field__control" required minLength={2} maxLength={120} autoComplete="name" data-error="o-name-err" />
          <Err id="o-name-err" text={t.errors.name} />
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="o-email">
              {f.email}
              {req}
            </label>
            <input
              id="o-email"
              name="email"
              type="email"
              className="ld-field__control"
              required
              maxLength={200}
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              data-error="o-email-err"
            />
            <Err id="o-email-err" text={t.errors.email} />
          </div>
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="o-phone">
              {f.phone}
            </label>
            <span id="o-phone-hint" className="ld-field__hint -mt-1">
              {f.phoneHint}
            </span>
            <input id="o-phone" name="phone" type="tel" className="ld-field__control" maxLength={40} autoComplete="tel" aria-describedby="o-phone-hint" />
          </div>
        </div>
      </fieldset>

      <fieldset className="m-0 flex min-w-0 flex-col gap-6 border-0 p-0">
        <legend className="heading-m mb-5 p-0">{t.sections.home}</legend>

        <fieldset className="ld-choices m-0 border-0 p-0">
          <legend className="ld-field__label mb-2">
            {f.city}
            {req}
          </legend>
          <div className="flex flex-wrap gap-2">
            {cities.map((c, i) => (
              <label key={c.id} className="ld-chip ld-chip--check min-h-11 px-5">
                <input type="radio" name="city" value={c.id} required className="sr-only" data-error={i === 0 ? "o-city-err" : undefined} />
                <span className="place-name text-[18px]">{c.name}</span>
              </label>
            ))}
          </div>
          <Err id="o-city-err" text={t.errors.city} />
        </fieldset>

        <div className="ld-field">
          <label className="ld-field__label" htmlFor="o-address">
            {f.address}
            {req}
          </label>
          <span id="o-address-hint" className="ld-field__hint -mt-1">
            {f.addressHint}
          </span>
          <textarea
            id="o-address"
            name="address"
            rows={2}
            className="ld-field__control resize-y"
            required
            minLength={3}
            maxLength={300}
            autoComplete="street-address"
            aria-describedby="o-address-hint"
            data-error="o-address-err"
          />
          <Err id="o-address-err" text={t.errors.address} />
        </div>

        <fieldset className="ld-choices m-0 border-0 p-0">
          <legend className="ld-field__label mb-2">
            {f.type}
            {req}
          </legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(f.typeOptions) as (keyof typeof f.typeOptions)[]).map((k, i) => (
              <label key={k} className="ld-chip ld-chip--check min-h-11 px-5">
                <input type="radio" name="type" value={k} required className="sr-only" data-error={i === 0 ? "o-type-err" : undefined} />
                {f.typeOptions[k]}
              </label>
            ))}
          </div>
          <Err id="o-type-err" text={t.errors.type} />
        </fieldset>

        <fieldset className="ld-choices m-0 border-0 p-0">
          <legend className="ld-field__label mb-2">{f.furnished}</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(f.furnishedOptions) as (keyof typeof f.furnishedOptions)[]).map((k) => (
              <label key={k} className="ld-chip ld-chip--check min-h-11 px-5">
                <input type="radio" name="furnished" value={k} defaultChecked={k === "yes"} className="sr-only" />
                {f.furnishedOptions[k]}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="o-available">
              {f.available}
            </label>
            <input id="o-available" name="availableFrom" type="date" className="ld-field__control" />
          </div>
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="o-rent">
              {f.rent}
            </label>
            <span id="o-rent-hint" className="ld-field__hint -mt-1">
              {f.rentHint}
            </span>
            <input
              id="o-rent"
              name="expectedRent"
              type="text"
              inputMode="numeric"
              pattern="\d{2,6}"
              className="ld-field__control"
              aria-describedby="o-rent-hint"
              data-error="o-rent-err"
            />
            <Err id="o-rent-err" text={t.errors.rent} />
          </div>
        </div>

        <div className="ld-field">
          <label className="ld-field__label" htmlFor="o-message">
            {f.message}
          </label>
          <textarea id="o-message" name="message" rows={4} maxLength={2000} className="ld-field__control resize-y" placeholder={f.messagePlaceholder} />
        </div>
      </fieldset>

      <div className="ld-field">
        <div className="flex items-start gap-3">
          <input
            id="o-consent"
            name="consent"
            type="checkbox"
            value="yes"
            required
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-[var(--ink)]"
            data-error="o-consent-err"
          />
          <label htmlFor="o-consent" className="body-s cursor-pointer text-ink">
            {f.consent}
            {req}
          </label>
        </div>
        <Err id="o-consent-err" text={t.errors.consent} />
      </div>

      {error && (
        <p role="alert" className="m-0 flex items-start gap-2 rounded-md bg-[var(--danger-100)] px-4 py-3 text-[14px] text-[var(--danger-600)]">
          <CircleAlert aria-hidden size={18} strokeWidth={2} className="mt-0.5 shrink-0" />
          {error}
        </p>
      )}

      <div>
        <button type="submit" className="ld-btn ld-btn--highlight min-w-[240px]" disabled={sending}>
          {sending ? t.sending : t.submit}
          {!sending && <ArrowRight aria-hidden strokeWidth={1.75} />}
        </button>
      </div>
    </form>
  );
}
