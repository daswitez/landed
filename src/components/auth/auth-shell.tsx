import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

/**
 * Focused layout for account pages: the form on the left (no site navigation to
 * distract), a photo of Lisboa with what the account gives you on the right.
 */
export function AuthShell({
  lang,
  dict,
  image = "/placeholder/hood-1.webp",
  children,
}: {
  lang: Locale;
  dict: Dictionary;
  image?: string;
  children: ReactNode;
}) {
  const t = dict.auth;
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-bg lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex min-w-0 flex-col px-4 py-5 sm:px-10 sm:py-8 lg:px-14">
        <header className="flex items-center justify-between gap-4">
          <Link href={`/${lang}`} className="ld-nav__brand text-[22px] text-ink">
            Landed
          </Link>
          <LanguageSwitcher lang={lang} label={dict.nav.language} />
        </header>
        <main id="main" className="flex flex-1 items-center justify-center py-8 lg:py-12">
          <div className="w-full max-w-[460px]">{children}</div>
        </main>
        <Link href={`/${lang}`} className="flex items-center gap-2 self-start text-[14px] font-medium text-ink-muted no-underline hover:text-ink">
          <ArrowLeft aria-hidden size={16} strokeWidth={1.75} />
          {t.back}
        </Link>
      </div>

      <aside className="sticky top-4 m-4 hidden h-[calc(100dvh-2rem)] self-start overflow-hidden rounded-xl bg-surface-sunk lg:block" aria-label={t.panel.title}>
        <Image src={image} alt="" fill loading="eager" sizes="50vw" className="object-cover" />
        <div aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(27,29,31,0)_40%,rgba(27,29,31,0.55)_100%)]" />
        <div className="absolute inset-x-8 bottom-8 flex flex-col gap-5 rounded-xl bg-glass p-8 backdrop-blur-xl">
          <h2 className="m-0 text-[28px] font-light leading-[1.15] tracking-[-0.015em] text-ink">{t.panel.title}</h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {t.panel.points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[15px] leading-6 text-ink">
                <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-white">
                  <Check aria-hidden size={13} strokeWidth={2.5} />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <p className="m-0 flex items-center gap-2 border-t border-[rgba(27,29,31,0.1)] pt-4 text-[13px] text-ink-muted">
            <ShieldCheck aria-hidden size={16} strokeWidth={1.75} className="text-brand" />
            {t.panel.quote}
          </p>
        </div>
      </aside>
    </div>
  );
}
