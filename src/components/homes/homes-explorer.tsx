"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Image from "next/image";
import { Check, Compass, MapPinned, SlidersHorizontal, TrainFront, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Apartment, Category, City, CityId, Neighborhood, Office } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { commuteMinutes, formatEUR } from "@/lib/format";
import {
  BUDGET, COMMUTE_STEPS, anchorPoint, relaxations, search, toSearchParams, type Filters, type Relax, type SortKey,
} from "@/lib/search/filters";
import { tpl } from "@/lib/tpl";
import { PropertyCard } from "@/components/ui/property-card";
import { HomesMap } from "./homes-map";
import { PlaceField, type PlaceHit, type Selected } from "./place-field";
import { useCommute } from "./use-commute";

type Labels = Dictionary["homes"];
const PAGE = 6; // homes per "page" in the list

/**
 * Homes page, three layers only:
 * 1. one search bar (city · where you spend your days · max trip · filters · sort)
 * 2. neighborhoods as photo cards: the main way to explore
 * 3. map (left, sticky) + homes (right), a few at a time
 */
export function HomesExplorer({
  lang,
  initial,
  labels: t,
  card,
  cities,
  offices,
  neighborhoods,
  categories,
  apartments,
}: {
  lang: Locale;
  initial: Filters;
  labels: Labels;
  card: Dictionary["card"];
  cities: City[];
  offices: Office[];
  neighborhoods: Neighborhood[];
  categories: Category[];
  apartments: Apartment[];
}) {
  const [f, setF] = useState(initial);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [fitKey, setFitKey] = useState(1); // frame the results on load and on demand
  const update = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));
  const refit = () => setFitKey((k) => k + 1);

  // Keep the URL in sync (shareable searches, back button). No server round-trip.
  useEffect(() => {
    const qs = toSearchParams(f).toString();
    if (`?${qs}` !== window.location.search) {
      window.history.replaceState(null, "", `${window.location.pathname}?${qs}${window.location.hash}`);
    }
  }, [f]);

  // The explorer streams in after the shell, so the browser may miss a #hash target on load.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
  }, []);

  const city = cities.find((c) => c.id === f.city)!;
  const cityOffices = offices.filter((o) => o.cityId === f.city);
  const cityHoods = neighborhoods.filter((n) => n.cityId === f.city);
  const cityHomes = apartments.filter((a) => a.cityId === f.city);
  const anchor = anchorPoint(f, offices);
  const shortName = (name: string) => name.replace(/\s*\(.*\)$/, "");
  const hoodName = (id: string) => neighborhoods.find((n) => n.id === id)?.name ?? "";
  const hood = f.hoods.length === 1 ? (cityHoods.find((n) => n.id === f.hoods[0]) ?? null) : null;

  // ---------- Real public-transport times (TravelTime via /api/commute) ----------
  const { times, area, state: liveState } = useCommute(f.city, anchor, f.mins);
  const minutesTo = (a: Apartment) =>
    !anchor ? null : times ? (times[a.id] ?? null) : commuteMinutes(a.location, anchor);

  const results = search(apartments, f, offices, times);
  const relax = results.length === 0 ? relaxations(apartments, f, offices, 0, times) : [];

  // A few homes at a time: the list stays short and the map shows them all.
  const resultsKey = `${f.city}|${results.map((r) => r.a.id).join(",")}`;
  const [paging, setPaging] = useState({ key: resultsKey, limit: PAGE });
  const limit = paging.key === resultsKey ? paging.limit : PAGE;
  const visible = results.slice(0, limit);

  const anchorOffice = cityOffices.find((o) => o.id === f.to);
  const selected: Selected =
    f.to === "pin" && f.pin
      ? { name: f.label ?? t.pinName, kind: "pin" }
      : anchorOffice
        ? { name: shortName(anchorOffice.label[lang]), kind: anchorOffice.kind }
        : null;

  // ---------- Actions ----------
  const changeCity = (id: CityId) => {
    if (id === f.city) return;
    setPicking(false);
    update({ city: id, to: null, pin: null, label: null, hoods: [] });
    refit();
  };
  const choosePlace = (id: string) => {
    setPicking(false);
    update({ to: id, pin: null, label: null, mins: f.mins ?? 25 });
    refit();
  };
  const clearPlace = () => {
    setPicking(false);
    update({ to: null, pin: null, label: null, mins: null });
  };
  const pick = (point: [number, number]) => {
    setPicking(false);
    update({ to: "pin", pin: point, label: null, mins: f.mins ?? 25 });
  };
  const chooseAddress = (p: PlaceHit) => {
    setPicking(false);
    // An address in the other city switches the city too
    const dist = (c: City) => Math.hypot(c.center[0] - p.location[0], c.center[1] - p.location[1]);
    const nearest = [...cities].sort((x, y) => dist(x) - dist(y))[0];
    update({
      city: nearest.id,
      to: "pin",
      pin: p.location,
      label: p.name,
      mins: f.mins ?? 25,
      ...(nearest.id !== f.city ? { hoods: [] } : {}),
    });
    refit();
  };
  const selectHood = (id: string | null) => {
    update({ hoods: id ? [id] : [] });
    refit();
  };
  const focusPlaceField = () => {
    const input = document.getElementById("place-input");
    input?.scrollIntoView({ block: "center" });
    input?.focus({ preventScroll: true });
  };
  const focusCard = (id: string) => {
    setActiveId(id);
    // A pin can point to a home that is not listed yet: open enough pages to show it
    const i = results.findIndex((r) => r.a.id === id);
    if (i >= limit) setPaging({ key: resultsKey, limit: Math.ceil((i + 1) / PAGE) * PAGE });
    requestAnimationFrame(() => document.getElementById(`home-${id}`)?.scrollIntoView({ block: "nearest" }));
  };

  /** Badge on each card photo: "12 min" (real) or "≈ 14 min" (estimate). */
  const commuteBadge = (minutes: number | null) => {
    if (!anchor || !selected) return undefined;
    const place = selected.name;
    if (times) {
      return minutes === null
        ? { short: t.badgeFar, full: `${t.commuteFar} · ${place}` }
        : { short: tpl(t.minutes, { n: minutes }), full: `${tpl(t.commuteLive, { n: minutes })} · ${place}` };
    }
    return minutes === null
      ? undefined
      : { short: `≈ ${tpl(t.minutes, { n: minutes })}`, full: tpl(t.commute, { n: minutes, place }) };
  };
  const minsLabel = (m: number) => `${times ? "" : "≈ "}${tpl(t.minutes, { n: m })}`;

  // ---------- Neighborhoods: closest to the person's place first ----------
  const hoodRows = cityHoods
    .map((n) => {
      const homes = cityHomes.filter((a) => a.neighborhoodId === n.id);
      const hoodTimes = homes.map(minutesTo).filter((m): m is number => m !== null);
      const toPlace = !anchor
        ? null
        : times
          ? hoodTimes.length
            ? Math.min(...hoodTimes)
            : null
          : commuteMinutes(n.center, anchor);
      return { n, homes, toPlace };
    })
    .sort((x, y) => (anchor ? (x.toPlace ?? 999) - (y.toPlace ?? 999) : 0));
  const hoodRow = hood ? hoodRows.find((r) => r.n.id === hood.id) : undefined;

  // ---------- Filters summary ----------
  const filterCount =
    Number(f.max !== null) + Number(f.beds.length > 0) + Number(f.from !== null) + Number(f.pets) + f.cats.length;
  const resultsText = results.length === 1 ? t.resultsOne : tpl(t.results, { n: results.length });
  const bins = Array.from({ length: (BUDGET.max - BUDGET.min) / 100 }, (_, i) => BUDGET.min + i * 100);
  const binCounts = bins.map((b) => cityHomes.filter((a) => totalMonthly(a) >= b && totalMonthly(a) < b + 100).length);
  const binMax = Math.max(1, ...binCounts);
  const priceValue = f.max ?? BUDGET.max;

  return (
    <>
      {/* ---------- 1. One search bar ---------- */}
      <section className="container-ld pb-6 pt-2" aria-labelledby="homes-title">
        <h1 id="homes-title" className="m-0 mb-5 text-[40px] font-light leading-[1.05] tracking-[-0.025em]">
          {t.titleBefore} <span className="place-name text-[1.12em] text-telha">{city.name}</span>
        </h1>

        <div className="flex flex-wrap items-center gap-3 rounded-[32px] bg-azulejo-100 p-2 pr-3">
          <div className="flex gap-1 rounded-full bg-surface/70 p-1" role="group" aria-label={t.cityGroup}>
            {cities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => changeCity(c.id)}
                aria-pressed={c.id === f.city}
                className={`place-name h-10 rounded-full px-4 text-[18px] transition-colors ${
                  c.id === f.city ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:text-ink"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="min-w-[300px] flex-1">
            <PlaceField
              inputId="place-input"
              lang={lang}
              city={f.city}
              offices={cityOffices}
              labels={t}
              selected={selected}
              onOffice={choosePlace}
              onAddress={chooseAddress}
              onClear={clearPlace}
              onPin={() => setPicking(true)}
              compact
            />
          </div>

          {anchor && (
            <div className="flex items-center gap-0.5 rounded-full bg-surface p-1 shadow-card" role="radiogroup" aria-label={t.commuteGroup}>
              <span aria-hidden className="pl-3 pr-1.5 text-[13px] font-semibold text-azulejo-900">
                {t.maxTrip}
              </span>
              {[...COMMUTE_STEPS, null].map((n) => (
                <label
                  key={n ?? "any"}
                  className="cursor-pointer rounded-full px-3 py-2 text-[14px] font-medium text-ink-muted transition-colors hover:text-ink has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]"
                >
                  <input type="radio" name="mins" className="sr-only" checked={f.mins === n} onChange={() => update({ mins: n })} />
                  {n ? tpl(t.minutes, { n }) : <span aria-hidden>∞</span>}
                  {!n && <span className="sr-only">{t.anyTime}</span>}
                </label>
              ))}
            </div>
          )}

          <FilterPanel
            summary={filterCount ? tpl(t.filtersCount, { n: filterCount }) : t.filters}
            active={filterCount > 0}
            labels={t}
            resultsLabel={results.length === 1 ? t.showResultsOne : tpl(t.showResults, { n: results.length })}
            onClear={() => update({ max: null, beds: [], from: null, pets: false, cats: [] })}
          >
            <FilterGroup title={t.price} hint={t.priceHelp}>
              <div className="flex h-14 items-end gap-[3px]" aria-hidden>
                {binCounts.map((n, i) => (
                  <span
                    key={bins[i]}
                    className={`flex-1 rounded-t-[3px] ${bins[i] <= priceValue ? "bg-brand" : "bg-[var(--calcario-200)]"}`}
                    style={{ height: `${Math.max(6, (n / binMax) * 100)}%`, opacity: n ? 1 : 0.5 }}
                  />
                ))}
              </div>
              <label className="sr-only" htmlFor="f-price">
                {t.price}
              </label>
              <input
                id="f-price"
                type="range"
                min={BUDGET.min}
                max={BUDGET.max}
                step={BUDGET.step}
                value={priceValue}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  update({ max: v >= BUDGET.max ? null : v });
                }}
                aria-valuetext={f.max ? formatEUR(f.max, lang) : t.priceAny}
                className="ld-range"
                style={{ "--control-value": priceValue } as React.CSSProperties}
              />
              <p className="m-0 text-[17px] font-semibold tabular-nums">
                {f.max ? tpl(t.priceUpTo, { amount: formatEUR(f.max, lang) }) : t.priceAny}
              </p>
            </FilterGroup>

            <FilterGroup title={t.bedrooms}>
              <div className="flex flex-wrap gap-2">
                {t.beds.map((label, n) => (
                  <label key={label} className="ld-chip ld-chip--check min-w-[56px] justify-center">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={f.beds.includes(n)}
                      onChange={(e) =>
                        update({ beds: e.target.checked ? [...f.beds, n].sort() : f.beds.filter((b) => b !== n) })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </FilterGroup>

            <FilterGroup title={t.moveIn} hint={t.moveInHelp}>
              <input
                id="f-from"
                type="date"
                aria-label={t.moveIn}
                className="ld-field__control"
                value={f.from ?? ""}
                onChange={(e) => update({ from: e.target.value || null })}
              />
            </FilterGroup>

            <FilterGroup title={t.goodFor}>
              <div className="flex flex-wrap gap-2">
                <label className="ld-chip ld-chip--check">
                  <input type="checkbox" className="sr-only" checked={f.pets} onChange={(e) => update({ pets: e.target.checked })} />
                  {t.pets}
                </label>
                {categories
                  .filter((c) => c.id !== "pets")
                  .map((c) => (
                    <label key={c.id} className="ld-chip ld-chip--check">
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={f.cats.includes(c.id)}
                        onChange={(e) =>
                          update({ cats: e.target.checked ? [...f.cats, c.id] : f.cats.filter((x) => x !== c.id) })
                        }
                      />
                      {c.name[lang]}
                    </label>
                  ))}
              </div>
            </FilterGroup>
          </FilterPanel>

          <label htmlFor="sort" className="sr-only">
            {t.sortedBy}
          </label>
          <select
            id="sort"
            className="ld-field__control ld-field__control--sm h-12 rounded-full bg-surface shadow-card"
            value={f.sort}
            onChange={(e) => update({ sort: e.target.value as SortKey })}
          >
            <option value="best">{anchor ? t.sorts.bestAnchor : t.sorts.best}</option>
            <option value="price">{t.sorts.price}</option>
            <option value="available">{t.sorts.available}</option>
            <option value="visited">{t.sorts.visited}</option>
          </select>
        </div>
      </section>

      {/* ---------- 2. Neighborhoods: the main way to explore ---------- */}
      <nav id="barrios" aria-label={t.hoodsRail} className="container-ld pb-8" style={{ scrollMarginTop: 16 }}>
        <ul className="ld-rail m-0 grid list-none auto-cols-[minmax(180px,224px)] grid-flow-col gap-3 overflow-x-auto p-0 pb-2 pr-10 [mask-image:linear-gradient(90deg,#000_calc(100%-56px),transparent)]">
          <li>
            <button
              type="button"
              onClick={() => selectHood(null)}
              aria-pressed={!hood}
              className="ld-hood-card flex h-[150px] w-full flex-col justify-between bg-ink p-4 text-left text-white"
            >
              <Compass aria-hidden size={26} strokeWidth={1.5} />
              <span className="flex flex-col gap-1">
                <span className="text-[17px] font-semibold leading-tight">{tpl(t.allHoods, { city: city.name })}</span>
                <span className="text-[13px] opacity-80">{tpl(t.hoodHomesShort, { n: cityHomes.length })}</span>
              </span>
            </button>
          </li>
          {hoodRows.map(({ n, homes, toPlace }, i) => {
            const on = hood?.id === n.id;
            return (
              <li key={n.id} id={`hood-${n.id}`}>
                <button
                  type="button"
                  onClick={() => selectHood(on ? null : n.id)}
                  aria-pressed={on}
                  className="ld-hood-card relative block h-[150px] w-full text-left"
                >
                  <Image src={n.image} alt="" fill sizes="224px" className="object-cover" />
                  <span aria-hidden className="absolute inset-0 bg-[linear-gradient(180deg,rgba(27,29,31,0.05)_30%,rgba(27,29,31,0.75)_100%)]" />
                  {toPlace !== null && (
                    <span
                      className={`absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full px-2 py-1 text-[12px] font-bold shadow-card ${
                        i === 0 ? "bg-brand text-white" : "bg-surface text-ink"
                      }`}
                    >
                      <TrainFront aria-hidden size={12} strokeWidth={2} />
                      {minsLabel(toPlace)}
                    </span>
                  )}
                  {on && (
                    <span aria-hidden className="absolute left-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-surface text-brand">
                      <Check size={15} strokeWidth={2.5} />
                    </span>
                  )}
                  <span className="absolute inset-x-3.5 bottom-3 flex flex-col gap-0.5 text-white">
                    <span className="place-name line-clamp-2 text-[22px] leading-[1.05]">{n.name}</span>
                    <span className="text-[12px] opacity-90">
                      {formatEUR(n.typicalT1, lang)} · {homes.length === 1 ? t.hoodHomesShortOne : tpl(t.hoodHomesShort, { n: homes.length })}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* ---------- 3. Map (left) + homes (right) ---------- */}
      <div id="results" className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] border-t border-line">
        <div className="sticky top-0 h-dvh self-start">
          <HomesMap
            lang={lang}
            city={city}
            anchor={anchor}
            anchorIsPin={f.to === "pin"}
            mins={f.mins}
            results={results}
            activeId={activeId}
            onActive={setActiveId}
            onPinClick={focusCard}
            picking={picking}
            onPickingChange={setPicking}
            onPick={pick}
            fitKey={fitKey}
            area={area}
            estimateArea={liveState === "off"}
            hoods={cityHoods.map((n) => ({ id: n.id, name: n.name, center: n.center }))}
            selectedHood={hood?.id ?? null}
            onHood={(id) => selectHood(hood?.id === id ? null : id)}
            labels={{ ...t, mapNote: times ? t.mapNoteLive : t.mapNote }}
          />
        </div>

        <div className="min-h-dvh px-8 pb-16 pt-6">
          {/* Selected neighborhood gets its own cover */}
          {hood && hoodRow && (
            <header className="relative mb-8 h-[240px] overflow-hidden rounded-xl">
              <Image src={hood.image} alt="" fill sizes="(min-width: 1440px) 760px, 54vw" className="object-cover" />
              <span aria-hidden className="absolute inset-0 bg-[linear-gradient(90deg,rgba(27,29,31,0.75)_0%,rgba(27,29,31,0.2)_75%)]" />
              <div className="absolute inset-0 flex flex-col justify-end gap-3 p-7 text-white">
                <h2 className="place-name m-0 text-[56px] leading-none">{hood.name}</h2>
                <p className="m-0 max-w-[460px] text-[16px] leading-6">{hood.vibe[lang]}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[13px] font-semibold">
                  <li className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-md">
                    {t.hoodTypical} · {formatEUR(hood.typicalT1, lang)}
                  </li>
                  <li className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-md">{resultsText}</li>
                  {hoodRow.toPlace !== null && selected && (
                    <li className="flex items-center gap-1.5 rounded-full bg-brand px-3 py-1">
                      <TrainFront aria-hidden size={13} strokeWidth={2} />
                      {minsLabel(hoodRow.toPlace)} · {selected.name}
                    </li>
                  )}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => selectHood(null)}
                className="absolute right-4 top-4 flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 text-[13px] font-semibold text-ink shadow-card"
              >
                <X aria-hidden size={15} strokeWidth={2} />
                {t.clearHood}
              </button>
            </header>
          )}

          {/* One quiet line: how many, sorted how */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 flex items-center gap-2 text-[14px] text-ink-muted" aria-live="polite">
              <strong className="text-[16px] font-semibold text-ink">{resultsText}</strong>
              {anchor && selected && (
                <>
                  <span aria-hidden>·</span>
                  <TrainFront aria-hidden size={15} strokeWidth={1.75} className="text-brand" />
                  {tpl(times ? t.sortedLive : t.sortedEstimate, { place: selected.name })}
                </>
              )}
            </p>
            {liveState === "loading" && (
              <span className="flex items-center gap-2 text-[13px] text-ink-muted" role="status">
                <progress aria-hidden className="ld-spinner" style={{ "--size": "16px", "--thickness": "2px" } as React.CSSProperties} />
                {t.liveLoading}
              </span>
            )}
            {!anchor && (
              <button
                type="button"
                onClick={focusPlaceField}
                title={t.addPlaceHint}
                className="flex items-center gap-2 text-[14px] font-semibold text-brand underline-offset-4 hover:underline"
              >
                <MapPinned aria-hidden size={16} strokeWidth={1.75} />
                {t.addPlaceCta}
              </button>
            )}
          </div>

          {results.length === 0 ? (
            <div className="flex max-w-[520px] flex-col gap-4 rounded-xl bg-surface-sunk p-8">
              <h2 className="m-0 text-[22px] font-semibold">{t.noneTitle}</h2>
              {relax.length > 0 && (
                <>
                  <p className="body-m m-0 text-ink-muted">{t.noneBody}</p>
                  <div className="flex flex-wrap gap-2">
                    {relax.map((r) => (
                      <button
                        key={r.kind}
                        type="button"
                        className="ld-chip"
                        onClick={() => {
                          update(relaxPatch(r));
                          refit();
                        }}
                      >
                        {relaxLabel(r, t, lang)}
                        <span className="rounded-full bg-success-100 px-2 text-[12px] font-bold text-success">
                          {tpl(t.relax.gain, { n: r.gain })}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <ul className="m-0 grid list-none grid-cols-2 gap-x-6 gap-y-10 p-0">
                {visible.map(({ a, minutes }) => (
                  <li
                    key={a.id}
                    id={`home-${a.id}`}
                    onMouseEnter={() => setActiveId(a.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(a.id)}
                    className={`rounded-xl transition-shadow ${activeId === a.id ? "ring-2 ring-brand ring-offset-8 ring-offset-bg" : ""}`}
                    style={{ scrollMarginTop: 16 }}
                  >
                    <PropertyCard
                      apartment={a}
                      lang={lang}
                      labels={card}
                      place={hoodName(a.neighborhoodId)}
                      href={`/${lang}/apartments/${a.slug}`}
                      commute={commuteBadge(minutes)}
                      sizes="(min-width: 1440px) 380px, 26vw"
                    />
                  </li>
                ))}
              </ul>
              {results.length > PAGE && (
                <div className="mt-12 flex flex-col items-center gap-3">
                  <p className="m-0 text-[13px] text-ink-muted">{tpl(t.showing, { shown: visible.length, total: results.length })}</p>
                  <span aria-hidden className="h-1 w-48 overflow-hidden rounded-full bg-[var(--calcario-200)]">
                    <span className="block h-full rounded-full bg-ink" style={{ width: `${(visible.length / results.length) * 100}%` }} />
                  </span>
                  {visible.length < results.length && (
                    <button
                      type="button"
                      className="ld-btn ld-btn--secondary mt-2"
                      onClick={() => setPaging({ key: resultsKey, limit: limit + PAGE })}
                    >
                      {tpl(t.showMore, { n: Math.min(PAGE, results.length - visible.length) })}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/* ---------- Pieces ---------- */

function FilterGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex flex-col gap-3 border-0 border-b border-line p-0 pb-5 last:border-b-0 last:pb-0">
      <legend className="mb-3 p-0 text-[15px] font-semibold">{title}</legend>
      {hint && <p className="body-s m-0 -mt-2 text-ink-muted">{hint}</p>}
      {children}
    </fieldset>
  );
}

/**
 * One "Filters" button for everything that is not place, time or neighborhood.
 * Popover API (top layer, light dismiss, Esc); anchored under the button where supported.
 */
function FilterPanel({
  summary,
  active,
  labels,
  resultsLabel,
  onClear,
  children,
}: {
  summary: string;
  active: boolean;
  labels: Labels;
  resultsLabel: string;
  onClear: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const headingId = `${id}-h`;
  return (
    <>
      <button type="button" popoverTarget={id} className="ld-filter-btn h-12 bg-surface shadow-card" data-active={active}>
        <SlidersHorizontal aria-hidden size={17} strokeWidth={1.75} />
        {summary}
      </button>
      <div id={id} popover="auto" role="dialog" aria-labelledby={headingId} className="ld-filter-pop ld-filter-pop--wide">
        <div className="flex items-center justify-between">
          <h2 id={headingId} className="m-0 text-[18px] font-semibold">
            {labels.filters}
          </h2>
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label={labels.done}
            className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-sunk"
          >
            <X aria-hidden size={18} strokeWidth={1.75} />
          </button>
        </div>
        <div className="flex max-h-[min(480px,calc(100dvh-380px))] flex-col gap-5 overflow-y-auto pr-1">{children}</div>
        <div className="flex items-center justify-between border-t border-line pt-4">
          <button
            type="button"
            className="text-[14px] font-medium text-ink-muted underline underline-offset-4 hover:text-ink disabled:no-underline disabled:opacity-50"
            onClick={onClear}
            disabled={!active}
          >
            {labels.clearAll}
          </button>
          <button type="button" popoverTarget={id} popoverTargetAction="hide" className="ld-btn ld-btn--sm ld-btn--primary">
            {resultsLabel}
          </button>
        </div>
      </div>
    </>
  );
}

function relaxPatch(r: Relax): Partial<Filters> {
  switch (r.kind) {
    case "mins":
      return { mins: r.value || null };
    case "max":
      return { max: r.value };
    case "beds":
      return { beds: [] };
    case "from":
      return { from: null };
    case "pets":
      return { pets: false };
    case "cats":
      return { cats: [] };
    case "hoods":
      return { hoods: [] };
  }
}

function relaxLabel(r: Relax, t: Labels, lang: Locale) {
  switch (r.kind) {
    case "mins":
      return r.value ? tpl(t.relax.mins, { n: r.value }) : t.relax.minsAny;
    case "max":
      return tpl(t.relax.max, { amount: formatEUR(r.value, lang) });
    default:
      return t.relax[r.kind];
  }
}
