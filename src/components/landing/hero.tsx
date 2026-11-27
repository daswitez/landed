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
    <section className="container-ld pt-5">
      <div className="relative h-[860px] overflow-hidden rounded-xl bg-surface-sunk">
        <Image
          src="/placeholder/hero-lisboa.jpg"
          alt=""
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 1440px) 1360px, 100vw"
          className="object-cover object-[center_24%]"
        />
        {/* Soft wash over the sky so the headline always reads */}
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(100deg,rgba(251,249,245,0.78)_0%,rgba(251,249,245,0.45)_38%,rgba(251,249,245,0)_62%)]"
        />

        <SiteHeader lang={lang} dict={dict} current="home" overlay />

        {/* Headline */}
        <div className="absolute left-12 top-[132px] z-10 flex max-w-[700px] flex-col gap-6">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {hero.cities.map((c) => (
              <li key={c} className="ld-chip ld-chip--glass cursor-default">
                <MapPin aria-hidden size={14} strokeWidth={1.75} />
                {c}
              </li>
            ))}
          </ul>
          <h1 className="m-0 text-balance text-[76px] font-light leading-[1.02] tracking-[-0.025em] text-ink">
            {hero.titleBefore}{" "}
            <span className="place-name text-[86px] text-telha">Lisboa</span>
            {hero.titleAfter}
          </h1>
          <p className="m-0 max-w-[480px] text-[17px] leading-[27px] text-ink">{hero.aside}</p>
          <span className="ld-verified self-start">
            <ShieldCheck aria-hidden strokeWidth={1.75} />
            {hero.verified}
          </span>
        </div>

        {/* Search panel */}
        <form
          action={`/${lang}/apartments`}
          method="get"
          className="ld-search absolute inset-x-8 bottom-8 z-10"
          aria-labelledby="search-title"
        >
          <div className="flex items-center justify-between gap-4">
            <h2 id="search-title" className="ld-search__title">
              {search.title}
            </h2>
            <div className="ld-search__filters" role="group" aria-label={search.filters}>
              {search.chips.map((c, i) => (
                <label key={c} className="ld-chip ld-chip--check">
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
          <div className="grid grid-cols-[1fr_1fr_1.1fr_1.5fr_auto] items-end gap-3">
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
            <div className="ld-field">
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
            <div className="ld-field">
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
            <button type="submit" className="ld-btn ld-btn--highlight min-w-[180px]">
              {search.submit}
              <ArrowRight aria-hidden strokeWidth={1.75} />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
