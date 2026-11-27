import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  AirVent, ArrowRight, ArrowUpDown, Bed, BedDouble, Briefcase, CalendarRange, CookingPot, Flame,
  Images, Laptop, MessageCircle, PawPrint, Play, Ruler, ShieldCheck, Sofa, Sparkles, Sun,
  Utensils, WashingMachine, Wifi, type LucideIcon,
} from "lucide-react";
import { hasLocale, locales, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import {
  agentById, amenitiesFor, apartmentBySlug, apartments, galleryFor, neighborhoodById, neighborhoods,
  offices, requiredDocuments, type AmenityKey,
} from "@/lib/data/catalog";
import { totalMonthly, type Apartment } from "@/lib/data/types";
import { commuteMinutes, formatDate, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { PriceEstimate } from "@/components/ui/currency";
import { PropertyCard, bedroomsLabel } from "@/components/ui/property-card";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { SectionNav } from "@/components/apartment/section-nav";
import { SaveButton } from "@/components/saved/save-button";

export async function generateStaticParams() {
  return apartments.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/apartments/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const apt = apartmentBySlug(slug);
  if (!hasLocale(lang) || !apt) return {};
  const place = neighborhoodById(apt.neighborhoodId)?.name ?? "";
  return {
    title: `${apt.title[lang]} · ${place} · Landed`,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}/apartments/${slug}`])) },
  };
}

const AMENITY_ICON: Record<AmenityKey, LucideIcon> = {
  wifi: Wifi, desk: Laptop, washer: WashingMachine, dishwasher: Utensils, heating: Flame,
  ac: AirVent, linens: Bed, kitchen: CookingPot, balcony: Sun, elevator: ArrowUpDown,
};

/** "Studio" / "2-bedroom home" / "T2" / "Piso de 2 hab." for the description sentence. */
function homeType(a: Apartment, lang: Locale) {
  if (a.bedrooms === 0) return { en: "studio", pt: "Estúdio", es: "Estudio" }[lang];
  return { en: `${a.bedrooms}-bedroom home`, pt: `T${a.bedrooms}`, es: `Piso de ${a.bedrooms} hab.` }[lang];
}

export default async function ApartmentPage({ params }: PageProps<"/[lang]/apartments/[slug]">) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const apt = apartmentBySlug(slug);
  if (!apt) notFound();

  const dict = await getDictionary(lang);
  const t = dict.detail;
  const hood = neighborhoodById(apt.neighborhoodId)!;
  const agent = agentById(apt.agentId)!;
  const total = totalMonthly(apt);
  const photos = galleryFor(apt);
  const visited = formatDate(apt.visitedOn, lang);
  const cityName = apt.cityId === "lisboa" ? "Lisboa" : "Porto";
  const similar = apartments
    .filter((x) => x.cityId === apt.cityId && x.id !== apt.id)
    .sort((x, y) => Math.abs(totalMonthly(x) - total) - Math.abs(totalMonthly(y) - total))
    .slice(0, 3);
  const places = Object.fromEntries(neighborhoods.map((n) => [n.id, n.name]));

  const sections = [
    { id: "overview", label: t.sections.overview },
    { id: "video", label: t.sections.video },
    { id: "included", label: t.sections.included },
    { id: "neighborhood", label: t.sections.neighborhood },
    { id: "agent", label: t.sections.agent },
    { id: "policies", label: t.sections.policies },
  ];

  const facts: { icon: LucideIcon; label: string; tone: string }[] = [
    { icon: BedDouble, label: bedroomsLabel(apt.bedrooms, dict.card), tone: "bg-azulejo-100 text-brand" },
    { icon: Ruler, label: `${apt.areaM2} m²`, tone: "bg-telha-100 text-telha" },
    { icon: CalendarRange, label: tpl(dict.card.months, { min: apt.minMonths, max: apt.maxMonths }), tone: "bg-electrico-100 text-[var(--warning-700)]" },
    { icon: Sofa, label: t.furnished, tone: "bg-success-100 text-success" },
    { icon: PawPrint, label: apt.petsAllowed ? t.petsYes : t.petsNo, tone: "bg-surface-sunk text-ink-muted" },
  ];

  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="homes" />
      <main id="main" className="container-ld pb-24">
        {/* Breadcrumbs */}
        <nav aria-label={t.breadcrumb} className="ld-breadcrumbs mb-5">
          <ol>
            <li><Link href={`/${lang}`}>Landed</Link></li>
            <li><Link href={`/${lang}/apartments`}>{t.homes}</Link></li>
            <li><Link href={`/${lang}/apartments?city=${apt.cityId}`}>{cityName}</Link></li>
            <li><Link href={`/${lang}/neighborhoods/${hood.id}`}>{hood.name}</Link></li>
            <li><Link href={`/${lang}/apartments/${apt.slug}`} aria-current="page">{apt.title[lang]}</Link></li>
          </ol>
        </nav>

        {/* Gallery */}
        <section aria-label={tpl(t.photosFrom, { date: visited })} className="grid h-[560px] grid-cols-4 grid-rows-2 gap-3">
          {photos.map((src, i) => (
            <figure key={src} className={`relative m-0 overflow-hidden bg-surface-sunk ${i === 0 ? "col-span-2 row-span-2 rounded-l-xl" : ""} ${i === 2 ? "rounded-tr-xl" : ""} ${i === 4 ? "rounded-br-xl" : ""}`}>
              <Image
                src={src}
                alt={i === 0 ? apt.imageAlt[lang] : ""}
                fill
                sizes={i === 0 ? "680px" : "340px"}
                {...(i === 0 ? { loading: "eager" as const, fetchPriority: "high" as const } : {})}
                className="object-cover"
              />
              {i === 0 && (
                <figcaption className="ld-verified ld-verified--on-photo absolute left-4 top-4">
                  <ShieldCheck aria-hidden strokeWidth={1.75} />
                  {tpl(t.photosFrom, { date: visited })}
                </figcaption>
              )}
              {i === 4 && (
                <a href="#overview" className="ld-btn ld-btn--sm absolute bottom-4 right-4 bg-surface text-ink shadow-float">
                  <Images aria-hidden strokeWidth={1.75} />
                  {tpl(t.seeAll, { n: 18 })}
                </a>
              )}
            </figure>
          ))}
        </section>
        <p className="m-0 mt-2 text-right text-[12px] text-ink-muted">{t.photoNote}</p>

        {/* Title */}
        <header className="mt-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="ld-chip ld-chip--place">
              <span className="place-name text-[17px]">{hood.name}</span>
              <span className="font-sans">· {cityName}</span>
            </span>
            <span className="ld-verified">
              <ShieldCheck aria-hidden strokeWidth={1.75} />
              {tpl(dict.card.visited, { date: visited })}
            </span>
          </div>
          <h1 className="m-0 max-w-[900px] text-balance text-[56px] font-light leading-[1.05] tracking-[-0.025em]">{apt.title[lang]}</h1>
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {facts.map(({ icon: Icon, label, tone }) => (
              <li key={label} className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[14px] font-semibold ${tone}`}>
                <Icon aria-hidden size={18} strokeWidth={1.75} />
                {label}
              </li>
            ))}
          </ul>
        </header>

        {/* Sticky in-page nav */}
        <div className="sticky top-0 z-20 -mx-2 mt-8 bg-bg/90 px-2 py-3 backdrop-blur-md">
          <SectionNav label={t.sectionsLabel} items={sections} />
        </div>

        <div className="mt-8 grid grid-cols-12 gap-10">
          {/* Main column */}
          <div className="col-span-8 flex flex-col gap-16">
            <section id="overview" tabIndex={-1} aria-labelledby="h-overview" className="ld-anchor flex flex-col gap-4">
              <h2 id="h-overview" className="heading-l m-0">{t.overviewTitle}</h2>
              <p className="body-l m-0 max-w-[720px] text-pretty text-ink-muted">
                {tpl(t.description, {
                  type: homeType(apt, lang), area: apt.areaM2, place: hood.name,
                  min: apt.minMonths, max: apt.maxMonths, agent: agent.name, date: visited,
                })}
              </p>
            </section>

            <section id="video" tabIndex={-1} aria-labelledby="h-video" className="ld-anchor">
              <div className="grid grid-cols-5 overflow-hidden rounded-xl bg-ink text-white">
                <div className="relative col-span-3 min-h-[320px]">
                  <Image src={photos[1]} alt="" fill loading="lazy" sizes="560px" className="object-cover opacity-80" />
                  <a href="#video" aria-label={t.play} className="absolute inset-0 grid place-items-center">
                    <span className="grid h-20 w-20 place-items-center rounded-full bg-white/95 text-ink shadow-float transition-transform hover:scale-105">
                      <Play aria-hidden size={30} strokeWidth={1.75} className="translate-x-0.5" />
                    </span>
                  </a>
                  <span className="absolute bottom-4 left-4 rounded-full bg-black/55 px-3 py-1 text-[12px] font-semibold tabular-nums">4:12</span>
                </div>
                <div className="col-span-2 flex flex-col justify-center gap-3 p-10">
                  <p className="overline m-0 uppercase text-[var(--electrico-400)]">{t.sections.video}</p>
                  <h2 id="h-video" className="heading-l m-0">{t.videoTitle}</h2>
                  <p className="body m-0 text-white/75">{tpl(t.videoBody, { minutes: 4, date: visited, agent: agent.name })}</p>
                </div>
              </div>
            </section>

            <section id="included" tabIndex={-1} aria-labelledby="h-included" className="ld-anchor flex flex-col gap-6">
              <h2 id="h-included" className="heading-l m-0">{t.includedTitle}</h2>
              <ul className="m-0 grid list-none grid-cols-2 gap-x-8 gap-y-4 p-0">
                {amenitiesFor(apt).map((k) => {
                  const Icon = AMENITY_ICON[k];
                  return (
                    <li key={k} className="flex items-center gap-3 border-b border-line pb-4 text-[15px]">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-azulejo-100 text-brand">
                        <Icon aria-hidden size={18} strokeWidth={1.75} />
                      </span>
                      {t.amenities[k]}
                    </li>
                  );
                })}
              </ul>
            </section>

            <section id="neighborhood" tabIndex={-1} aria-labelledby="h-hood" className="ld-anchor">
              <div className="grid grid-cols-2 overflow-hidden rounded-xl bg-telha-100">
                <div className="relative min-h-[340px]">
                  <Image src={hood.image} alt="" fill loading="lazy" sizes="460px" className="object-cover" />
                </div>
                <div className="flex flex-col gap-4 p-10">
                  <p className="overline m-0 uppercase text-telha">{t.neighborhoodTitle}</p>
                  <h2 id="h-hood" className="place-name m-0 text-[44px] leading-[48px] text-ink">{hood.name}</h2>
                  <p className="body m-0 text-ink-muted">{hood.vibe[lang]}</p>
                  <ul className="m-0 flex list-none flex-col gap-0 p-0">
                    {offices.filter((o) => o.cityId === apt.cityId).map((o) => (
                      <li key={o.id} className="flex items-center justify-between gap-4 border-b border-[var(--calcario-200)] py-2.5 text-[14px]">
                        <span className="flex items-center gap-2">
                          <Briefcase aria-hidden size={16} strokeWidth={1.75} className="text-telha" />
                          {tpl(t.commuteTo, { place: o.label[lang] })}
                        </span>
                        <strong className="tabular-nums">≈ {tpl(dict.map.minutes, { n: commuteMinutes(apt.location, o.location) })}</strong>
                      </li>
                    ))}
                  </ul>
                  <p className="body-s m-0 text-ink-muted">{t.commuteNote}</p>
                  <Link href={`/${lang}/neighborhoods/${hood.id}`} className="ld-btn ld-btn--secondary self-start">
                    {tpl(t.seeGuide, { name: hood.name })}
                    <ArrowRight aria-hidden strokeWidth={1.75} />
                  </Link>
                </div>
              </div>
            </section>

            <section id="agent" tabIndex={-1} aria-labelledby="h-agent" className="ld-anchor">
              <div className="flex items-center gap-8 rounded-xl bg-azulejo-100 p-10">
                <span aria-hidden className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-brand text-[28px] font-semibold text-white">
                  {agent.initials}
                </span>
                <div className="flex flex-1 flex-col gap-2">
                  <p className="overline m-0 uppercase text-brand">{t.agentTitle}</p>
                  <h2 id="h-agent" className="heading-l m-0">{agent.name}</h2>
                  <p className="body m-0 text-ink">{tpl(t.agentBody, { name: agent.name })}</p>
                  <p className="body-s m-0 text-ink-muted">
                    {tpl(t.agentLangs, { langs: agent.languages.join(" · ") })} · {t.agentReply}
                  </p>
                </div>
                <Link href={`/${lang}/apartments/${apt.slug}/ask`} className="ld-btn ld-btn--primary shrink-0">
                  <MessageCircle aria-hidden strokeWidth={1.75} />
                  {tpl(t.askAgent, { name: agent.name.split(" ")[0] })}
                </Link>
              </div>
            </section>

            <section id="policies" tabIndex={-1} aria-labelledby="h-policies" className="ld-anchor flex flex-col gap-6">
              <h2 id="h-policies" className="heading-l m-0">{t.policiesTitle}</h2>
              <dl className="m-0 grid grid-cols-2 gap-4">
                {[
                  [t.deposit, tpl(t.depositValue, { n: apt.depositMonths, amount: formatEUR(apt.price.rent * apt.depositMonths, lang) })],
                  [t.cancellation, t.cancellationValue],
                  [t.stay, tpl(dict.card.months, { min: apt.minMonths, max: apt.maxMonths })],
                  [t.available, formatDate(apt.availableFrom, lang, { day: "numeric", month: "long", year: "numeric" })],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col gap-1 rounded-lg bg-surface p-5 shadow-card">
                    <dt className="label text-ink-muted">{k}</dt>
                    <dd className="m-0 text-[17px] font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-col gap-4 rounded-xl bg-surface-sunk p-8">
                <h3 className="heading-m m-0">{t.docsTitle}</h3>
                <p className="body m-0 text-ink-muted">{t.docsBody}</p>
                <div className="grid grid-cols-3 gap-4">
                  {(Object.keys(requiredDocuments) as (keyof typeof requiredDocuments)[]).map((s) => (
                    <div key={s} className="flex flex-col gap-3 rounded-lg bg-surface p-5">
                      <p className="label m-0">{t.situations[s]}</p>
                      <ul className="m-0 flex list-none flex-col gap-2 p-0">
                        {requiredDocuments[s].map((d) => (
                          <li key={d} className="flex items-start gap-2 text-[14px] leading-5">
                            <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-telha" />
                            {t.docs[d as keyof typeof t.docs]}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>

          {/* Price + actions */}
          <aside className="col-span-4" aria-labelledby="h-price">
            <div className="sticky top-24 flex flex-col gap-4">
              <div className="ld-price shadow-float">
                <div className="ld-price__total">
                  <h2 id="h-price" className="label m-0 text-ink-muted">{t.priceTitle}</h2>
                  <span className="ld-price__amount text-[36px] leading-[40px]">
                    {formatEUR(total, lang)}
                    <span className="text-[15px] font-normal text-ink-muted">{dict.card.perMonth}</span>
                  </span>
                  <PriceEstimate eur={total} lang={lang} estimateLabel={dict.card.estimate} className="ld-price__fx" />
                </div>
                <ul className="ld-price__list">
                  <li className="ld-price__row"><span>{dict.trust.priceRent}</span><span>{formatEUR(apt.price.rent, lang)}</span></li>
                  <li className="ld-price__row"><span>{dict.trust.priceBills}</span><span>{formatEUR(apt.price.bills, lang)}</span></li>
                  <li className="ld-price__row"><span>{dict.trust.priceInternet}</span><span>{formatEUR(apt.price.internet, lang)}</span></li>
                  <li className="ld-price__row"><span>{t.priceDeposit}</span><span>{formatEUR(apt.price.rent * apt.depositMonths, lang)}</span></li>
                  <li className="ld-price__row"><span>{t.available}</span><span>{formatDate(apt.availableFrom, lang)}</span></li>
                </ul>
                <div className="flex flex-col gap-2">
                  <Link href={`/${lang}/apartments/${apt.slug}/visit`} className="ld-btn ld-btn--highlight w-full">
                    {t.ctaVisit}
                  </Link>
                  <Link href={`/${lang}/apartments/${apt.slug}/apply`} className="ld-btn ld-btn--secondary w-full">
                    {t.ctaApply}
                  </Link>
                  <SaveButton slug={apt.slug} label={dict.card.save} savedLabel={dict.card.saved} variant="wide" />
                  <a href={`/${lang}#assistant`} className="ld-btn ld-btn--ghost w-full">
                    <Sparkles aria-hidden strokeWidth={1.75} />
                    {t.ctaAssistant}
                  </a>
                </div>
                <p className="ld-price__note m-0">{t.priceNote}</p>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-surface p-4 shadow-card">
                <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-[14px] font-semibold text-white">
                  {agent.initials}
                </span>
                <p className="body-s m-0">
                  <strong className="block text-ink">{agent.name}</strong>
                  <span className="text-ink-muted">{t.agentReply}</span>
                </p>
              </div>
            </div>
          </aside>
        </div>

        {/* Similar homes */}
        {similar.length > 0 && (
          <section aria-labelledby="h-similar" className="mt-24 flex flex-col gap-8">
            <h2 id="h-similar" className="display-l m-0">{t.similarTitle}</h2>
            <div className="grid grid-cols-3 gap-6">
              {similar.map((s) => (
                <PropertyCard key={s.id} apartment={s} lang={lang} labels={dict.card} place={places[s.neighborhoodId]} href={`/${lang}/apartments/${s.slug}`} />
              ))}
            </div>
          </section>
        )}
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
