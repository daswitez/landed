import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getListings } from "@/lib/data/listings";
import { formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { SiteHeader } from "@/components/landing/site-header";
import { CtaBand, SiteFooter } from "@/components/landing/sections";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/neighborhoods">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = (await getDictionary(lang)).hoodGuide;
  return { title: t.metaTitle, description: t.metaDescription, alternates: { canonical: `/${lang}/neighborhoods` } };
}

/** Neighborhood guide: every area by city, with its typical price and how many homes are free now. */
export default async function NeighborhoodsPage({ params }: PageProps<"/[lang]/neighborhoods">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.hoodGuide;
  const { neighborhoods, apartments } = await getListings();
  const count = (id: string) => apartments.filter((a) => a.neighborhoodId === id).length;
  const cities = [
    { id: "lisboa", name: "Lisboa" },
    { id: "porto", name: "Porto" },
  ] as const;

  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="neighborhoods" />
      <main id="main" className="container-ld flex flex-col gap-14 pb-16 pt-6 lg:gap-20 lg:pt-10">
        <header className="flex max-w-[720px] flex-col gap-3">
          <p className="overline m-0 uppercase text-telha">{dict.neighborhoods.overline}</p>
          <h1 className="display-l m-0 text-balance">{dict.neighborhoods.title}</h1>
          <p className="body-l m-0 text-ink-muted">{dict.neighborhoods.body}</p>
        </header>

        {cities.map((city) => {
          const hoods = neighborhoods.filter((n) => n.cityId === city.id);
          if (!hoods.length) return null;
          return (
            <section key={city.id} aria-labelledby={`city-${city.id}`} className="flex flex-col gap-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <h2 id={`city-${city.id}`} className="heading-l m-0">{city.name}</h2>
                <Link href={`/${lang}/apartments?city=${city.id}`} className="ld-btn ld-btn--secondary ld-btn--sm">
                  {tpl(t.allHomesIn, { city: city.name })}
                  <ArrowRight aria-hidden strokeWidth={1.75} />
                </Link>
              </div>
              <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
                {hoods.map((n) => {
                  const c = count(n.id);
                  return (
                    <li key={n.id}>
                      <Link href={`/${lang}/neighborhoods/${n.id}`} className="group flex h-full flex-col overflow-hidden rounded-lg bg-surface text-ink no-underline shadow-card transition-transform duration-200 ease-(--ease-out) active:scale-[0.99] motion-reduce:transform-none">
                        <span className="relative block aspect-[16/10] overflow-hidden bg-surface-sunk">
                          <Image src={n.image} alt="" fill loading="lazy" sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" className="object-cover transition-transform duration-[400ms] ease-(--ease-out) group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100" />
                        </span>
                        <span className="flex flex-1 flex-col gap-2 p-5">
                          <span className="place-name text-[28px] leading-[34px]">{n.name}</span>
                          <span className="body-s text-ink-muted">{n.vibe[lang]}</span>
                          <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-2 text-[14px]">
                            <span>{tpl(dict.neighborhoods.typical, { amount: formatEUR(n.typicalT1, lang) })}</span>
                            <strong className="font-semibold">{c === 1 ? t.homesOne : tpl(t.homesMany, { n: c })}</strong>
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </main>
      <CtaBand lang={lang} dict={dict} />
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
