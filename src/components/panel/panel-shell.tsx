import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { BarChart3, Building2, CalendarDays, HousePlus, Inbox, KeyRound, Mail, UserRoundCog, UserSearch } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { SiteHeader } from "@/components/landing/site-header";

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
      <div className="container-ld grid grid-cols-1 gap-6 pb-20 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <nav aria-label={p.title} className="lg:sticky lg:top-6 lg:self-start">
          <p className="overline m-0 mb-3 hidden uppercase text-telha lg:block">{p.title}</p>
          <ul className="m-0 flex list-none gap-1 overflow-x-auto p-0 max-lg:-mx-4 max-lg:px-4 max-lg:pb-1 max-lg:[scrollbar-width:none] lg:flex-col">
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
        <main id="main" className="min-w-0">
          <p id="panel-status" role="status" className="m-0 mb-4 rounded-md bg-telha-100 px-4 py-3 text-[14px] empty:hidden" />
          <Suspense fallback={<div aria-busy="true" className="h-[480px] animate-pulse rounded-xl bg-surface-sunk" />}>{children}</Suspense>
        </main>
      </div>
    </>
  );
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

/** Small colored pill for statuses and intents. */
export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "success" | "warning" | "danger"; children: ReactNode }) {
  const tones = {
    neutral: "bg-surface-sunk text-ink-muted",
    brand: "bg-azulejo-100 text-brand",
    success: "bg-success-100 text-success",
    warning: "bg-electrico-100 text-[var(--warning-700)]",
    danger: "bg-telha-100 text-telha",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold ${tones[tone]}`}>{children}</span>;
}
