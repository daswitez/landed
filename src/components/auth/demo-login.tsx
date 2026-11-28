import { Building2, Eye, Search, Shield, UserRound } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

const ROLES = [
  { role: "tenant", icon: UserRound },
  { role: "searcher", icon: Search },
  { role: "agent", icon: Building2 },
  { role: "admin", icon: Shield },
  { role: "viewer", icon: Eye },
] as const;

/**
 * "Try the demo": one plain form post per account (work without JavaScript). The server signs into the
 * demo account; the password never reaches the browser.
 */
export function DemoLogin({ lang, t }: { lang: Locale; t: Dictionary["auth"]["demo"] }) {
  return (
    <section aria-labelledby="demo-title" className="mt-8 flex flex-col gap-3 rounded-xl border border-dashed border-[var(--pedra-400)] p-4 sm:p-5">
      <div className="flex flex-col gap-0.5">
        <h2 id="demo-title" className="m-0 text-[16px] font-semibold">{t.title}</h2>
        <p className="m-0 text-[14px] text-ink-muted">{t.body}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {ROLES.map(({ role, icon: Icon }) => (
          <form key={role} action="/api/auth/demo" method="post" className="last:sm:col-span-2">
            <input type="hidden" name="lang" value={lang} />
            <input type="hidden" name="role" value={role} />
            <button type="submit" className="ld-press flex h-full w-full flex-col items-start gap-1 rounded-lg bg-surface p-3 text-left shadow-card hover:bg-surface-sunk">
              <span className="flex items-center gap-2 text-[15px] font-semibold">
                <Icon aria-hidden size={16} strokeWidth={1.75} className="text-brand" />
                {t.roles[role]}
              </span>
              <span className="text-[12px] leading-4 text-ink-muted">{t.hints[role]}</span>
            </button>
          </form>
        ))}
      </div>
      <p className="m-0 text-[12px] text-ink-muted">{t.note}</p>
    </section>
  );
}
