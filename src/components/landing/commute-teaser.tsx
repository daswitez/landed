"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MousePointerClick, Search, TrainFront } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Apartment, City, CityId, Neighborhood, Office } from "@/lib/data/types";
import { COMMUTE_STEPS, anchorPoint, search, toSearchParams, type Filters } from "@/lib/search/filters";
import { formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { HomesMap } from "@/components/homes/homes-map";
import { PlaceField, type PlaceHit, type Selected } from "@/components/homes/place-field";
import { useCommute } from "@/components/homes/use-commute";

const STEP_ICONS = [Search, TrainFront, MousePointerClick];

/**
 * Landing teaser for the commute search: mark a place (search, chip or click on the map),
 * see real public-transport times right here, then continue to /apartments with the same search.
 */
export function CommuteTeaser({
  lang,
  dict,
  cities,
  offices,
  apartments,
  neighborhoods,
}: {
  lang: Locale;
  dict: Dictionary;
  cities: City[];
  offices: Office[];
  apartments: Apartment[];
  neighborhoods: Neighborhood[];
}) {
  const t = dict.map;
  const h = dict.homes;
  const router = useRouter();
  const [f, setF] = useState<Filters>({
    city: "lisboa", to: null, pin: null, label: null, mins: 25,
    max: null, beds: [], from: null, pets: false, cats: [], hoods: [], sort: "best",
  });
  const [picking, setPicking] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [fitKey, setFitKey] = useState(1);
  const update = (patch: Partial<Filters>) => setF((prev) => ({ ...prev, ...patch }));

  const city = cities.find((c) => c.id === f.city)!;
  const cityOffices = offices.filter((o) => o.cityId === f.city);
  const anchor = anchorPoint(f, offices);
  const { times, area, state } = useCommute(f.city, anchor, f.mins);
  const results = search(apartments, f, offices, times);

  const office = cityOffices.find((o) => o.id === f.to);
  const selected: Selected =
    f.to === "pin" && f.pin
      ? { name: f.label ?? h.pinName, kind: "pin" }
      : office
        ? { name: office.label[lang].replace(/\s*\(.*\)$/, ""), kind: office.kind }
        : null;

  const href = `/${lang}/apartments?${toSearchParams(f)}`;
  const from = results.length ? Math.min(...results.map((r) => r.total)) : 0;
  const closest = results.filter((r) => r.minutes !== null).slice(0, 3);
  const hood = (id: string) => neighborhoods.find((n) => n.id === id)?.name ?? "";

  const changeCity = (id: CityId) => {
    setPicking(false);
    update({ city: id, to: null, pin: null, label: null });
    setFitKey((k) => k + 1);
  };
  const chooseAddress = (p: PlaceHit) => {
    const dist = (c: City) => Math.hypot(c.center[0] - p.location[0], c.center[1] - p.location[1]);
    const nearest = [...cities].sort((x, y) => dist(x) - dist(y))[0];
    setPicking(false);
    update({ city: nearest.id, to: "pin", pin: p.location, label: p.name });
    setFitKey((k) => k + 1);
  };

  return (
    <section id="map" aria-labelledby="map-title" className="bg-surface-sunk py-14 lg:py-24">
      <div className="container-ld grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
        {/* ---------- Left: explain + controls + result ---------- */}
        <div className="flex min-w-0 flex-col gap-7 lg:col-span-5">
          <div className="flex flex-col gap-3">
            <p className="overline m-0 uppercase text-telha">{t.overline}</p>
            <h2 id="map-title" className="display-l m-0 text-balance">
              {t.title}
            </h2>
            <p className="body-l m-0 text-ink-muted">{t.body}</p>
          </div>

          <ol className="m-0 flex list-none gap-2 p-0">
            {t.steps.map((label, i) => {
              const Icon = STEP_ICONS[i];
              return (
                <li key={label} className="flex min-w-0 flex-1 flex-col gap-2 rounded-lg bg-surface p-3 text-[13px] font-semibold leading-[18px]">
                  <span className="flex items-center gap-2 text-brand">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-[12px] font-bold text-white">{i + 1}</span>
                    <Icon aria-hidden size={16} strokeWidth={1.75} />
                  </span>
                  {label}
                </li>
              );
            })}
          </ol>

          <div className="flex flex-col gap-4 rounded-xl bg-azulejo-100 p-4 text-azulejo-900 sm:p-6">
            <div className="flex gap-1 self-start rounded-full bg-surface/70 p-1" role="group" aria-label={t.cityGroup}>
              {cities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => changeCity(c.id)}
                  aria-pressed={c.id === f.city}
                  className={`place-name h-9 rounded-full px-5 text-[17px] transition-colors ${
                    c.id === f.city ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
            <PlaceField
              lang={lang}
              city={f.city}
              offices={cityOffices}
              labels={h}
              selected={selected}
              onOffice={(id) => {
                setPicking(false);
                update({ to: id, pin: null, label: null });
                setFitKey((k) => k + 1);
              }}
              onAddress={chooseAddress}
              onClear={() => update({ to: null, pin: null, label: null })}
              onPin={() => setPicking(true)}
            />
            {anchor && (
              <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={h.commuteGroup}>
                {COMMUTE_STEPS.map((n) => (
                  <label key={n} className="ld-chip ld-chip--check">
                    <input type="radio" name="teaser-mins" className="sr-only" checked={f.mins === n} onChange={() => update({ mins: n })} />
                    ≤ {tpl(t.minutes, { n })}
                  </label>
                ))}
              </div>
            )}
          </div>

          {/* Result */}
          <div className="flex flex-col gap-4" aria-live="polite">
            {!anchor ? (
              <p className="body-m m-0 text-ink-muted">{t.prompt}</p>
            ) : results.length === 0 ? (
              <p className="body-m m-0 text-ink-muted">{t.none}</p>
            ) : (
              <>
                <div>
                  <p className="m-0 text-[22px] font-semibold leading-7 tracking-[-0.01em]">
                    {tpl(results.length === 1 ? t.summaryOne : t.summary, {
                      n: results.length,
                      mins: f.mins ?? 0,
                      place: selected?.name ?? "",
                    })}
                  </p>
                  <p className="m-0 mt-1 text-[14px] text-ink-muted">
                    {tpl(t.from, { amount: formatEUR(from, lang) })}
                    {state === "loading" ? ` · ${h.liveLoading}` : ""}
                  </p>
                </div>
                <ul className="m-0 flex list-none flex-col gap-1 p-0">
                  {closest.map(({ a, minutes, total }) => (
                    <li key={a.id}>
                      <Link
                        href={`/${lang}/apartments/${a.slug}`}
                        onMouseEnter={() => setActiveId(a.id)}
                        onMouseLeave={() => setActiveId(null)}
                        className={`flex items-center gap-3 rounded-md p-2 text-ink no-underline transition-colors ${
                          activeId === a.id ? "bg-surface" : "hover:bg-surface"
                        }`}
                      >
                        <span className="relative h-12 w-16 shrink-0 overflow-hidden rounded-sm bg-surface">
                          <Image src={a.image} alt="" fill sizes="64px" className="object-cover" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-[14px] font-semibold">{a.title[lang]}</span>
                          <span className="place-name text-[15px] text-telha">{hood(a.neighborhoodId)}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1 rounded-full bg-brand px-2.5 py-1 text-[12px] font-bold text-white">
                          <TrainFront aria-hidden size={13} strokeWidth={2} />
                          {times ? "" : "≈ "}
                          {tpl(t.minutes, { n: minutes ?? 0 })}
                        </span>
                        <span className="w-[70px] shrink-0 text-right text-[14px] font-bold tabular-nums">{formatEUR(total, lang)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <Link href={href} className="ld-btn ld-btn--primary self-start">
              {anchor && results.length
                ? results.length === 1
                  ? t.ctaOne
                  : tpl(t.cta, { n: results.length })
                : t.ctaAll}
              <ArrowRight aria-hidden strokeWidth={1.75} />
            </Link>
          </div>
        </div>

        {/* ---------- Right: the map is the input too ---------- */}
        <div className="h-[440px] overflow-hidden rounded-xl shadow-card sm:h-[540px] lg:col-span-7 lg:h-[760px]">
          <HomesMap
            lang={lang}
            city={city}
            anchor={anchor}
            anchorIsPin={f.to === "pin"}
            mins={f.mins}
            results={results}
            activeId={activeId}
            onActive={setActiveId}
            onPinClick={(id) => {
              const a = apartments.find((x) => x.id === id);
              if (a) router.push(`/${lang}/apartments/${a.slug}`);
            }}
            picking={picking}
            onPickingChange={setPicking}
            onPick={(point) => {
              setPicking(false);
              update({ to: "pin", pin: point, label: null });
            }}
            fitKey={fitKey}
            area={area}
            estimateArea={state === "off"}
            cooperative
            labels={{ ...h, ...t, mapNote: times ? t.mapNoteLive : t.mapNote, mapHintEmpty: h.mapHintEmpty, areaLegend: h.areaLegend }}
          />
        </div>
      </div>
    </section>
  );
}
