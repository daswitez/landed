"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Locale } from "@/i18n/config";

type Session = { name: string; role: string } | null;

/**
 * Header button: "Sign in" for visitors, the person's initials and first name once signed in.
 * The session cookie is httpOnly, so it asks /api/auth/session instead of reading it.
 */
export function AccountButton({ lang, signIn, accountLabel }: { lang: Locale; signIn: string; accountLabel: string }) {
  const [session, setSession] = useState<Session | undefined>(undefined);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/auth/session", { signal: ctrl.signal, cache: "no-store" })
      .then((r) => r.json() as Promise<{ user: Session }>)
      .then((d) => setSession(d.user))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);

  if (!session) {
    return (
      <Link href={`/${lang}/sign-in`} className="ld-btn ld-btn--sm ld-btn--primary">
        {signIn}
      </Link>
    );
  }
  const parts = session.name.split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <Link
      href={`/${lang}/account`}
      aria-label={`${accountLabel}: ${session.name}`}
      className="ld-press flex h-10 items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-4 text-[14px] font-semibold text-ink no-underline shadow-card hover:bg-surface-sunk"
    >
      <span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-brand text-[12px] font-bold text-white">
        {initials}
      </span>
      <span aria-hidden>{parts[0]}</span>
    </Link>
  );
}
