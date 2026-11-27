"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Check, Compass, List, Map as MapIcon, Maximize2, SlidersHorizontal, TrainFront, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Apartment, Category, City, CityId, Neighborhood, Office } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { formatEUR } from "@/lib/format";
import {
  BUDGET,
  COMMUTE_STEPS,
  anchorPoint,
  relaxations,
  search,
  toSearchParams,
  type Filters,
  type Relax,
  type SortKey,
} from "@/lib/search/filters";
import { tpl } from "@/lib/tpl";
import { PropertyCard } from "@/components/ui/property-card";
import { HomesMap } from "./homes-map";
import { PlaceField, type PlaceHit, type Selected } from "./place-field";
import { useCommute } from "./use-commute";
import { SearchAlertButton } from "./search-alert";

type Labels = Dictionary["homes"];
const PRICE_STEPS = [800, 1000, 1200, 1500, 2000];
const PAGE = 6; // homes per "page" in the list

/**
 * Homes page. Two separate ways in, never mixed:
 * - "By neighborhood": photo cards, pick one (or all), no commute anywhere
 * - "Near my work or uni": one place + max trip, homes sorted by real travel time
 * Below either: map (left, sticky) + homes (right), a few at a time.
 */
type Mode = "hood" | "place";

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
  // An old link may carry both; the place wins and the neighborhood is dropped
  const [f, setF] = useState<Filters>(() => (initial.to ? { ...initial, hoods: [] } : initial));
  const [mode, setMode] = useState<Mode>(initial.to ? "place" : "hood");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [view, setView] = useState<"list" | "map">("list"); // phones only
  const [expanded, setExpanded] = useState(false); // big map dialog
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (expanded) dialogRef.current?.showModal();
  }, [expanded]);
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

  const results = search(apartments, f, offices, times);
  const relax = results.length === 0 ? relaxations(apartments, f, offices, 0, times) : [];

  // A few homes at a time: the list stays short and the map shows them all.
  const resultsKey = `${f.city}|${results.map((r) => r.a.id).join(",")}`;
  const [paging, setPaging] = useState({ key: resultsKey, limit: PAGE });
  const limit = paging.key === resultsKey ? paging.limit : PAGE;
  const visible = results.slice(0, limit);
  const preview = view === "map" || expanded ? (results.find((r) => r.a.id === activeId) ?? null) : null;
  const expandButton = (
    <button
      type="button"
      onClick={() => {
        setActiveId(null);
        setExpanded(true);
      }}
      className="ld-press absolute right-4 top-4 z-10 hidden h-11 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-semibold text-ink shadow-float lg:flex"
    >
      <Maximize2 aria-hidden size={16} strokeWidth={1.75} />
      {t.expandMap}
    </button>
  );

  const anchorOffice = cityOffices.find((o) => o.id === f.to);
  const selected: Selected =
    f.to === "pin" && f.pin
      ? { name: f.label ?? t.pinName, kind: "pin" }
      : anchorOffice
        ? { name: shortName(anchorOffice.label[lang]), kind: anchorOffice.kind }
        : null;

  // ---------- Actions ----------
  const changeMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    setPicking(false);
    // Switching clears what the other mode had set, so the two never combine
    update(next === "hood" ? { to: null, pin: null, label: null, mins: null } : { hoods: [] });
    refit();
    if (next === "place") requestAnimationFrame(() => document.getElementById("place-input")?.focus());
  };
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
    });
    refit();
  };
  const selectHood = (id: string | null) => {
    update({ hoods: id ? [id] : [] });
    refit();
  };
  const switchView = (next: "list" | "map") => {
    setView(next);
    setActiveId(null);
    if (next === "map") refit(); // the map was hidden, frame the results again
    requestAnimationFrame(() => document.getElementById("results")?.scrollIntoView({ block: "start" }));
  };
  /** Desktop: jump to the card. Phones (map view): preview the home over the map. */
  const pinClick = (id: string) => {
    if (window.matchMedia("(width < 1024px)").matches) setActiveId(id);
    else focusCard(id);
  };
  const focusCard = (id: string) => {
    setActiveId(id);
    // A pin can point to a home that is not listed yet: open enough pages to show it
    const i = results.findIndex((r) => r.a.id === id);
    if (i >= limit) setPaging({ key: resultsKey, limit: Math.ceil((i + 1) / PAGE) * PAGE });
    requestAnimationFrame(() => document.getElementById(`home-${id}`)?.scrollIntoView({ block: "nearest" }));
  };

  /** Floating card over the map for the home whose pin was tapped. */
  const renderPreview = (r: (typeof results)[number]) => (
    <Link
      key={r.a.id}
      href={`/${lang}/apartments/${r.a.slug}`}
      className="ld-rise absolute inset-x-3 bottom-16 z-10 flex max-w-[440px] items-center gap-3 rounded-lg bg-surface p-2 pr-4 text-ink no-underline shadow-float"
    >
      <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-md bg-surface-sunk">
        <Image src={r.a.image} alt="" fill sizes="96px" className="object-cover" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="place-name text-[15px] text-telha">{hoodName(r.a.neighborhoodId)}</span>
        <span className="truncate text-[15px] font-semibold">{r.a.title[lang]}</span>
        <span className="flex items-center gap-2 text-[14px]">
          <strong className="tabular-nums">{formatEUR(totalMonthly(r.a), lang)}</strong>
          {commuteBadge(r.minutes) && (
            <span className="flex items-center gap-1 text-[13px] font-semibold text-brand">
              <TrainFront aria-hidden size={13} strokeWidth={2} />
              {commuteBadge(r.minutes)!.short}
            </span>
          )}
        </span>
      </span>
    </Link>
  );

  /** Badge on each card photo: "12 min" (real) or "≈ 14 min" (estimate). */
  const commuteBadge = (minutes: number | null) => {
    if (!anchor || !selected) return undefined;
    const place = selected.name;
    if (times) {
      return minutes === null
        ? { short: t.badgeFar, full: `${t.commuteFar} · ${place}` }
        : {
            short: tpl(t.minutes, { n: minutes }),
            full: `${tpl(t.commuteLive, { n: minutes })} · ${place}`,
          };
    }
    return minutes === null
      ? undefined
      : {
          short: `≈ ${tpl(t.minutes, { n: minutes })}`,
          full: tpl(t.commute, { n: minutes, place }),
        };
  };

  // ---------- Neighborhoods: a fixed order, nothing about commute ----------
  const hoodRows = cityHoods.map((n) => ({
    n,
    homes: cityHomes.filter((a) => a.neighborhoodId === n.id),
  }));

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
        <h1 id="homes-title" className="m-0 mb-5 text-[clamp(2rem,1.5rem+2vw,2.5rem)] font-light leading-[1.05] tracking-[-0.025em]">
          {t.titleBefore} <span className="place-name text-[1.12em] text-telha">{city.name}</span>
        </h1>

        <div className="flex flex-wrap items-center gap-3 rounded-[32px] bg-azulejo-100 p-2 lg:pr-3">
          <div className="flex gap-1 rounded-full bg-surface/70 p-1" role="group" aria-label={t.cityGroup}>
            {cities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => changeCity(c.id)}
                aria-pressed={c.id === f.city}
                className={`ld-press place-name h-10 rounded-full px-4 text-[18px] ${
                  c.id === f.city ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:text-ink"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="flex gap-1 rounded-full max-sm:w-full bg-surface/70 p-1" role="group" aria-label={t.modeGroup}>
            {(
              [
                ["hood", t.modeHood, Compass],
                ["place", t.modePlace, TrainFront],
              ] as const
            ).map(([m, label, Icon]) => (
              <button
                key={m}
                type="button"
                onClick={() => changeMode(m)}
                aria-pressed={mode === m}
                className={`ld-press flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold max-sm:flex-1 sm:px-4 sm:text-[15px] ${
                  mode === m ? "bg-ink text-white shadow-card" : "text-ink-muted hover:text-ink"
                }`}
              >
                <Icon aria-hidden size={17} strokeWidth={1.75} className="max-sm:hidden" />
                {label}
              </button>
            ))}
          </div>

          {mode === "place" ? (
            <div key="place" className="ld-rise min-w-0 basis-full sm:min-w-[300px] sm:basis-auto sm:flex-1">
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
          ) : (
            <span aria-hidden className="flex-1" />
          )}

          {mode === "place" && anchor && (
            <div
              className="ld-rise flex items-center gap-0.5 rounded-full bg-surface p-1 shadow-card"
              role="radiogroup"
              aria-label={t.commuteGroup}
            >
              <span aria-hidden className="pl-3 pr-1.5 text-[13px] font-semibold text-azulejo-900">
                {t.maxTrip}
              </span>
              {[...COMMUTE_STEPS, null].map((n) => (
                <label
                  key={n ?? "any"}
                  className="ld-press cursor-pointer rounded-full px-3 py-2 text-[14px] font-medium text-ink-muted hover:text-ink has-[:checked]:bg-brand has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]"
                >
                  <input
                    type="radio"
                    name="mins"
                    className="sr-only"
                    checked={f.mins === n}
                    onChange={() => update({ mins: n })}
                  />
                  {n ? tpl(t.minutes, { n }) : <span aria-hidden>∞</span>}
                  {!n && <span className="sr-only">{t.anyTime}</span>}
                </label>
              ))}
            </div>
          )}

        </div>

        {/* Quick filters: the common ones are always visible, one tap each */}
        <div className="relative mt-3 flex items-center gap-2 max-sm:-mx-4 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-2 max-sm:[scrollbar-width:none] sm:flex-wrap [&>*]:shrink-0" role="group" aria-label={t.quickFilters}>
          <label htmlFor="quick-price" className="sr-only">
            {t.price}
          </label>
          <select
            id="quick-price"
            className={`ld-field__control ld-field__control--sm ld-select-pill ${f.max ? "ld-select-pill--on" : ""}`}
            value={f.max ?? ""}
            onChange={(e) => update({ max: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">{t.priceAny}</option>
            {[...new Set([...PRICE_STEPS, ...(f.max ? [f.max] : [])])]
              .sort((x, y) => x - y)
              .map((v) => (
                <option key={v} value={v}>
                  {tpl(t.priceUpTo, { amount: formatEUR(v, lang) })}
                </option>
              ))}
          </select>

          <div
            className="flex items-center gap-1 rounded-full bg-surface p-1 shadow-card"
            role="group"
            aria-label={t.bedrooms}
          >
            <span aria-hidden className="pl-3 pr-1 text-[13px] font-semibold text-ink-muted">
              {t.bedrooms}
            </span>
            {t.beds.map((label, n) => (
              <label
                key={label}
                className="ld-press grid h-10 min-w-10 cursor-pointer place-items-center rounded-full px-3 text-[14px] font-medium text-ink-muted hover:text-ink has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[var(--focus)]"
              >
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

          <label className="ld-chip ld-chip--check h-12 bg-surface shadow-card">
            <input type="checkbox" className="sr-only" checked={f.pets} onChange={(e) => update({ pets: e.target.checked })} />
            {t.pets}
          </label>

          <FilterPanel
            summary={filterCount ? tpl(t.filtersCount, { n: filterCount }) : t.moreFilters}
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
                    style={{
                      height: `${Math.max(6, (n / binMax) * 100)}%`,
                      opacity: n ? 1 : 0.5,
                    }}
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
                        update({
                          beds: e.target.checked ? [...f.beds, n].sort() : f.beds.filter((b) => b !== n),
                        })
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
                  <input
                    type="checkbox"
                    className="sr-only"
                    checked={f.pets}
                    onChange={(e) => update({ pets: e.target.checked })}
                  />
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
                          update({
                            cats: e.target.checked ? [...f.cats, c.id] : f.cats.filter((x) => x !== c.id),
                          })
                        }
                      />
                      {c.name[lang]}
                    </label>
                  ))}
              </div>
            </FilterGroup>
          </FilterPanel>

          {filterCount > 0 && (
            <button
              type="button"
              className="px-2 text-[14px] font-medium text-ink-muted underline underline-offset-4 hover:text-ink"
              onClick={() => update({ max: null, beds: [], from: null, pets: false, cats: [] })}
            >
              {t.clearAll}
            </button>
          )}
          <span aria-hidden className="flex-1" />

          <label htmlFor="sort" className="sr-only">
            {t.sortedBy}
          </label>
          <select
            id="sort"
            className="ld-field__control ld-field__control--sm ld-select-pill"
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

      {/* ---------- 2. Neighborhoods (only in "by neighborhood") ---------- */}
      {mode === "hood" && (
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
                  <span className="text-[17px] font-semibold leading-tight">
                    {tpl(t.allHoods, { city: city.name })}
                  </span>
                  <span className="text-[13px] opacity-80">{tpl(t.hoodHomesShort, { n: cityHomes.length })}</span>
                </span>
              </button>
            </li>
            {hoodRows.map(({ n, homes }) => {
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
                    <span
                      aria-hidden
                      className="absolute inset-0 bg-[linear-gradient(180deg,rgba(27,29,31,0.05)_30%,rgba(27,29,31,0.75)_100%)]"
                    />
                    {on && (
                      <span
                        aria-hidden
                        className="ld-pop-in absolute left-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-surface text-brand"
                      >
                        <Check size={15} strokeWidth={2.5} />
                      </span>
                    )}
                    <span className="absolute inset-x-3.5 bottom-3 flex flex-col gap-0.5 text-white">
                      <span className="place-name line-clamp-2 text-[22px] leading-[1.05]">{n.name}</span>
                      <span className="text-[12px] opacity-90">
                        {formatEUR(n.typicalT1, lang)} ·{" "}
                        {homes.length === 1 ? t.hoodHomesShortOne : tpl(t.hoodHomesShort, { n: homes.length })}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* ---------- 3. Homes (left) + map (right). On phones: one at a time ---------- */}
      <div
        id="results"
        className="container-ld grid grid-cols-1 gap-8 pb-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]"
        style={{ scrollMarginTop: 8 }}
      >
        <div className={`min-w-0 ${view === "map" ? "max-lg:hidden" : ""}`}>
          {/* Selected neighborhood gets its own cover */}
          {mode === "hood" && hood && (
            <header key={hood.id} className="ld-rise relative mb-8 h-[220px] lg:h-[240px] overflow-hidden rounded-xl">
              <Image src={hood.image} alt="" fill sizes="(min-width: 1440px) 740px, (min-width: 1024px) 52vw, 100vw" className="object-cover" />
              <span
                aria-hidden
                className="absolute inset-0 bg-[linear-gradient(90deg,rgba(27,29,31,0.75)_0%,rgba(27,29,31,0.2)_75%)]"
              />
              <div className="absolute inset-0 flex flex-col justify-end gap-3 p-7 text-white">
                <h2 className="place-name m-0 text-[40px] lg:text-[56px] leading-none">{hood.name}</h2>
                <p className="m-0 max-w-[460px] text-[16px] leading-6">{hood.vibe[lang]}</p>
                <ul className="m-0 flex list-none flex-wrap gap-2 p-0 text-[13px] font-semibold">
                  <li className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-md">
                    {t.hoodTypical} · {formatEUR(hood.typicalT1, lang)}
                  </li>
                  <li className="rounded-full bg-white/20 px-3 py-1 backdrop-blur-md">{resultsText}</li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => selectHood(null)}
                className="ld-press absolute right-4 top-4 flex items-center gap-1.5 rounded-full bg-surface px-3 py-2 text-[13px] font-semibold text-ink shadow-card"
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
                  {tpl(times ? t.sortedLive : t.sortedEstimate, {
                    place: selected.name,
                  })}
                </>
              )}
            </p>
            <SearchAlertButton
              lang={lang}
              labels={t}
              label={[
                  city.name,
                  selected?.name,
                  f.max ? tpl(t.priceUpTo, { amount: formatEUR(f.max, lang) }) : null,
                  f.beds.length ? f.beds.map((b) => t.beds[b]).join("/") : null,
                  f.pets ? t.pets : null,
                  f.hoods.length ? f.hoods.map(hoodName).join(", ") : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              filters={{ city: f.city, max: f.max, beds: f.beds, pets: f.pets, hoods: f.hoods, to: f.to, mins: f.mins, pin: f.pin }}
            />
            {liveState === "loading" && (
              <span className="flex items-center gap-2 text-[13px] text-ink-muted" role="status">
                <progress
                  aria-hidden
                  className="ld-spinner"
                  style={
                    {
                      "--size": "16px",
                      "--thickness": "2px",
                    } as React.CSSProperties
                  }
                />
                {t.liveLoading}
              </span>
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
              <ul className="m-0 grid list-none grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-10 p-0">
                {visible.map(({ a, minutes }, i) => (
                  <li
                    key={a.id}
                    id={`home-${a.id}`}
                    onMouseEnter={() => setActiveId(a.id)}
                    onMouseLeave={() => setActiveId(null)}
                    onFocus={() => setActiveId(a.id)}
                    className={`ld-rise rounded-xl transition-shadow ${activeId === a.id ? "ring-2 ring-brand ring-offset-8 ring-offset-bg" : ""}`}
                    style={
                      {
                        scrollMarginTop: 16,
                        "--i": i % PAGE,
                      } as React.CSSProperties
                    }
                  >
                    <PropertyCard
                      apartment={a}
                      lang={lang}
                      labels={card}
                      place={hoodName(a.neighborhoodId)}
                      href={`/${lang}/apartments/${a.slug}`}
                      commute={commuteBadge(minutes)}
                      sizes="(min-width: 1440px) 380px, (min-width: 1024px) 24vw, (min-width: 640px) 50vw, 100vw"
                    />
                  </li>
                ))}
              </ul>
              {results.length > PAGE && (
                <div className="mt-12 flex flex-col items-center gap-3">
                  <p className="m-0 text-[13px] text-ink-muted">
                    {tpl(t.showing, {
                      shown: visible.length,
                      total: results.length,
                    })}
                  </p>
                  <span aria-hidden className="h-1 w-48 overflow-hidden rounded-full bg-[var(--calcario-200)]">
                    <span
                      className="block h-full rounded-full bg-ink"
                      style={{
                        width: `${(visible.length / results.length) * 100}%`,
                      }}
                    />
                  </span>
                  {visible.length < results.length && (
                    <button
                      type="button"
                      className="ld-btn ld-btn--secondary mt-2"
                      onClick={() => setPaging({ key: resultsKey, limit: limit + PAGE })}
                    >
                      {tpl(t.showMore, {
                        n: Math.min(PAGE, results.length - visible.length),
                      })}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Map column stretches to the list's height; the card inside is sticky and never taller than either */}
        <div className={`lg:min-h-[520px] lg:[contain:size] ${view === "list" ? "max-lg:hidden" : ""}`}>
        <div className="relative h-[calc(100dvh-96px)] min-h-[420px] overflow-hidden rounded-xl shadow-card lg:sticky lg:top-4 lg:h-[calc(100dvh-32px)] lg:max-h-full lg:min-h-0">
          <HomesMap
            lang={lang}
            city={city}
            anchor={anchor}
            anchorIsPin={f.to === "pin"}
            canPick={mode === "place"}
            mins={f.mins}
            results={results}
            activeId={activeId}
            onActive={setActiveId}
            onPinClick={pinClick}
            picking={picking}
            onPickingChange={setPicking}
            onPick={pick}
            fitKey={fitKey}
            area={area}
            estimateArea={liveState === "off"}
            hoods={
              mode === "hood"
                ? cityHoods.map((n) => ({
                    id: n.id,
                    name: n.name,
                    center: n.center,
                  }))
                : []
            }
            selectedHood={hood?.id ?? null}
            onHood={(id) => selectHood(hood?.id === id ? null : id)}
            labels={{ ...t, mapNote: times ? t.mapNoteLive : t.mapNote }}
          />
          {expandButton}
          {view === "map" && preview && <div className="lg:hidden">{renderPreview(preview)}</div>}
        </div>
        </div>
      </div>

      {/* Big map: a native modal dialog with room to move around */}
      {expanded && (
        <dialog
          ref={dialogRef}
          className="ld-map-dialog"
          aria-label={t.mapLabel}
          {...({ closedby: "any" } as object)}
          onClose={() => {
            setExpanded(false);
            setActiveId(null);
          }}
        >
          <div className="relative h-full w-full">
              <HomesMap
                lang={lang}
                city={city}
                anchor={anchor}
                anchorIsPin={f.to === "pin"}
                canPick={mode === "place"}
                mins={f.mins}
                results={results}
                activeId={activeId}
                onActive={setActiveId}
                onPinClick={setActiveId}
                picking={picking}
                onPickingChange={setPicking}
                onPick={pick}
                fitKey={fitKey + 1}
                area={area}
                estimateArea={liveState === "off"}
                hoods={
                  mode === "hood"
                    ? cityHoods.map((n) => ({
                        id: n.id,
                        name: n.name,
                        center: n.center,
                      }))
                    : []
                }
                selectedHood={hood?.id ?? null}
                onHood={(id) => selectHood(hood?.id === id ? null : id)}
                labels={{ ...t, mapNote: times ? t.mapNoteLive : t.mapNote }}
              />
            <form method="dialog" className="absolute right-4 top-4 z-10">
              <button type="submit" autoFocus className="ld-press flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-[14px] font-semibold text-ink shadow-float">
                <X aria-hidden size={18} strokeWidth={1.75} />
                {t.closeMap}
              </button>
            </form>
            {preview && renderPreview(preview)}
          </div>
        </dialog>
      )}

      {/* Phones: one button to flip between the list and the map */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 flex justify-center lg:hidden">
      <button
        type="button"
        data-view-toggle
        onClick={() => switchView(view === "list" ? "map" : "list")}
        className="ld-btn ld-btn--primary pointer-events-auto shadow-float"
      >
        {view === "list" ? <MapIcon aria-hidden strokeWidth={1.75} /> : <List aria-hidden strokeWidth={1.75} />}
        {view === "list" ? t.showMap : t.showList}
      </button>
      </div>
    </>
  );
}

/* ---------- Pieces ---------- */

function FilterGroup({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 border-b border-line p-0 pb-5 last:border-b-0 last:pb-0">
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
      <button
        type="button"
        popoverTarget={id}
        className="ld-filter-btn h-12 bg-surface shadow-card"
        data-active={active}
      >
        <SlidersHorizontal aria-hidden size={17} strokeWidth={1.75} />
        {summary}
      </button>
      <div
        id={id}
        popover="auto"
        role="dialog"
        aria-labelledby={headingId}
        className="ld-filter-pop ld-filter-pop--wide"
      >
        <div className="flex items-center justify-between">
          <h2 id={headingId} className="m-0 text-[18px] font-semibold">
            {labels.filters}
          </h2>
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            aria-label={labels.done}
            className="ld-press grid h-9 w-9 place-items-center rounded-full hover:bg-surface-sunk"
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
          <button
            type="button"
            popoverTarget={id}
            popoverTargetAction="hide"
            className="ld-btn ld-btn--sm ld-btn--primary"
          >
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
