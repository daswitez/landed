"use client";

import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CircleAlert, Eye, EyeOff, Home, KeyRound } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { useValidityAria } from "@/components/ui/use-validity-aria";

type T = Dictionary["auth"];
type ErrorCode = keyof T["errors"];

/* ---------- Shared pieces ---------- */

function FieldError({ id, text }: { id: string; text: string }) {
  return (
    <p id={id} className="ld-field__error">
      <CircleAlert aria-hidden size={16} strokeWidth={2} />
      {text}
    </p>
  );
}

function FormAlert({ text }: { text: string | null }) {
  // Always rendered so screen readers announce changes
  return (
    <div role="alert" className={text ? "flex gap-3 rounded-md bg-[var(--danger-100)] px-4 py-3 text-[14px] leading-5 text-[var(--danger-600)]" : "sr-only"}>
      {text && <CircleAlert aria-hidden size={18} strokeWidth={2} className="mt-px shrink-0" />}
      {text}
    </div>
  );
}

function EmailField({ t, autoFocus }: { t: T; autoFocus?: boolean }) {
  return (
    <div className="ld-field">
      <label className="ld-field__label" htmlFor="email">
        {t.email}
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="username"
        spellCheck={false}
        required
        maxLength={200}
        autoFocus={autoFocus}
        enterKeyHint="next"
        data-error="email-error"
        className="ld-field__control"
      />
      <FieldError id="email-error" text={t.emailError} />
    </div>
  );
}

/** Password input with a show/hide toggle (pasting always allowed). */
function PasswordField({
  t,
  label,
  autoComplete,
  hint,
  error,
  minLength,
  extra,
}: {
  t: T;
  label: string;
  autoComplete: "new-password" | "current-password";
  hint?: string;
  error?: string;
  minLength?: number;
  extra?: ReactNode;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="ld-field">
      <div className="flex items-baseline justify-between gap-3">
        <label className="ld-field__label" htmlFor="password">
          {label}
        </label>
        {extra}
      </div>
      <div className="relative">
        <input
          id="password"
          name="password"
          type={visible ? "text" : "password"}
          autoComplete={autoComplete}
          required
          minLength={minLength}
          maxLength={200}
          enterKeyHint="done"
          aria-describedby={hint ? "password-hint" : undefined}
          data-error={error ? "password-error" : undefined}
          className="ld-field__control pr-12"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          aria-label={t.showPassword}
          title={visible ? t.hidePassword : t.showPassword}
          className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-surface hover:text-ink"
        >
          {visible ? <EyeOff aria-hidden size={18} strokeWidth={1.75} /> : <Eye aria-hidden size={18} strokeWidth={1.75} />}
        </button>
      </div>
      {hint && (
        <p id="password-hint" className="ld-field__hint m-0">
          {hint}
        </p>
      )}
      {error && <FieldError id="password-error" text={error} />}
    </div>
  );
}

/**
 * Progressive enhancement: the <form> posts to the API route and works without JavaScript
 * (the route redirects back with ?error=…). With JavaScript it submits in place,
 * keeps what the person typed, and shows the error next to the form.
 */
function useAuthSubmit(t: T, action: string, onOk: (data: Record<string, unknown>, form: HTMLFormElement) => void, initialError?: string | null) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(
    initialError ? (t.errors[initialError as ErrorCode] ?? t.errors.generic) : null,
  );

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity(); // marks every failing field and focuses the first
      return;
    }
    setSending(true);
    setError(null);
    try {
      const res = await fetch(action, { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.ok) {
        onOk(data, form);
        return;
      }
      setError(t.errors[(data.error as ErrorCode) ?? "generic"] ?? t.errors.generic);
    } catch {
      setError(t.errors.generic);
    }
    setSending(false);
  }
  return { sending, error, onSubmit };
}

function Submit({ sending, label, sendingLabel }: { sending: boolean; label: string; sendingLabel: string }) {
  return (
    <button type="submit" className="ld-btn ld-btn--primary h-[52px] w-full" disabled={sending} aria-disabled={sending}>
      {sending ? sendingLabel : label}
      {!sending && <ArrowRight aria-hidden strokeWidth={1.75} />}
    </button>
  );
}

/* ---------- Sign up ---------- */

export function SignUpForm({ lang, t, initialError, initialType }: { lang: Locale; t: T; initialError?: string | null; initialType?: "tenant" | "owner" }) {
  const s = t.signUp;
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useValidityAria(formRef);
  const { sending, error, onSubmit } = useAuthSubmit(
    t,
    "/api/auth/sign-up",
    (data, form) => {
      if (data.needsEmailConfirmation === false) {
        router.push(`/${lang}/account`);
        return;
      }
      // Shown on the next page; kept in this tab only, never in the URL
      try {
        sessionStorage.setItem("landed:signup-email", String(new FormData(form).get("email") ?? ""));
      } catch {}
      router.push(`/${lang}/sign-up/check-email`);
    },
    initialError,
  );

  return (
    <form ref={formRef} action="/api/auth/sign-up" method="post" onSubmit={onSubmit} className="flex flex-col gap-6" aria-labelledby="auth-title">
      <input type="hidden" name="lang" value={lang} />
      <FormAlert text={error} />

      <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
        <legend className="ld-field__label mb-3 p-0">{s.typeLegend}</legend>
        {(["tenant", "owner"] as const).map((type) => {
          const Icon = type === "tenant" ? KeyRound : Home;
          return (
            <label key={type} className="ld-choice-card">
              <input type="radio" name="accountType" value={type} defaultChecked={type === (initialType ?? "tenant")} className="sr-only" />
              <span aria-hidden className="ld-choice-card__dot" />
              <span className="flex flex-1 flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-ink">{s.types[type].title}</span>
                <span className="text-[13px] leading-[19px] text-ink-muted">{s.types[type].body}</span>
              </span>
              <Icon aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 text-brand" />
            </label>
          );
        })}
      </fieldset>

      <div className="ld-field">
        <label className="ld-field__label" htmlFor="fullName">
          {s.name}
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          maxLength={120}
          enterKeyHint="next"
          data-error="name-error"
          className="ld-field__control"
        />
        <FieldError id="name-error" text={s.nameError} />
      </div>

      <EmailField t={t} />
      <PasswordField t={t} label={t.password} autoComplete="new-password" minLength={10} hint={s.passwordHint} error={s.passwordError} />

      <div className="ld-check-field flex flex-col gap-2">
        <label className="ld-check" htmlFor="consent">
          <input id="consent" name="consent" type="checkbox" required data-error="consent-error" />
          <span>
            {s.consentA}
            <Link href={`/${lang}/terms`} className="font-semibold text-ink underline underline-offset-2">
              {s.terms}
            </Link>
            {s.consentB}
            <Link href={`/${lang}/privacy`} className="font-semibold text-ink underline underline-offset-2">
              {s.privacy}
            </Link>
            {s.consentC}
          </span>
        </label>
        <FieldError id="consent-error" text={s.consentError} />
      </div>

      <Submit sending={sending} label={s.submit} sendingLabel={s.sending} />

      <p className="m-0 text-center text-[14px] text-ink-muted">
        {s.haveAccount}{" "}
        <Link href={`/${lang}/sign-in`} className="font-semibold text-brand underline underline-offset-4">
          {s.signInLink}
        </Link>
      </p>
    </form>
  );
}

/* ---------- Sign in ---------- */

export function SignInForm({ lang, t, initialError, next }: { lang: Locale; t: T; initialError?: string | null; next?: string | null }) {
  const s = t.signIn;
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useValidityAria(formRef);
  const { sending, error, onSubmit } = useAuthSubmit(
    t,
    "/api/auth/sign-in",
    (data) => {
      window.dispatchEvent(new Event("landed:session"));
      router.push(typeof data.next === "string" ? data.next : `/${lang}`);
      router.refresh();
    },
    initialError,
  );

  return (
    <form ref={formRef} action="/api/auth/sign-in" method="post" onSubmit={onSubmit} className="flex flex-col gap-6" aria-labelledby="auth-title">
      <input type="hidden" name="lang" value={lang} />
      {next && <input type="hidden" name="next" value={next} />}
      <FormAlert text={error} />
      <EmailField t={t} autoFocus />
      <PasswordField
        t={t}
        label={t.password}
        autoComplete="current-password"
        extra={
          <Link href={`/${lang}/forgot-password`} className="text-[13px] font-semibold text-brand underline underline-offset-4">
            {s.forgot}
          </Link>
        }
      />
      <Submit sending={sending} label={s.submit} sendingLabel={s.sending} />
      <p className="m-0 text-center text-[14px] text-ink-muted">
        {s.noAccount}{" "}
        <Link href={`/${lang}/sign-up`} className="font-semibold text-brand underline underline-offset-4">
          {s.signUpLink}
        </Link>
      </p>
    </form>
  );
}

/* ---------- Forgot password ---------- */

export function ForgotForm({ lang, t, initialError, sent: initiallySent }: { lang: Locale; t: T; initialError?: string | null; sent?: boolean }) {
  const s = t.forgot;
  const formRef = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState(Boolean(initiallySent));
  useValidityAria(formRef);
  const { sending, error, onSubmit } = useAuthSubmit(t, "/api/auth/forgot", () => setSent(true), initialError);

  if (sent) {
    return (
      <div role="status" className="flex flex-col gap-4 rounded-xl bg-azulejo-100 p-6 text-azulejo-900">
        <p className="m-0 text-[18px] font-semibold">{s.sentTitle}</p>
        <p className="body-m m-0">{s.sentBody}</p>
        <Link href={`/${lang}/sign-in`} className="ld-btn ld-btn--primary self-start">
          {s.back}
        </Link>
      </div>
    );
  }
  return (
    <form ref={formRef} action="/api/auth/forgot" method="post" onSubmit={onSubmit} className="flex flex-col gap-6" aria-labelledby="auth-title">
      <input type="hidden" name="lang" value={lang} />
      <FormAlert text={error} />
      <EmailField t={t} autoFocus />
      <Submit sending={sending} label={s.submit} sendingLabel={s.sending} />
      <Link href={`/${lang}/sign-in`} className="self-center text-[14px] font-semibold text-brand underline underline-offset-4">
        {s.back}
      </Link>
    </form>
  );
}

/* ---------- Reset password (after the email link) ---------- */

export function ResetForm({ lang, t, initialError }: { lang: Locale; t: T; initialError?: string | null }) {
  const s = t.reset;
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useValidityAria(formRef);
  const { sending, error, onSubmit } = useAuthSubmit(
    t,
    "/api/auth/reset",
    () => router.push(`/${lang}/account?password=1`),
    initialError,
  );
  return (
    <form ref={formRef} action="/api/auth/reset" method="post" onSubmit={onSubmit} className="flex flex-col gap-6" aria-labelledby="auth-title">
      <input type="hidden" name="lang" value={lang} />
      <FormAlert text={error} />
      <PasswordField t={t} label={s.password} autoComplete="new-password" minLength={10} error={t.signUp.passwordError} />
      <Submit sending={sending} label={s.submit} sendingLabel={s.sending} />
    </form>
  );
}
