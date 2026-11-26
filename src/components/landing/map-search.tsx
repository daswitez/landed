"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Briefcase, Clock } from "lucide-react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Locale } from "@/i18n/config";
import type { Apartment, City, CityId, Neighborhood, Office } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { commuteMinutes, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";

type Labels = {
  overline: string;
  title: string;
  body: string;
  office: string;
  maxCommute: string;
  minutes: string;
  budget: string;
  zones: string;
  allZones: string;
  results: string;
  resultsOne: string;
  none: string;
  commuteLabel: string;
  estimateNote: string;
  loading: string;
};

const COMMUTES = [15, 25, 35, 45];
const MAP_STYLE = "https://tiles.openfreemap.org/styles/positron";

/** Circle polygon used to sketch the reachable area around the office. */
function circle(center: [number, number], km: number, steps = 72) {
  const coords: [number, number][] = [];
  const latR = km / 110.574;
  const lngR = km / (111.32 * Math.cos((center[1] * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    coords.push([center[0] + lngR * Math.cos(t), center[1] + latR * Math.sin(t)]);
  }
  return {
    type: "Feature" as const,
    properties: {},
    geometry: { type: "Polygon" as const, coordinates: [coords] },
  };
}

function computeResults(
  apartments: Apartment[],
  cityId: CityId,
  officeLocation: [number, number],
  maxCommute: number,
  budget: number,
  zone: string,
) {
  return apartments
    .filter((a) => a.cityId === cityId)
    .map((a) => ({ a, minutes: commuteMinutes(a.location, officeLocation), total: totalMonthly(a) }))
    .filter((r) => r.minutes <= maxCommute && r.total <= budget && (zone === "all" || r.a.neighborhoodId === zone))
    .sort((x, y) => x.minutes - y.minutes);
}

export function MapSearch({
  lang,
  labels,
  perMonth,
  apartments,
  neighborhoods,
  offices,
  cities,
}: {
  lang: Locale;
  labels: Labels;
  perMonth: string;
  apartments: Apartment[];
  neighborhoods: Neighborhood[];
  offices: Office[];
  cities: City[];
}) {
  const [cityId, setCityId] = useState<CityId>("lisboa");
  const cityOffices = offices.filter((o) => o.cityId === cityId);
  const [officeId, setOfficeId] = useState(cityOffices[0].id);
  const [maxCommute, setMaxCommute] = useState(25);
  const [budget, setBudget] = useState(1500);
  const [zone, setZone] = useState("all");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const office = offices.find((o) => o.id === officeId) ?? cityOffices[0];
  const city = cities.find((c) => c.id === cityId)!;
  const zones = neighborhoods.filter((n) => n.cityId === cityId);
  const placeName = (id: string) => neighborhoods.find((n) => n.id === id)?.name ?? "";

  const results = computeResults(apartments, cityId, office.location, maxCommute, budget, zone);
  const resultsKey = results.map((r) => r.a.id).join(",");

  const mapEl = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map());
  const officeMarker = useRef<Marker | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);

  // Init map once
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !mapEl.current) return;
      // Worker is served from /public (copied on postinstall), see scripts/copy-maplibre-worker.mjs
      maplibre.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      lib.current = maplibre;
      const m = new maplibre.Map({
        container: mapEl.current,
        style: MAP_STYLE,
        center: city.center,
        zoom: city.zoom,
        attributionControl: { compact: true },
        cooperativeGestures: true,
      });
      m.on("error", (e) => console.error("[map]", e.error?.message ?? e));
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right");
      // style.load fires once the style is parsed (before every tile arrives), so the UI never waits on slow tiles
      m.once("style.load", () => {
        m.addSource("reach", { type: "geojson", data: circle(office.location, 1) });
        m.addLayer({ id: "reach-fill", type: "fill", source: "reach", paint: { "fill-color": "#1d4e9e", "fill-opacity": 0.07 } });
        m.addLayer({
          id: "reach-line",
          type: "line",
          source: "reach",
          paint: { "line-color": "#1d4e9e", "line-width": 1.5, "line-dasharray": [2, 2] },
        });
        setReady(true);
      });
      map.current = m;
    })();
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // City change → move camera, reset office and zone
  useEffect(() => {
    map.current?.flyTo({ center: city.center, zoom: city.zoom, duration: 900 });
  }, [city]);

  // Reach circle + office marker
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;
    const km = Math.max(0.5, (maxCommute - 6) / 3.4);
    (m.getSource("reach") as import("maplibre-gl").GeoJSONSource).setData(circle(office.location, km));
    officeMarker.current?.remove();
    const el = document.createElement("div");
    el.className = "ld-office-pin";
    el.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>';
    officeMarker.current = new maplibre.Marker({ element: el }).setLngLat(office.location).addTo(m);
  }, [ready, office, maxCommute]);

  // Price pins
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;
    markers.current.forEach(({ marker }) => marker.remove());
    markers.current.clear();
    for (const { a, total } of computeResults(apartments, cityId, office.location, maxCommute, budget, zone)) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "ld-pin";
      el.textContent = formatEUR(total, lang);
      el.setAttribute("aria-label", `${a.title[lang]} · ${formatEUR(total, lang)}`);
      el.addEventListener("mouseenter", () => setActiveId(a.id));
      el.addEventListener("mouseleave", () => setActiveId(null));
      el.addEventListener("click", () => {
        setActiveId(a.id);
        document.getElementById(`map-row-${a.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      });
      const marker = new maplibre.Marker({ element: el }).setLngLat(a.location).addTo(m);
      markers.current.set(a.id, { marker, el });
    }
  }, [ready, apartments, cityId, office, maxCommute, budget, zone, lang]);

  // Active pin highlight
  useEffect(() => {
    markers.current.forEach(({ el }, id) => {
      el.dataset.active = String(id === activeId);
      el.style.zIndex = id === activeId ? "2" : "1";
    });
  }, [activeId, resultsKey]);

  const changeCity = (id: CityId) => {
    setCityId(id);
    setOfficeId(offices.find((o) => o.cityId === id)!.id);
    setZone("all");
  };

  return (
    <section id="map" aria-labelledby="map-title" className="bg-surface-sunk py-24">
      <div className="container-ld">
        <div className="mb-10 flex max-w-[720px] flex-col gap-3">
          <p className="overline m-0 uppercase text-telha">{labels.overline}</p>
          <h2 id="map-title" className="display-l m-0 text-balance">
            {labels.title}
          </h2>
          <p className="body-l m-0 text-ink-muted">{labels.body}</p>
        </div>

        <div className="grid grid-cols-12 gap-6">
          {/* Controls + results */}
          <div className="col-span-4 flex h-[720px] flex-col gap-5 rounded-lg bg-surface p-6 shadow-card">
            <div className="flex gap-1 rounded-full bg-surface-sunk p-1" role="group" aria-label="City">
              {cities.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => changeCity(c.id)}
                  aria-pressed={c.id === cityId}
                  className={`place-name h-10 flex-1 rounded-full text-[19px] transition-colors ${
                    c.id === cityId ? "bg-surface text-ink shadow-card" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>

            <div className="ld-field">
              <label className="ld-field__label flex items-center gap-2" htmlFor="m-office">
                <Briefcase aria-hidden size={16} strokeWidth={1.75} />
                {labels.office}
              </label>
              <select id="m-office" className="ld-field__control" value={officeId} onChange={(e) => setOfficeId(e.target.value)}>
                {cityOffices.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label[lang]}
                  </option>
                ))}
              </select>
            </div>

            <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
              <legend className="ld-field__label mb-2 flex items-center gap-2">
                <Clock aria-hidden size={16} strokeWidth={1.75} />
                {labels.maxCommute}
              </legend>
              <div className="flex flex-wrap gap-2">
                {COMMUTES.map((n) => (
                  <label key={n} className="ld-chip ld-chip--check">
                    <input
                      type="radio"
                      name="commute"
                      className="sr-only"
                      checked={maxCommute === n}
                      onChange={() => setMaxCommute(n)}
                    />
                    {tpl(labels.minutes, { n })}
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="ld-field">
              <label className="ld-field__label flex justify-between" htmlFor="m-budget">
                <span>{labels.budget}</span>
                <span className="tabular-nums">{formatEUR(budget, lang)}</span>
              </label>
              <input
                id="m-budget"
                type="range"
                min={600}
                max={2200}
                step={50}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                aria-valuetext={formatEUR(budget, lang)}
                className="ld-range"
                style={{ "--control-value": budget } as React.CSSProperties}
              />
            </div>

            <div className="ld-field">
              <label className="ld-field__label" htmlFor="m-zone">
                {labels.zones}
              </label>
              <select id="m-zone" className="ld-field__control" value={zone} onChange={(e) => setZone(e.target.value)}>
                <option value="all">{labels.allZones}</option>
                {zones.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex min-h-0 flex-1 flex-col gap-2 border-t border-line pt-4">
              <p className="label m-0" aria-live="polite">
                {results.length === 1 ? labels.resultsOne : tpl(labels.results, { n: results.length })}
              </p>
              {results.length === 0 ? (
                <p className="body-s m-0 text-ink-muted">{labels.none}</p>
              ) : (
                <ul className="m-0 flex min-h-0 list-none flex-col gap-1 overflow-y-auto p-0 pr-1">
                  {results.map(({ a, minutes, total }) => (
                    <li key={a.id} id={`map-row-${a.id}`}>
                      <a
                        href={`/${lang}/apartments/${a.slug}`}
                        onMouseEnter={() => setActiveId(a.id)}
                        onMouseLeave={() => setActiveId(null)}
                        onFocus={() => setActiveId(a.id)}
                        className={`flex items-center gap-3 rounded-md p-2 text-ink no-underline transition-colors ${
                          activeId === a.id ? "bg-azulejo-100" : "hover:bg-surface-sunk"
                        }`}
                      >
                        <span className="relative h-14 w-[72px] shrink-0 overflow-hidden rounded-sm bg-surface-sunk">
                          <Image src={a.image} alt="" fill sizes="72px" className="object-cover" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-[14px] font-semibold">{a.title[lang]}</span>
                          <span className="place-name text-[15px] text-telha">{placeName(a.neighborhoodId)}</span>
                          <span className="text-[12px] text-ink-muted">{tpl(labels.commuteLabel, { n: minutes })}</span>
                        </span>
                        <span className="shrink-0 text-right text-[14px] font-bold tabular-nums">
                          {formatEUR(total, lang)}
                          <span className="block text-[11px] font-normal text-ink-muted">{perMonth}</span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Map */}
          <div className="relative col-span-8 h-[720px] overflow-hidden rounded-xl bg-[var(--calcario-200)]">
            {/* maplibre forces position:relative on its container, so size it with h/w, not inset */}
            <div ref={mapEl} className="h-full w-full" aria-label={labels.title} role="region" />
            {!ready && (
              <p className="absolute inset-0 m-0 grid place-items-center text-[14px] text-ink-muted">{labels.loading}</p>
            )}
            <div className="pointer-events-none absolute left-5 top-5 flex items-center gap-2 rounded-full bg-glass px-4 py-2 text-[13px] font-medium backdrop-blur-md">
              <span className="inline-block h-3 w-3 rounded-full bg-brand" aria-hidden />
              {office.label[lang]} · ≤ {tpl(labels.minutes, { n: maxCommute })}
            </div>
            <p className="absolute bottom-5 left-5 m-0 max-w-[420px] rounded-md bg-glass px-4 py-2 text-[12px] leading-[18px] text-ink-muted backdrop-blur-md">
              {labels.estimateNote}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
