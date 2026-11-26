import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { CurrencySelect } from "@/components/ui/currency";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

export type NavKey = "home" | "homes" | "map" | "neighborhoods" | "how" | "owners";

/**
 * Site header. `overlay` sits on top of the hero photo (landing);
 * the default variant is a normal header for inner pages.
 */
export function SiteHeader({
  lang,
  dict,
  current,
  overlay = false,
}: {
  lang: Locale;
  dict: Dictionary;
  current: NavKey;
  overlay?: boolean;
}) {
  const { nav } = dict;
  const home = `/${lang}`;
  const links: { key: NavKey; href: string; label: string }[] = [
    { key: "home", href: home, label: nav.home },
    { key: "homes", href: `/${lang}/apartments`, label: nav.homes },
    { key: "map", href: `${home}#map`, label: nav.map },
    { key: "neighborhoods", href: `/${lang}/neighborhoods`, label: nav.neighborhoods },
    { key: "owners", href: `/${lang}/owners`, label: nav.owners },
  ];

  return (
    <header
      className={
        overlay
          ? "absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-4 px-8 pt-7"
          : "container-ld flex items-center justify-between gap-4 py-6"
      }
    >
      <Link href={home} className="ld-nav__brand text-[22px] text-ink">
        Landed
      </Link>
      <nav aria-label="Main" className={`ld-nav__links ${overlay ? "" : "bg-surface-sunk"}`}>
        {links.map((l) => (
          <Link
            key={l.key}
            href={l.href}
            aria-current={l.key === current ? "page" : undefined}
            className="ld-nav__link"
          >
            {l.label}
          </Link>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <CurrencySelect label={nav.currency} tone={overlay ? "glass" : "light"} />
        <LanguageSwitcher lang={lang} label={nav.language} />
        <Link href={`/${lang}/sign-in`} className="ld-btn ld-btn--sm ld-btn--primary">
          {nav.signIn}
        </Link>
      </div>
    </header>
  );
}
