import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight, Check, CircleAlert, FileCheck, Globe, KeyRound, Languages, MapPin, MessageCircle, Play,
  Search, ShieldCheck, Sparkles, UserRound, Video,
} from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Agent, Apartment, Neighborhood } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { formatDate, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { AssistantTrigger } from "@/components/assistant/assistant-chat";

function SectionHead({
  overline,
  title,
  body,
  id,
  className = "",
}: {
  overline: string;
  title: string;
  body?: string;
  id: string;
  className?: string;
}) {
  return (
    <div className={`flex max-w-[680px] flex-col gap-3 ${className}`}>
      <p className="overline m-0 uppercase text-telha">{overline}</p>
      <h2 id={id} className="display-l m-0 text-balance">
        {title}
      </h2>
      {body && <p className="body-l m-0 text-pretty text-ink-muted">{body}</p>}
    </div>
  );
}

/* ---------- Stats: one tinted tile per number ---------- */
const STAT_TONES = [
  { tile: "bg-azulejo-100", value: "text-brand", icon: ShieldCheck },
  { tile: "bg-telha-100", value: "text-telha", icon: Globe },
  { tile: "bg-electrico-100", value: "text-[var(--warning-700)]", icon: MapPin },
  { tile: "bg-success-100", value: "text-success", icon: Languages },
];

export function Stats({ dict }: { dict: Dictionary }) {
  return (
    <section aria-label="Landed in numbers" className="container-ld pt-10 lg:pt-16">
      <dl className="m-0 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {dict.stats.map((s, i) => {
          const tone = STAT_TONES[i % STAT_TONES.length];
          const Icon = tone.icon;
          return (
            <div key={s.label} className={`flex flex-col gap-3 rounded-lg p-4 sm:p-6 ${tone.tile}`}>
              <Icon aria-hidden size={22} strokeWidth={1.75} className={tone.value} />
              <dd className={`ld-stat__value order-2 m-0 ${tone.value}`}>{s.value}</dd>
              <dt className="order-3 text-[14px] leading-5 text-ink">{s.label}</dt>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

/* ---------- Neighborhoods ---------- */
export function Neighborhoods({
  lang,
  dict,
  items,
}: {
  lang: Locale;
  dict: Dictionary;
  items: Neighborhood[];
}) {
  const t = dict.neighborhoods;
  const [first, ...rest] = items;
  return (
    <section aria-labelledby="hoods-title" className="container-ld py-14 lg:py-24">
      <div className="mb-8 flex flex-col items-start gap-5 md:flex-row md:items-end md:justify-between md:gap-10 lg:mb-10">
        <SectionHead id="hoods-title" overline={t.overline} title={t.title} body={t.body} />
        <div className="flex shrink-0 gap-3">
          <Link href={`/${lang}/apartments#barrios`} className="ld-btn ld-btn--primary">
            {t.explore}
            <ArrowRight aria-hidden strokeWidth={1.75} />
          </Link>
        </div>
      </div>
      <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4 lg:grid-rows-2 lg:gap-6">
        {[first, ...rest].map((n, i) => (
          <li key={n.id} className={i === 0 ? "sm:col-span-2 lg:row-span-2" : i === 3 ? "sm:col-span-2" : ""}>
            <Link
              href={`/${lang}/apartments?city=${n.cityId}&hoods=${n.id}`}
              className="group relative flex h-full min-h-[260px] flex-col justify-end overflow-hidden rounded-lg text-white no-underline transition-transform duration-200 ease-(--ease-out) active:scale-[0.99] motion-reduce:transform-none"
            >
              <Image
                src={n.image}
                alt=""
                fill
                loading="lazy"
                sizes={i === 0 ? "(min-width: 1024px) 660px, 100vw" : "(min-width: 1024px) 330px, (min-width: 640px) 50vw, 100vw"}
                className="object-cover transition-transform duration-[400ms] ease-(--ease-out) group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <span
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(27,29,31,0)_40%,rgba(27,29,31,0.65)_100%)]"
              />
              <span className="relative flex flex-col gap-1 p-5 lg:p-6">
                <span className={`place-name ${i === 0 ? "text-[40px] leading-[44px] lg:text-[52px] lg:leading-[56px]" : "text-[30px] leading-[36px] lg:text-[34px] lg:leading-[40px]"}`}>
                  {n.name}
                </span>
                <span className="text-[14px] leading-5 text-white/90">{n.vibe[lang]}</span>
                <span className="mt-2 self-start rounded-full bg-glass px-3 py-1 text-[12px] font-semibold text-ink backdrop-blur-md">
                  {tpl(t.typical, { amount: formatEUR(n.typicalT1, lang) })}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ---------- Trust bento ---------- */
export function Trust({
  lang,
  dict,
  apartment,
  agent,
}: {
  lang: Locale;
  dict: Dictionary;
  apartment: Apartment;
  agent: Agent;
}) {
  const t = dict.trust;
  return (
    <section aria-labelledby="trust-title" className="bg-surface-sunk py-14 lg:py-24">
      <div className="container-ld">
        <SectionHead id="trust-title" overline={t.overline} title={t.title} className="mb-10" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
          <figure className="relative m-0 min-h-[300px] overflow-hidden rounded-xl sm:min-h-[420px] lg:col-span-7 lg:min-h-[560px]">
            <Image src={apartment.image} alt={apartment.imageAlt[lang]} fill loading="lazy" sizes="(min-width: 1024px) 780px, 100vw" className="object-cover" />
            <figcaption className="ld-verified ld-verified--on-photo absolute left-5 top-5">
              <ShieldCheck aria-hidden strokeWidth={1.75} />
              {tpl(t.photo, { date: formatDate(apartment.visitedOn, lang) })}
            </figcaption>
          </figure>

          <div className="flex flex-col gap-4 lg:col-span-5 lg:gap-6">
            <div className="flex items-start gap-4 rounded-lg bg-ink p-5 text-white sm:p-6">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-ink">
                <Play aria-hidden size={22} strokeWidth={1.75} className="translate-x-px" />
              </span>
              <div className="flex flex-col gap-1">
                <h3 className="heading-s m-0">{t.videoTitle}</h3>
                <p className="body m-0 text-white/75">{t.videoBody}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 rounded-lg bg-azulejo-100 p-5 sm:p-6">
              <span
                aria-hidden
                className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand text-[15px] font-semibold text-white"
              >
                {agent.initials}
              </span>
              <div className="flex flex-col gap-0.5">
                <h3 className="heading-s m-0">{t.agentTitle}</h3>
                <p className="body-s m-0 text-ink">
                  {tpl(t.agentBody, { name: agent.name })} {tpl(t.agentLangs, { langs: agent.languages.join(" · ") })}
                </p>
              </div>
            </div>
            <div className="ld-price">
              <h3 className="heading-s m-0">{t.priceTitle}</h3>
              <div className="ld-price__total">
                <span className="ld-price__amount">
                  {formatEUR(totalMonthly(apartment), lang)}
                  <span className="text-[15px] font-normal text-ink-muted">{dict.card.perMonth}</span>
                </span>
              </div>
              <ul className="ld-price__list">
                <li className="ld-price__row">
                  <span>{t.priceRent}</span>
                  <span>{formatEUR(apartment.price.rent, lang)}</span>
                </li>
                <li className="ld-price__row">
                  <span>{t.priceBills}</span>
                  <span>{formatEUR(apartment.price.bills, lang)}</span>
                </li>
                <li className="ld-price__row">
                  <span>{t.priceInternet}</span>
                  <span>{formatEUR(apartment.price.internet, lang)}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- How it works: one colored tile per step ---------- */
const STEP_TONES = [
  { tile: "bg-azulejo-100", badge: "bg-brand text-white", icon: Search },
  { tile: "bg-telha-100", badge: "bg-telha text-white", icon: Video },
  { tile: "bg-electrico-100", badge: "bg-ink text-[var(--electrico-400)]", icon: FileCheck },
  { tile: "bg-success-100", badge: "bg-success text-white", icon: KeyRound },
];

export function Steps({ dict }: { dict: Dictionary }) {
  const t = dict.steps;
  return (
    <section id="how" aria-labelledby="how-title" className="container-ld py-14 lg:py-24">
      <SectionHead id="how-title" overline={t.overline} title={t.title} className="mb-8 lg:mb-12" />
      <ol className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4">
        {t.items.map((s, i) => {
          const tone = STEP_TONES[i % STEP_TONES.length];
          const Icon = tone.icon;
          return (
          <li key={s.title} className={`flex flex-col gap-3 rounded-lg p-5 sm:p-7 ${tone.tile}`}>
            <div className="flex items-center justify-between">
              <span className={`grid h-12 w-12 place-items-center rounded-full ${tone.badge}`}>
                <Icon aria-hidden size={22} strokeWidth={1.75} />
              </span>
              <span className="text-[44px] font-light leading-none tracking-[-0.03em] text-ink/25 tabular-nums">0{i + 1}</span>
            </div>
            <h3 className="heading-m m-0 sm:mt-4">{s.title}</h3>
            <p className="body m-0 text-ink-muted">{s.body}</p>
          </li>
          );
        })}
      </ol>
    </section>
  );
}

/* ---------- AI assistant → real agent ---------- */
export function Assistant({ dict, agent }: { dict: Dictionary; agent: Agent }) {
  const t = dict.assistant;
  return (
    <section id="assistant" aria-labelledby="assistant-title" className="container-ld pb-14 lg:pb-24">
      <div className="grid grid-cols-1 items-center gap-8 rounded-xl bg-azulejo-900 p-6 text-white sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-16">
        <div className="flex flex-col gap-6 lg:col-span-6">
          <p className="overline m-0 inline-flex items-center gap-2 uppercase text-[var(--electrico-100)]">
            <Sparkles aria-hidden size={14} strokeWidth={1.75} />
            {t.overline}
          </p>
          <h2 id="assistant-title" className="display-l m-0 text-balance">
            {t.title}
          </h2>
          <p className="body-l m-0 text-pretty text-white/80">{t.body}</p>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {t.points.map((p) => (
              <li key={p} className="flex items-start gap-3 text-[15px] leading-6">
                <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/12">
                  <Check aria-hidden size={14} strokeWidth={2} />
                </span>
                {p}
              </li>
            ))}
          </ul>
          <p className="body-s m-0 text-white/70">{t.honesty}</p>
          <div>
            <AssistantTrigger className="ld-btn bg-white text-ink hover:bg-[var(--calcario-100)]">
              {t.cta}
              <ArrowRight aria-hidden strokeWidth={1.75} />
            </AssistantTrigger>
          </div>
        </div>

        {/* Chat preview */}
        <div className="flex flex-col gap-4 rounded-lg bg-bg p-4 text-ink shadow-float sm:p-6 lg:col-span-6" aria-label={t.chatTitle}>
          <div className="flex items-center justify-between border-b border-line pb-4">
            <span className="heading-s">{t.chatTitle}</span>
            <span className="rounded-full bg-surface-sunk px-2.5 py-1 text-[11px] font-bold tracking-[0.08em] text-ink-muted">
              {t.aiTag}
            </span>
          </div>
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {t.msgs.map((m, i) => (
              <li
                key={i}
                className={`max-w-[85%] rounded-lg px-4 py-3 text-[14px] leading-[21px] ${
                  m.from === "ai" ? "self-start rounded-bl-sm bg-surface shadow-card" : "self-end rounded-br-sm bg-ink text-white"
                }`}
              >
                {m.text}
              </li>
            ))}
          </ol>
          <div className="flex flex-col gap-3 rounded-lg border border-[var(--azulejo-100)] bg-azulejo-100/60 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand text-[13px] font-semibold text-white">
                {agent.initials}
              </span>
              <div className="flex flex-col">
                <span className="text-[14px] font-semibold text-brand">
                  <UserRound aria-hidden size={14} strokeWidth={1.75} className="mr-1 inline align-[-2px]" />
                  {tpl(t.handoff, { name: agent.name })}
                </span>
                <span className="text-[13px] text-ink-muted">{tpl(t.handoffBody, { name: agent.name })}</span>
              </div>
            </div>
            <p className="label m-0 pt-1">{t.checklist}</p>
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {t.docs.map((d) => (
                <li key={d.label} className="flex items-center justify-between gap-3 text-[14px]">
                  <span>{d.label}</span>
                  <span className={`ld-status ld-status--${d.status}`}>
                    {d.status === "approved" ? (
                      <Check aria-hidden strokeWidth={2} />
                    ) : (
                      <CircleAlert aria-hidden strokeWidth={2} />
                    )}
                    {d.statusText}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- FAQ ---------- */
export function Faq({ lang, dict, asPage = false }: { lang: Locale; dict: Dictionary; asPage?: boolean }) {
  const Heading = asPage ? "h1" : "h2";
  const t = dict.faq;
  return (
    <section aria-labelledby="faq-title" className="container-ld grid grid-cols-1 gap-8 pb-14 lg:grid-cols-12 lg:gap-12 lg:pb-24">
      <div className="flex flex-col gap-3 lg:col-span-4">
        <Heading id="faq-title" className="display-l m-0 text-balance">
          {t.title}
        </Heading>
        <p className="body-l m-0 text-ink-muted">{t.body}</p>
        <div className="mt-6 flex flex-col gap-3 rounded-lg bg-telha-100 p-6">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-telha text-white">
            <MessageCircle aria-hidden size={20} strokeWidth={1.75} />
          </span>
          <h3 className="heading-s m-0">{t.helpTitle}</h3>
          <p className="body-s m-0 text-ink">{t.helpBody}</p>
          <Link href={`/${lang}/contact`} className="ld-btn ld-btn--sm ld-btn--primary self-start">{t.helpCta}</Link>
        </div>
      </div>
      <div className="ld-accordion flex flex-col gap-3 lg:col-span-8">
        {t.items.map((item, i) => (
          <details key={item.q} open={i === 0}>
            <summary>{item.q}</summary>
            <p className="body-l m-0 px-4 pb-5 text-ink-muted sm:px-6 sm:pb-6 sm:pl-[58px]">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/* ---------- Closing CTA ---------- */
export function CtaBand({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const t = dict.cta;
  return (
    <section aria-labelledby="cta-title" className="container-ld pb-6">
      <div className="grid min-h-[380px] overflow-hidden rounded-xl lg:min-h-[440px]">
        <div className="relative">
          <Image src="/placeholder/cta.webp" alt="" fill loading="lazy" sizes="(min-width: 1024px) 1360px, 100vw" className="object-cover object-[center_40%]" />
          <div aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(27,29,31,0.62)_0%,rgba(27,29,31,0.2)_70%)]" />
          <div className="relative flex h-full max-w-[600px] flex-col justify-center gap-5 p-6 text-white sm:p-10 lg:p-16">
            <h2 id="cta-title" className="m-0 text-[clamp(2rem,1.4rem+2.4vw,3.25rem)] font-light leading-[1.12] tracking-[-0.02em] text-balance">
              {t.title}
            </h2>
            <p className="body-l m-0 text-white/85">{t.body}</p>
            <div className="flex flex-wrap gap-3">
              <Link href={`/${lang}/apartments`} className="ld-btn ld-btn--highlight">
                {t.primary}
                <ArrowRight aria-hidden strokeWidth={1.75} />
              </Link>
              <Link href={`/${lang}/contact`} className="ld-btn bg-glass text-ink backdrop-blur-md">
                {t.secondary}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------- Footer: from the sea (calçada «Mar Largo») to the street (placas) ---------- */
export function SiteFooter({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const t = dict.footer;
  const col = "flex flex-col gap-3 text-[14px]";
  const link = "text-ink no-underline hover:underline underline-offset-4";
  return (
    <footer className="mt-6">
      {/* The sea you crossed: Rossio's wave pavement. Decorative; the sentence sits on a solid plaque. */}
      <div className="ld-calcada relative grid h-[180px] place-items-center px-4 sm:h-[220px] sm:px-6">
        <p className="m-0 max-w-[560px] rounded-lg bg-bg px-5 py-4 text-balance text-center text-[18px] font-light leading-[26px] sm:px-8 sm:py-5 sm:text-[22px] sm:leading-[30px] tracking-[-0.01em] text-ink shadow-float">
          {t.seaLine}
        </p>
      </div>

      {/* Solid ground */}
      <div className="border-t-4 border-ink bg-bg">
        <div className="container-ld pb-24 pt-12 lg:pb-10 lg:pt-16">
          <div className="grid grid-cols-2 gap-8 border-b border-line pb-12 lg:grid-cols-12">
            <div className="col-span-2 flex flex-col gap-4 lg:col-span-4">
              <span className="text-[64px] lg:text-[88px] font-semibold leading-none tracking-[-0.04em]">Landed</span>
              <p className="body-l m-0 max-w-[340px] text-ink-muted">{t.tagline}</p>
            </div>

            <nav aria-label={t.citiesLabel} className="col-span-2 flex flex-col gap-4 lg:col-span-4">
              <span className="label text-ink-muted">{t.citiesLabel}</span>
              <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0">
                <li>
                  <Link className="ld-placa w-full" href={`/${lang}/apartments?city=lisboa`}>
                    <span className="place-name text-[24px]">Lisboa</span>
                  </Link>
                </li>
                <li>
                  <Link className="ld-placa w-full" href={`/${lang}/apartments?city=porto`}>
                    <span className="place-name text-[24px]">Porto</span>
                  </Link>
                </li>
                <li>
                  <span className="ld-placa ld-placa--soon w-full">
                    <span className="place-name text-[20px]">Madrid</span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em]">{t.soon}</span>
                  </span>
                </li>
                <li>
                  <span className="ld-placa ld-placa--soon w-full">
                    <span className="place-name text-[20px]">Berlin</span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em]">{t.soon}</span>
                  </span>
                </li>
              </ul>
            </nav>

            <nav aria-label={t.company} className={`lg:col-span-2 ${col}`}>
              <span className="label text-ink-muted">{t.company}</span>
              <Link className={link} href={`/${lang}#how`}>{t.links.how}</Link>
              <Link className={link} href={`/${lang}/owners`}>{t.links.owners}</Link>
              <Link className={link} href={`/${lang}/careers`}>{t.links.careers}</Link>
            </nav>
            <nav aria-label={t.help} className={`lg:col-span-2 ${col}`}>
              <span className="label text-ink-muted">{t.help}</span>
              <Link className={link} href={`/${lang}/faq`}>{t.links.faq}</Link>
              <Link className={link} href={`/${lang}/contact`}>{t.links.contact}</Link>
              <Link className={link} href={`/${lang}/privacy`}>{t.links.privacy}</Link>
              <Link className={link} href={`/${lang}/terms`}>{t.links.terms}</Link>
            </nav>
          </div>
          <div className="flex flex-wrap justify-between gap-4 pt-6 text-[13px] text-ink-muted">
            <span>{t.rights}</span>
            <span>
              {t.calcadaNote} · {t.photos}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Owners band ---------- */
export function OwnersBand({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const t = dict.ownersBand;
  return (
    <section aria-labelledby="owners-band-title" className="container-ld pb-14 lg:pb-24">
      <div className="grid grid-cols-1 overflow-hidden rounded-xl bg-telha-100 lg:grid-cols-12">
        <div className="flex flex-col justify-center gap-5 p-6 sm:p-10 lg:col-span-7 lg:p-16">
          <p className="overline m-0 uppercase text-telha">{t.overline}</p>
          <h2 id="owners-band-title" className="display-l m-0 text-balance">
            {t.title}
          </h2>
          <p className="body-l m-0 max-w-[520px] text-pretty text-ink-muted">{t.body}</p>
          <div>
            <Link href={`/${lang}/owners`} className="ld-btn ld-btn--primary">
              {t.cta}
              <ArrowRight aria-hidden strokeWidth={1.75} />
            </Link>
          </div>
        </div>
        <div className="relative min-h-[240px] lg:col-span-5 lg:min-h-[380px]">
          <Image src="/placeholder/hood-3.webp" alt="" fill loading="lazy" sizes="(min-width: 1024px) 560px, 100vw" className="object-cover" />
        </div>
      </div>
    </section>
  );
}
