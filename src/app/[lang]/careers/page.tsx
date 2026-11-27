import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/careers">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = (await getDictionary(lang)).careers;
  return { title: t.metaTitle, description: t.body };
}

export default async function CareersPage({ params }: PageProps<"/[lang]/careers">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.careers;
  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="home" />
      <main id="main" className="container-ld flex flex-col gap-14 pb-16 pt-6 lg:gap-20 lg:pt-10">
        <header className="flex max-w-[720px] flex-col gap-3">
          <p className="overline m-0 uppercase text-telha">{t.overline}</p>
          <h1 className="display-l m-0 text-balance">{t.title}</h1>
          <p className="body-l m-0 text-ink-muted">{t.body}</p>
        </header>

        <section aria-labelledby="h-values" className="flex flex-col gap-6">
          <h2 id="h-values" className="heading-l m-0">{t.valuesTitle}</h2>
          <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-3">
            {t.values.map((v) => (
              <li key={v.title} className="flex flex-col gap-2 rounded-lg bg-surface p-6 shadow-card">
                <h3 className="m-0 text-[18px] font-semibold">{v.title}</h3>
                <p className="body m-0 text-ink-muted">{v.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="h-roles" className="flex flex-col gap-6">
          <h2 id="h-roles" className="heading-l m-0">{t.rolesTitle}</h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {t.roles.map((r) => (
              <li key={r.title} className="flex flex-col gap-4 rounded-lg border border-line p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="m-0 text-[17px] font-semibold">{r.title}</h3>
                  <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-[14px] text-ink-muted">
                    <span className="flex items-center gap-1"><MapPin aria-hidden size={14} strokeWidth={1.75} />{r.place}</span>
                    <span>{r.type}</span>
                  </p>
                  <p className="body-s m-0 mt-1">{r.body}</p>
                </div>
                <Link href={`/${lang}/contact`} className="ld-btn ld-btn--secondary ld-btn--sm shrink-0 self-start sm:self-center">
                  {t.apply}
                  <ArrowRight aria-hidden strokeWidth={1.75} />
                </Link>
              </li>
            ))}
          </ul>
          <p className="body-s m-0 text-ink-muted">{t.open}</p>
        </section>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
