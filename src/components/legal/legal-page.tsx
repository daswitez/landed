import { CircleAlert } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { LEGAL_UPDATED, legal } from "@/lib/legal";
import { formatDate } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";

export function LegalPage({ lang, dict, doc }: { lang: Locale; dict: Dictionary; doc: "privacy" | "terms" }) {
  const d = legal[doc][lang];
  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="home" />
      <main id="main" className="container-ld pb-20 pt-6 lg:pt-10">
        <article className="mx-auto flex max-w-[720px] flex-col gap-6">
          <p role="note" className="m-0 flex items-start gap-2 rounded-md bg-electrico-100 px-4 py-3 text-[14px]">
            <CircleAlert aria-hidden size={18} strokeWidth={1.75} className="mt-px shrink-0" />
            {dict.legal.draft}
          </p>
          <h1 className="display-l m-0">{d.title}</h1>
          <p className="m-0 text-[14px] text-ink-muted">{tpl(dict.legal.updated, { date: formatDate(LEGAL_UPDATED, lang) })}</p>
          <p className="body-l m-0">{d.intro}</p>
          {d.sections.map((s) => (
            <section key={s.h} className="flex flex-col gap-2">
              <h2 className="heading-m m-0">{s.h}</h2>
              {s.p.map((p) => (
                <p key={p} className="body m-0 text-ink-muted">
                  {p}
                </p>
              ))}
            </section>
          ))}
        </article>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
