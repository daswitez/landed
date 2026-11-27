import Link from "next/link";
import { Menu } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { CurrencySelect } from "@/components/ui/currency";
import { LanguageSwitcher } from "@/components/ui/language-switcher";
import { AccountButton } from "@/components/ui/account-button";

export type NavKey = "home" | "homes" | "map" | "neighborhoods" | "how" | "owners" | "account";

/**
 * Site header. `overlay` sits on top of the hero photo (landing);
 * the default variant is a normal header for inner pages.
 *
 * One <nav> at every size: below 1024px the links (plus currency and language)
 * live in a native popover opened by the "Menu" button; from 1024px the same
 * list is shown inline and the button is hidden (see .ld-sitemenu in globals.css).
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
  const menuId = overlay ? "site-menu-hero" : "site-menu";
  const links: { key: NavKey; href: string; label: string }[] = [
    { key: "home", href: home, label: nav.home },
    { key: "homes", href: `/${lang}/apartments`, label: nav.homes },
    { key: "neighborhoods", href: `/${lang}/apartments#barrios`, label: nav.neighborhoods },
    { key: "owners", href: `/${lang}/owners`, label: nav.owners },
  ];

  return (
    <header
      className={
        overlay
          ? "relative z-20 flex items-center justify-between gap-3 px-4 pt-4 lg:absolute lg:inset-x-0 lg:top-0 lg:px-8 lg:pt-7"
          : "container-ld flex items-center justify-between gap-3 py-4 lg:py-6"
      }
    >
      <Link href={home} className="ld-nav__brand text-[22px] text-ink">
        Landed
      </Link>

      <nav aria-label="Main" className="ld-sitenav max-lg:order-last">
        <button
          type="button"
          popoverTarget={menuId}
          aria-controls={menuId}
          className={`ld-press ld-menu-btn ${overlay ? "bg-glass backdrop-blur-md" : "bg-surface-sunk"}`}
        >
          <Menu aria-hidden size={18} strokeWidth={1.75} />
          {nav.menu}
        </button>
        <div id={menuId} popover="auto" className="ld-sitemenu">
          <div className={`ld-nav__links ${overlay ? "" : "bg-surface-sunk"}`}>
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
          </div>
          {/* On small screens the preferences move into the menu */}
          <div className="ld-sitemenu__prefs">
            <CurrencySelect label={nav.currency} tone="light" />
            <LanguageSwitcher lang={lang} label={nav.language} />
          </div>
        </div>
      </nav>

      <div className="flex items-center gap-2 max-lg:ml-auto">
        <span className="hidden items-center gap-2 lg:flex">
          <CurrencySelect label={nav.currency} tone={overlay ? "glass" : "light"} />
          <LanguageSwitcher lang={lang} label={nav.language} />
        </span>
        <AccountButton lang={lang} signIn={nav.signIn} accountLabel={dict.auth.nav.account} />
      </div>
    </header>
  );
}
