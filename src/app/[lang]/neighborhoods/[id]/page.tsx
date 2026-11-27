import { Suspense } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Briefcase, GraduationCap, Map as MapIcon, TrainFront } from "lucide-react";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { getListings } from "@/lib/data/listings";
import { offices } from "@/lib/data/catalog";
import { totalMonthly } from "@/lib/data/types";
import { commuteMinutes, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { SiteHeader } from "@/components/landing/site-header";
import { CtaBand, SiteFooter } from "@/components/landing/sections";
import { PropertyCard } from "@/components/ui/property-card";

export async function generateStaticParams() {
  const { neighborhoods } = await getListings();
  return locales.flatMap((lang) => neighborhoods.map((n) => ({ lang, id: n.id })));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/neighborhoods/[id]">): Promise<Metadata> {
  const { lang, id } = await params;
  if (!hasLocale(lang)) return {};
  const hood = (await getListings()).neighborhoods.find((n) => n.id === id);
  if (!hood) return {};
  const t = (await getDictionary(lang)).hoodGuide;
  return {
    title: tpl(t.hoodMetaTitle, { name: hood.name }),
    description: hood.vibe[lang],
    alternates: { canonical: `/${lang}/neighborhoods/${id}` },
    openGraph: { images: [hood.image] },
  };
}

const KIND_ICON = { work: Briefcase, university: GraduationCap, station: TrainFront } as const;

/**
 * One neighborhood: what it's like, what it costs, how far things are, and the homes free there now.
 * The id is URL data: the page streams in behind Suspense so navigation shows a skeleton instantly.
 */
export default function NeighborhoodPage({ params }: PageProps<"/[lang]/neighborhoods/[id]">) {
  return (
    <Suspense fallback={<GuideSkeleton />}>
      <NeighborhoodGuide params={params} />
    </Suspense>
  );
}

function GuideSkeleton() {
  return (
    <div aria-busy="true" className="container-ld flex flex-col gap-8 pb-16 pt-6">
      <div className="h-12 animate-pulse rounded-full bg-surface-sunk" />
      <div className="h-[320px] animate-pulse rounded-xl bg-surface-sunk md:h-[440px]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="h-24 animate-pulse rounded-lg bg-surface-sunk" />
        <div className="h-24 animate-pulse rounded-lg bg-surface-sunk" />
        <div className="h-24 animate-pulse rounded-lg bg-surface-sunk" />
      </div>
    </div>
  );
}

async function NeighborhoodGuide({ params }: { params: PageProps<"/[lang]/neighborhoods/[id]">["params"] }) {
  const { lang, id } = await params;
  if (!hasLocale(lang)) notFound();
  const { neighborhoods, apartments } = await getListings();
  const hood = neighborhoods.find((n) => n.id === id);
  if (!hood) notFound();
  const dict = await getDictionary(lang);
  const t = dict.hoodGuide;
  const cityName = hood.cityId === "lisboa" ? "Lisboa" : "Porto";
  const homes = apartments.filter((a) => a.neighborhoodId === hood.id);
  const totals = homes.map(totalMonthly);
  const places = Object.fromEntries(neighborhoods.map((n) => [n.id, n.name]));
  const others = neighborhoods.filter((n) => n.cityId === hood.cityId && n.id !== hood.id);
  const times = offices
    .filter((o) => o.cityId === hood.cityId)
    .map((o) => ({ ...o, minutes: commuteMinutes(hood.center, o.location) }))
    .sort((a, b) => a.minutes - b.minutes);

  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="neighborhoods" />
      <main id="main" className="container-ld flex flex-col gap-12 pb-16 pt-4 lg:gap-16 lg:pt-8">
        <nav aria-label={dict.detail.breadcrumb}>
          <ol className="m-0 flex list-none flex-wrap gap-x-2 p-0 text-[14px] text-ink-muted [&>li+li]:before:mr-2 [&>li+li]:before:content-['/']">
            <li><Link href={`/${lang}/neighborhoods`}>{dict.nav.neighborhoods}</Link></li>
            <li>{cityName}</li>
            <li><Link href={`/${lang}/neighborhoods/${hood.id}`} aria-current="page">{hood.name}</Link></li>
          </ol>
        </nav>

        <header className="relative grid min-h-[320px] overflow-hidden rounded-xl text-white md:min-h-[440px]">
          <Image src={hood.image} alt="" fill priority sizes="(min-width: 1280px) 1240px, 100vw" className="object-cover" />
          <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(27,29,31,0.05)_30%,rgba(27,29,31,0.75)_100%)]" />
          <div className="relative flex flex-col justify-end gap-3 p-6 md:p-10">
            <p className="overline m-0 uppercase text-white/80">{tpl(t.overline, { city: cityName })}</p>
            <h1 className="place-name m-0 text-[44px] leading-[48px] md:text-[64px] md:leading-[68px]">{hood.name}</h1>
            <p className="body-l m-0 max-w-[560px] text-white/85">{hood.vibe[lang]}</p>
          </div>
        </header>

        <dl className="m-0 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1 rounded-lg bg-surface p-5 shadow-card">
            <dt className="text-[14px] text-ink-muted">{t.typicalLabel}</dt>
            <dd className="m-0 text-[24px] font-semibold tabular-nums">{formatEUR(hood.typicalT1, lang)}</dd>
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-surface p-5 shadow-card">
            <dt className="text-[14px] text-ink-muted">{t.availableLabel}</dt>
            <dd className="m-0 text-[24px] font-semibold tabular-nums">{homes.length}</dd>
          </div>
          <div className="flex flex-col gap-1 rounded-lg bg-surface p-5 shadow-card">
            <dt className="text-[14px] text-ink-muted">{t.rangeLabel}</dt>
            <dd className="m-0 text-[24px] font-semibold tabular-nums">
              {totals.length ? `${formatEUR(Math.min(...totals), lang)} – ${formatEUR(Math.max(...totals), lang)}` : "—"}
            </dd>
          </div>
        </dl>

        <section aria-labelledby="h-times" className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
          <div className="flex flex-col gap-3">
            <h2 id="h-times" className="heading-l m-0">{t.timesTitle}</h2>
            <p className="body m-0 text-ink-muted">{t.timesBody}</p>
            <Link href={`/${lang}/apartments?city=${hood.cityId}&hoods=${hood.id}`} className="ld-btn ld-btn--secondary mt-2 self-start">
              <MapIcon aria-hidden strokeWidth={1.75} />
              {t.onMap}
            </Link>
          </div>
          <ul className="m-0 list-none p-0">
            {times.map((o) => {
              const Icon = KIND_ICON[o.kind];
              return (
                <li key={o.id} className="flex items-center justify-between gap-4 border-b border-[var(--calcario-200)] py-3 text-[15px]">
                  <span className="flex min-w-0 items-center gap-2">
                    <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0 text-telha" />
                    <span className="min-w-0">{o.label[lang]}</span>
                  </span>
                  <strong className="shrink-0 tabular-nums">≈ {tpl(dict.map.minutes, { n: o.minutes })}</strong>
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="h-homes" className="flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="h-homes" className="heading-l m-0">{tpl(t.homesTitle, { name: hood.name })}</h2>
            {homes.length > 0 && (
              <Link href={`/${lang}/apartments?city=${hood.cityId}&hoods=${hood.id}`} className="ld-btn ld-btn--sm ld-btn--secondary">
                {t.filterHomes}
                <ArrowRight aria-hidden strokeWidth={1.75} />
              </Link>
            )}
          </div>
          {homes.length ? (
            <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {homes.map((a) => (
                <PropertyCard key={a.id} apartment={a} lang={lang} labels={dict.card} place={places[a.neighborhoodId]} href={`/${lang}/apartments/${a.slug}`} />
              ))}
            </div>
          ) : (
            <p className="body m-0 rounded-lg bg-surface-sunk p-6 text-ink-muted">
              {t.noHomes}{" "}
              <Link href={`/${lang}/apartments?city=${hood.cityId}`}>{tpl(t.allHomesIn, { city: cityName })}</Link>
            </p>
          )}
        </section>

        {others.length > 0 && (
          <section aria-labelledby="h-others" className="flex flex-col gap-4">
            <h2 id="h-others" className="heading-l m-0">{tpl(t.othersTitle, { city: cityName })}</h2>
            <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
              {others.map((n) => (
                <li key={n.id}>
                  <Link href={`/${lang}/neighborhoods/${n.id}`} className="ld-btn ld-btn--sm ld-btn--secondary">{n.name}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
      <CtaBand lang={lang} dict={dict} />
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
