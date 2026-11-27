import Image from "next/image";
import { ArrowRight, MapPin, ShieldCheck } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { cities, offices } from "@/lib/data/catalog";
import { formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { SiteHeader } from "./site-header";

const budgets = [900, 1200, 1500, 2000];
const chipValues = ["furnished", "pets", "studio", "1br", "2br"];

export function Hero({ lang, dict }: { lang: Locale; dict: Dictionary }) {
  const { hero, search } = dict;

  return (
    <section className="container-ld pt-3 lg:pt-5">
      <div className="relative flex flex-col gap-8 overflow-hidden rounded-xl bg-surface-sunk pb-3 lg:block lg:h-[860px] lg:pb-0">
        <Image
          src="/placeholder/hero-lisboa.webp"
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1440px) 1360px, 100vw"
          className="object-cover object-[72%_center] lg:object-[center_24%]"
        />
        {/* Soft wash over the sky so the headline always reads */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(180deg,rgba(251,249,245,0.94)_0%,rgba(251,249,245,0.78)_38%,rgba(251,249,245,0)_60%)] lg:bg-[linear-gradient(100deg,rgba(251,249,245,0.78)_0%,rgba(251,249,245,0.45)_38%,rgba(251,249,245,0)_62%)]"
        />

        <SiteHeader lang={lang} dict={dict} current="home" overlay />

        {/* Headline */}
        <div className="relative z-10 flex flex-col gap-5 px-5 lg:absolute lg:left-12 lg:top-[132px] lg:max-w-[700px] lg:gap-6 lg:px-0">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {hero.cities.map((c) => (
              <li key={c} className="ld-chip ld-chip--glass cursor-default">
                <MapPin aria-hidden size={14} strokeWidth={1.75} />
                {c}
              </li>
            ))}
          </ul>
          <h1 className="m-0 text-balance text-[clamp(2.5rem,1.5rem+4.2vw,4.75rem)] font-light leading-[1.02] tracking-[-0.025em] text-ink">
            {hero.titleBefore}{" "}
            <span className="place-name text-[1.13em] text-telha">Lisboa</span>
            {hero.titleAfter}
          </h1>
          <p className="m-0 max-w-[480px] text-[16px] leading-[25px] text-ink lg:text-[17px] lg:leading-[27px]">{hero.aside}</p>
          <span className="ld-verified self-start">
            <ShieldCheck aria-hidden strokeWidth={1.75} />
            {hero.verified}
          </span>
        </div>

        {/* Phones: leave a window onto the photo between the headline and the search */}
        <div aria-hidden className="h-[180px] sm:h-[260px] lg:hidden" />

        {/* Search panel */}
        <form
          action={`/${lang}/apartments`}
          method="get"
          className="ld-search relative z-10 mx-3 lg:absolute lg:inset-x-8 lg:bottom-8 lg:mx-0"
          aria-labelledby="search-title"
        >
          <div className="flex flex-col items-start gap-3 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
            <h2 id="search-title" className="ld-search__title">
              {search.title}
            </h2>
            <div className="ld-search__filters max-lg:-mx-4 max-lg:w-[calc(100%+2rem)] max-lg:flex-nowrap max-lg:overflow-x-auto max-lg:px-4 max-lg:pb-1 max-lg:[scrollbar-width:none]" role="group" aria-label={search.filters}>
              {search.chips.map((c, i) => (
                <label key={c} className="ld-chip ld-chip--check shrink-0">
                  <input
                    type="checkbox"
                    name="f"
                    value={chipValues[i]}
                    defaultChecked={i === 0}
                    className="sr-only"
                  />
                  {c}
                </label>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[1fr_1fr_1.1fr_1.5fr_auto]">
            <div className="ld-field">
              <label className="ld-field__label" htmlFor="s-city">
                {search.city}
              </label>
              <select id="s-city" name="city" className="ld-field__control" defaultValue="lisboa">
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="ld-field">
              <label className="ld-field__label" htmlFor="s-date">
                {search.moveIn}
              </label>
              <input id="s-date" name="from" type="date" className="ld-field__control" defaultValue="2027-03-01" />
            </div>
            <div className="ld-field col-span-2 sm:col-span-1">
              <label className="ld-field__label" htmlFor="s-budget">
                {search.budget}
              </label>
              <select id="s-budget" name="max" className="ld-field__control" defaultValue="1500">
                <option value="">{search.budgetAny}</option>
                {budgets.map((b) => (
                  <option key={b} value={b}>
                    {tpl(search.budgetUpTo, { amount: formatEUR(b, lang) })}
                  </option>
                ))}
              </select>
            </div>
            <div className="ld-field col-span-2 lg:col-span-1">
              <label className="ld-field__label" htmlFor="s-commute">
                {search.commute}
              </label>
              <select id="s-commute" name="to" className="ld-field__control" defaultValue="">
                <option value="">{search.commutePlaceholder}</option>
                {cities.map((c) => (
                  <optgroup key={c.id} label={c.name}>
                    {offices
                      .filter((o) => o.cityId === c.id)
                      .map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label[lang]}
                        </option>
                      ))}
                  </optgroup>
                ))}
              </select>
            </div>
            <button type="submit" className="ld-btn ld-btn--highlight col-span-2 w-full lg:col-span-1 lg:w-auto lg:min-w-[180px]">
              {search.submit}
              <ArrowRight aria-hidden strokeWidth={1.75} />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
