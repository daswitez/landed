"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, MousePointerClick, X } from "lucide-react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Locale } from "@/i18n/config";
import type { City } from "@/lib/data/types";
import type { Result } from "@/lib/search/filters";
import { formatEUR } from "@/lib/format";
import { MAP_STYLE, circle, reachKm } from "@/lib/geo";
import { tpl } from "@/lib/tpl";

type Labels = {
  mapLabel: string;
  mapNote: string;
  loading: string;
  pinHint: string;
  pinButton: string;
  pinCancel: string;
  mapHintEmpty: string;
  areaLegend: string;
};

const ICON_PLACE =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/><rect width="20" height="14" x="2" y="6" rx="2"/></svg>';
const ICON_PIN =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>';
const EMPTY = { type: "FeatureCollection" as const, features: [] };

/** Reachable area from the commute API (GeoJSON MultiPolygon feature). */
export type Area = {
  type: "Feature";
  properties: Record<string, never>;
  geometry: { type: "MultiPolygon"; coordinates: number[][][][] };
};

/**
 * Map half of the homes page: price pins for the results, the place the person
 * goes every day (or their own draggable pin) and the area reachable in time.
 */
export function HomesMap({
  lang,
  city,
  anchor,
  anchorIsPin,
  mins,
  results,
  activeId,
  onActive,
  onPinClick,
  picking,
  onPickingChange,
  onPick,
  fitKey,
  area,
  estimateArea,
  cooperative = false,
  canPick = true,
  hoods = [],
  selectedHood = null,
  onHood,
  labels,
}: {
  lang: Locale;
  city: City;
  anchor: [number, number] | null;
  anchorIsPin: boolean;
  mins: number | null;
  results: Result[];
  activeId: string | null;
  onActive: (id: string | null) => void;
  onPinClick: (id: string) => void;
  picking: boolean;
  onPickingChange: (on: boolean) => void;
  onPick: (point: [number, number]) => void;
  /** Changes when the camera should frame the current results (e.g. a neighborhood filter). */
  fitKey: number;
  /** Real reachable area; null while loading or when not available. */
  area: Area | null;
  /** Draw the straight-line circle instead (real times unavailable). */
  estimateArea: boolean;
  /** Require Ctrl/two fingers to zoom, so the page scrolls normally (landing). */
  cooperative?: boolean;
  /** Whether clicking the map can set the person's place (off when browsing by neighborhood). */
  canPick?: boolean;
  /** Neighborhood names drawn on the map; clicking one selects it. */
  hoods?: { id: string; name: string; center: [number, number] }[];
  selectedHood?: string | null;
  onHood?: (id: string) => void;
  labels: Labels;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const lib = useRef<typeof import("maplibre-gl") | null>(null);
  const pins = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map());
  const anchorMarker = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);

  // Latest callbacks for listeners registered once
  const cb = useRef({ onActive, onPinClick, onPick, onHood, picking, canPick, hasAnchor: Boolean(anchor) });
  useEffect(() => {
    cb.current = { onActive, onPinClick, onPick, onHood, picking, canPick, hasAnchor: Boolean(anchor) };
  });
  const hoodMarkers = useRef<Map<string, { marker: Marker; el: HTMLButtonElement }>>(new Map());

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    (async () => {
      const maplibre = await import("maplibre-gl");
      if (cancelled || !el.current) return;
      maplibre.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      lib.current = maplibre;
      const m = new maplibre.Map({
        container: el.current,
        style: MAP_STYLE,
        center: city.center,
        zoom: city.zoom,
        attributionControl: { compact: true },
        cooperativeGestures: cooperative,
      });
      m.on("error", (e) => console.error("[map]", e.error?.message ?? e));
      m.addControl(new maplibre.NavigationControl({ showCompass: false }), "bottom-right");
      m.on("click", (e) => {
        // Without a place yet, any click on the map sets it: the most direct way to say "here".
        if (!cb.current.canPick || (!cb.current.picking && cb.current.hasAnchor)) return;
        cb.current.onPick([e.lngLat.lng, e.lngLat.lat]);
      });
      m.once("style.load", () => {
        m.addSource("reach", { type: "geojson", data: EMPTY });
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
      // The map lives in a card that changes size (sticky column, list/map toggle on phones)
      ro = new ResizeObserver(() => m.resize());
      ro.observe(el.current);
    })();
    return () => {
      cancelled = true;
      ro?.disconnect();
      map.current?.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // City → camera
  useEffect(() => {
    map.current?.flyTo({ center: city.center, zoom: city.zoom, duration: 900 });
  }, [city]);

  // Picking mode → cursor
  useEffect(() => {
    const canvas = map.current?.getCanvas();
    if (canvas) canvas.style.cursor = canPick && (picking || !anchor) ? "crosshair" : "";
  }, [picking, ready, anchor, canPick]);

  // Anchor marker + reachable area
  const anchorKey = anchor?.join(",") ?? "";
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;
    anchorMarker.current?.remove();
    anchorMarker.current = null;
    const source = m.getSource("reach") as GeoJSONSource;
    if (!anchor) {
      source.setData(EMPTY);
      return;
    }
    source.setData(!mins ? EMPTY : area ? area : estimateArea ? circle(anchor, reachKm(mins)) : EMPTY);
    const node = document.createElement("div");
    node.className = anchorIsPin ? "ld-office-pin ld-office-pin--own" : "ld-office-pin";
    node.innerHTML = anchorIsPin ? ICON_PIN : ICON_PLACE;
    const marker = new maplibre.Marker({ element: node, draggable: anchorIsPin }).setLngLat(anchor).addTo(m);
    if (anchorIsPin) {
      marker.on("dragend", () => {
        const p = marker.getLngLat();
        cb.current.onPick([p.lng, p.lat]);
      });
    }
    anchorMarker.current = marker;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, anchorKey, anchorIsPin, mins, area, estimateArea]);

  // Neighborhood names (under the price pins)
  const hoodsKey = hoods.map((h) => h.id).join(",");
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;
    hoodMarkers.current.forEach(({ marker }) => marker.remove());
    hoodMarkers.current.clear();
    for (const h of hoods) {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "ld-hood-pin";
      node.textContent = h.name;
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        cb.current.onHood?.(h.id);
      });
      const marker = new maplibre.Marker({ element: node }).setLngLat(h.center).addTo(m);
      marker.getElement().style.zIndex = "0";
      hoodMarkers.current.set(h.id, { marker, el: node });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, hoodsKey]);
  useEffect(() => {
    hoodMarkers.current.forEach(({ el }, id) => {
      el.dataset.active = String(id === selectedHood);
      el.dataset.dim = String(Boolean(selectedHood) && id !== selectedHood);
    });
  }, [selectedHood, hoodsKey]);

  // Price pins
  const resultsKey = results.map((r) => r.a.id).join(",");
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre) return;
    pins.current.forEach(({ marker }) => marker.remove());
    pins.current.clear();
    for (const { a, total } of results) {
      const node = document.createElement("button");
      node.type = "button";
      node.className = "ld-pin";
      node.textContent = formatEUR(total, lang);
      node.setAttribute("aria-label", `${a.title[lang]} · ${formatEUR(total, lang)}`);
      node.addEventListener("mouseenter", () => cb.current.onActive(a.id));
      node.addEventListener("mouseleave", () => cb.current.onActive(null));
      node.addEventListener("click", (e) => {
        e.stopPropagation();
        cb.current.onPinClick(a.id);
      });
      const marker = new maplibre.Marker({ element: node }).setLngLat(a.location).addTo(m);
      pins.current.set(a.id, { marker, el: node });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, resultsKey, lang]);

  // Frame the results when asked (neighborhood filter, relaxations)
  useEffect(() => {
    const m = map.current;
    const maplibre = lib.current;
    if (!ready || !m || !maplibre || !fitKey || results.length === 0) return;
    const width = el.current?.clientWidth ?? 0;
    if (!width) return; // hidden (list view on phones): the next refit frames it
    const bounds = new maplibre.LngLatBounds();
    results.forEach((r) => bounds.extend(r.a.location));
    if (anchor) bounds.extend(anchor);
    // First frame jumps (no animation on load), later ones glide
    m.resize();
    m.fitBounds(bounds, { padding: Math.min(90, Math.round(width * 0.12)), maxZoom: anchor ? 14.5 : 13, duration: fitKey === 1 ? 0 : 800 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey]);

  // Highlight
  useEffect(() => {
    pins.current.forEach(({ el: node }, id) => {
      node.dataset.active = String(id === activeId);
      node.style.zIndex = id === activeId ? "2" : "1";
    });
  }, [activeId, resultsKey]);

  return (
    <div className="relative h-full w-full bg-[var(--calcario-200)]">
      {/* maplibre forces position:relative on its container, so size it with h/w, not inset */}
      <div ref={el} className="h-full w-full" role="region" aria-label={labels.mapLabel} />
      {!ready && (
        <p className="absolute inset-0 m-0 grid place-items-center text-[14px] text-ink-muted">{labels.loading}</p>
      )}

      {ready && canPick && !anchor && !picking && (
        <div className="pointer-events-none absolute inset-x-0 top-5 flex justify-center px-5">
          <p className="ld-rise m-0 flex items-center gap-2.5 rounded-full bg-ink px-5 py-3 text-[14px] font-medium text-white shadow-float">
            <MousePointerClick aria-hidden size={18} strokeWidth={1.75} />
            {labels.mapHintEmpty}
          </p>
        </div>
      )}

      <div className={`absolute left-5 top-5 flex flex-col items-start gap-2 ${!canPick || (!anchor && !picking) ? "hidden" : ""}`}>
        {picking ? (
          <div className="ld-rise flex items-center gap-3 rounded-full bg-ink py-2 pl-4 pr-2 text-[14px] text-white shadow-float" role="status">
            <MapPin aria-hidden size={16} strokeWidth={1.75} />
            {labels.pinHint}
            <button
              type="button"
              onClick={() => onPickingChange(false)}
              className="ld-press grid h-8 w-8 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25"
              aria-label={labels.pinCancel}
            >
              <X aria-hidden size={16} strokeWidth={1.75} />
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => onPickingChange(true)} className="ld-btn ld-btn--sm bg-surface text-ink shadow-card">
            <MapPin aria-hidden strokeWidth={1.75} />
            {labels.pinButton}
          </button>
        )}
      </div>

      <div className="absolute bottom-5 left-5 flex max-w-[400px] flex-col items-start gap-2">
        {anchor && mins && (area || estimateArea) && (
          <p className="m-0 flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-[13px] font-semibold text-azulejo-900 shadow-card">
            <span aria-hidden className="h-3.5 w-3.5 rounded-[4px] border-[1.5px] border-dashed border-brand bg-[rgba(29,78,158,0.12)]" />
            {tpl(labels.areaLegend, { n: mins })}
          </p>
        )}
        <p className="m-0 rounded-md bg-glass px-4 py-2 text-[12px] leading-[18px] text-ink-muted backdrop-blur-md">
          {labels.mapNote}
        </p>
      </div>
    </div>
  );
}
