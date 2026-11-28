import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { BarChart3, Building2, CalendarDays, Ellipsis, HousePlus, Inbox, KeyRound, Mail, UserRoundCog, UserSearch } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { SiteHeader } from "@/components/landing/site-header";
import { isViewOnly } from "@/lib/server/staff";

export type PanelSection = "leads" | "agenda" | "tenants" | "requests" | "properties" | "rentals" | "metrics" | "emails" | "team";

const NAV: { key: PanelSection; href: string; icon: typeof Inbox }[] = [
  { key: "leads", href: "", icon: Inbox },
  { key: "agenda", href: "/agenda", icon: CalendarDays },
  { key: "tenants", href: "/tenants", icon: UserSearch },
  { key: "requests", href: "/requests", icon: HousePlus },
  { key: "properties", href: "/properties", icon: Building2 },
  { key: "rentals", href: "/rentals", icon: KeyRound },
  { key: "metrics", href: "/metrics", icon: BarChart3 },
  { key: "emails", href: "/emails", icon: Mail },
  { key: "team", href: "/team", icon: UserRoundCog },
];

/**
 * Frame for every panel page. The session (cookies) is request data, so the content
 * streams in behind Suspense while the frame shows instantly.
 */
export function PanelShell({
  lang,
  dict,
  section,
  children,
}: {
  lang: Locale;
  dict: Dictionary;
  section: PanelSection;
  children: ReactNode;
}) {
  const p = panelCopy[lang];
  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="account" />
      <div className="container-ld grid grid-cols-1 gap-6 pb-28 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:pb-20">
        <nav aria-label={p.title} className="hidden lg:sticky lg:top-6 lg:block lg:self-start">
          <p className="overline m-0 mb-3 uppercase text-telha">{p.title}</p>
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {NAV.map(({ key, href, icon: Icon }) => (
              <li key={key} className="shrink-0">
                <Link
                  href={`/${lang}/panel${href}`}
                  aria-current={key === section ? "page" : undefined}
                  className="ld-press flex min-h-11 items-center gap-3 rounded-full px-4 text-[15px] font-medium text-ink-muted no-underline hover:bg-surface-sunk hover:text-ink aria-[current=page]:bg-ink aria-[current=page]:text-white"
                >
                  <Icon aria-hidden size={18} strokeWidth={1.75} />
                  {p.nav[key]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <MobileTabs lang={lang} section={section} p={p} />
        <main id="main" className="min-w-0">
          <p id="panel-status" role="status" className="m-0 mb-4 rounded-md bg-telha-100 px-4 py-3 text-[14px] empty:hidden" />
          <Suspense fallback={<div aria-busy="true" className="h-[480px] animate-pulse rounded-xl bg-surface-sunk" />}>
            <ViewOnlyNote text={p.viewOnly} />
            {children}
          </Suspense>
        </main>
      </div>
    </>
  );
}

/** Daily sections in the phone tab bar; the rest live behind "More". */
const PRIMARY: PanelSection[] = ["leads", "agenda", "properties", "rentals"];

/**
 * Phone navigation: a fixed bar at the bottom, so every section is one tap away from any
 * scroll position. "More" opens the other sections in a native popover (no script: it
 * closes on Esc or a tap outside). Hidden from 1024px, where the side menu takes over.
 */
function MobileTabs({ lang, section, p }: { lang: Locale; section: PanelSection; p: (typeof panelCopy)[Locale] }) {
  const more = NAV.filter((n) => !PRIMARY.includes(n.key));
  const inMore = more.some((n) => n.key === section);
  const tab =
    "ld-press flex min-h-14 w-full flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-medium leading-tight text-ink-muted no-underline";
  const pill = "flex h-7 w-12 items-center justify-center rounded-full";
  return (
    <nav aria-label={p.title} className="ld-panel-tabs">
      <ul className="m-0 grid list-none grid-cols-5 gap-1 p-0 py-1">
        {NAV.filter((n) => PRIMARY.includes(n.key)).map(({ key, href, icon: Icon }) => (
          <li key={key}>
            <Link href={`/${lang}/panel${href}`} aria-current={key === section ? "page" : undefined} className={`${tab} aria-[current=page]:font-semibold aria-[current=page]:text-ink`}>
              <span className={`${pill} ${key === section ? "bg-azulejo-100 text-brand" : ""}`}>
                <Icon aria-hidden size={20} strokeWidth={1.75} />
              </span>
              {p.nav[key]}
            </Link>
          </li>
        ))}
        <li>
          <button type="button" popoverTarget="panel-more" data-current={inMore || undefined} className={`${tab} border-0 bg-transparent ${inMore ? "font-semibold text-ink" : ""}`}>
            <span className={`${pill} ${inMore ? "bg-azulejo-100 text-brand" : ""}`}>
              <Ellipsis aria-hidden size={20} strokeWidth={1.75} />
            </span>
            {inMore ? p.nav[section] : p.moreNav}
          </button>
          <ul id="panel-more" popover="auto" aria-label={p.moreNav} className="ld-panel-more m-0 list-none">
            {more.map(({ key, href, icon: Icon }) => (
              <li key={key}>
                <Link
                  href={`/${lang}/panel${href}`}
                  aria-current={key === section ? "page" : undefined}
                  className="ld-press flex min-h-12 items-center gap-3 rounded-md px-3 text-[16px] font-medium text-ink no-underline hover:bg-surface-sunk aria-[current=page]:bg-azulejo-100 aria-[current=page]:font-semibold"
                >
                  <Icon aria-hidden size={20} strokeWidth={1.75} className="text-ink-muted" />
                  {p.nav[key]}
                </Link>
              </li>
            ))}
          </ul>
        </li>
      </ul>
    </nav>
  );
}

/** Shown only to the view-only demo admin, above every panel page. */
async function ViewOnlyNote({ text }: { text: string }) {
  if (!(await isViewOnly())) return null;
  return <p className="m-0 mb-4 rounded-md bg-azulejo-100 px-4 py-3 text-[14px] text-azulejo-900">{text}</p>;
}

export function PanelHeading({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex max-w-[640px] flex-col gap-2">
        <h1 className="m-0 text-[30px] font-light leading-9 tracking-[-0.02em]">{title}</h1>
        {body && <p className="body m-0 text-ink-muted">{body}</p>}
      </div>
      {action}
    </div>
  );
}

export { Badge } from "./badge";
