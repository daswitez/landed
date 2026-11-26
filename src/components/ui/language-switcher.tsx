"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { locales, type Locale } from "@/i18n/config";

export function LanguageSwitcher({ lang, label }: { lang: Locale; label: string }) {
  const pathname = usePathname() ?? `/${lang}`;
  const rest = pathname.replace(/^\/(en|pt|es)(?=\/|$)/, "");

  return (
    <nav aria-label={label} className="flex items-center gap-0.5 rounded-full bg-glass p-1 backdrop-blur-md">
      {locales.map((l) => (
        <Link
          key={l}
          href={`/${l}${rest}`}
          hrefLang={l}
          // Same page in another language: keep the reader where they were.
          scroll={false}
          aria-current={l === lang ? "true" : undefined}
          className={`grid h-8 min-w-9 place-items-center rounded-full px-2 text-[12px] font-semibold uppercase tracking-wide transition-colors ${
            l === lang ? "bg-ink text-white" : "text-ink hover:bg-surface"
          }`}
        >
          {l}
        </Link>
      ))}
    </nav>
  );
}
