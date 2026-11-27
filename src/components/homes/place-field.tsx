"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Briefcase, GraduationCap, MapPin, MapPinned, Search, TrainFront, X, type LucideIcon } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { CityId, Office, PlaceKind } from "@/lib/data/types";
import { tpl } from "@/lib/tpl";

export interface PlaceHit {
  label: string;
  name: string;
  location: [number, number];
}

export type Selected = { name: string; kind: PlaceKind | "pin" } | null;

export type PlaceFieldLabels = {
  fieldPlaceholder: string;
  popular: string;
  addresses: string;
  clearPlace: string;
  pinChip: string;
  searchNone: string;
  searchUnavailable: string;
  searchCount: string;
  searchCountOne: string;
};

const KIND_ICON: Record<PlaceKind | "pin", LucideIcon> = {
  university: GraduationCap,
  work: Briefcase,
  station: TrainFront,
  pin: MapPin,
};

type Option =
  | { type: "office"; key: string; office: Office; name: string; sub: string }
  | { type: "address"; key: string; hit: PlaceHit };

/** A few places of each kind, interleaved (university, work, station, university…). */
function mix(offices: Office[], n: number) {
  const byKind = (["university", "work", "station"] as const).map((k) => offices.filter((o) => o.kind === k));
  const out: Office[] = [];
  for (let i = 0; out.length < n && i < offices.length; i++) {
    for (const list of byKind) if (list[i] && out.length < n) out.push(list[i]);
  }
  return out;
}

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const short = (s: string) => s.replace(/\s*\(.*\)$/, "");

/**
 * "Where will you spend your days?" — one field for everything:
 * popular places (instant, local), any address (TravelTime geocoding via /api/places)
 * and a shortcut to drop a pin on the map. ARIA 1.2 combobox + listbox.
 */
export function PlaceField({
  lang,
  city,
  offices,
  labels,
  selected,
  onOffice,
  onAddress,
  onClear,
  onPin,
  chips = 5,
  compact = false,
  inputId,
}: {
  lang: Locale;
  city: CityId;
  offices: Office[];
  labels: PlaceFieldLabels;
  selected: Selected;
  onOffice: (id: string) => void;
  onAddress: (hit: PlaceHit) => void;
  onClear: () => void;
  onPin: () => void;
  /** How many quick-pick places to show under the field (the pin chip is always there). */
  chips?: number;
  /** One-line version for toolbars: no quick-pick chips, shorter field. */
  compact?: boolean;
  inputId?: string;
}) {
  const uid = useId();
  const id = inputId ?? `${uid}-input`;
  const listId = `${uid}-list`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [state, setState] = useState<"idle" | "loading" | "done" | "unavailable">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const focusAfterClear = useRef(false);

  useEffect(() => () => ctrl.current?.abort(), []);
  useEffect(() => {
    // After removing a place, put the cursor back in the search field
    if (focusAfterClear.current && !selected) {
      inputRef.current?.focus();
      focusAfterClear.current = false;
    }
  }, [selected]);

  const q = fold(query.trim());
  const local = offices
    .filter((o) => !q || fold(o.label[lang]).includes(q))
    .map<Option>((o) => ({ type: "office", key: o.id, office: o, name: short(o.label[lang]), sub: o.label[lang] }));
  const remote = hits.map<Option>((h, i) => ({ type: "address", key: `a${i}`, hit: h }));
  const options = [...local, ...remote];

  const lookup = (text: string) => {
    if (timer.current) clearTimeout(timer.current);
    ctrl.current?.abort();
    if (text.trim().length < 3) {
      setHits([]);
      setState("idle");
      return;
    }
    timer.current = setTimeout(async () => {
      const c = new AbortController();
      ctrl.current = c;
      setState("loading");
      try {
        const res = await fetch(`/api/places?${new URLSearchParams({ q: text, city, lang })}`, { signal: c.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { places?: PlaceHit[] };
        setHits(data.places ?? []);
        setState("done");
      } catch (err) {
        if ((err as Error).name !== "AbortError") setState("unavailable");
      }
    }, 250);
  };

  const choose = (o: Option) => {
    setOpen(false);
    setQuery("");
    setHits([]);
    setState("idle");
    if (o.type === "office") onOffice(o.office.id);
    else onAddress(o.hit);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (options.length) setActive((i) => (i + 1) % options.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      if (options.length) setActive((i) => (i <= 0 ? options.length - 1 : i - 1));
    } else if (e.key === "Enter" && open && active >= 0 && options[active]) {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape") {
      if (open) {
        e.preventDefault();
        setOpen(false);
      } else setQuery("");
    }
  };

  const expanded = open && options.length + (state === "done" && !hits.length && q.length >= 3 ? 1 : 0) > 0;
  const status =
    state === "unavailable"
      ? labels.searchUnavailable
      : open
        ? options.length === 1
          ? labels.searchCountOne
          : tpl(labels.searchCount, { n: options.length })
        : "";

  const optionRow = (o: Option, i: number) => {
    const Icon = o.type === "office" ? KIND_ICON[o.office.kind] : MapPin;
    const name = o.type === "office" ? o.name : o.hit.name;
    const sub = o.type === "office" ? o.sub : o.hit.label;
    return (
      <li
        key={o.key}
        id={`${uid}-opt-${i}`}
        role="option"
        aria-selected={i === active}
        onMouseDown={(e) => e.preventDefault()} // keep focus in the input
        onClick={() => choose(o)}
        onMouseEnter={() => setActive(i)}
        className={`flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 ${i === active ? "bg-azulejo-100" : ""}`}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-surface-sunk text-brand">
          <Icon aria-hidden size={17} strokeWidth={1.75} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="truncate text-[15px] font-semibold text-ink">{name}</span>
          {sub !== name && <span className="truncate text-[12px] text-ink-muted">{sub}</span>}
        </span>
      </li>
    );
  };

  const SelectedIcon = selected ? KIND_ICON[selected.kind] : MapPin;

  return (
    <div className="flex flex-col gap-3">
      {selected ? (
        <div className={`ld-rise flex items-center gap-3 rounded-full bg-surface pl-1.5 pr-1.5 shadow-card ${compact ? "h-12" : "h-14"}`}>
          <span className={`grid shrink-0 place-items-center rounded-full bg-brand text-white ${compact ? "h-9 w-9" : "h-10 w-10"}`}>
            <SelectedIcon aria-hidden size={18} strokeWidth={1.75} />
          </span>
          <span className={`min-w-0 flex-1 truncate font-semibold text-ink first-letter:uppercase ${compact ? "text-[15px]" : "text-[17px]"}`}>{selected.name}</span>
          <button
            type="button"
            onClick={() => {
              onClear();
              focusAfterClear.current = true;
            }}
            aria-label={labels.clearPlace}
            className="ld-press grid h-10 w-10 place-items-center rounded-full text-ink-muted hover:bg-surface-sunk hover:text-ink"
          >
            <X aria-hidden size={18} strokeWidth={1.75} />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search
            aria-hidden
            size={19}
            strokeWidth={1.75}
            className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-activedescendant={expanded && active >= 0 ? `${uid}-opt-${active}` : undefined}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            value={query}
            placeholder={labels.fieldPlaceholder}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(-1);
              setOpen(true);
              lookup(e.target.value);
            }}
            onKeyDown={onKeyDown}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            className={`${compact ? "h-12 text-[15px]" : "h-14 text-[16px]"} w-full rounded-full border border-transparent bg-surface pl-13 pr-12 text-ink shadow-card outline-none placeholder:text-[var(--pedra-600)] focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-[var(--focus)]`}
          />
          {state === "loading" && (
            <progress
              aria-hidden
              className="ld-spinner absolute right-5 top-1/2 -translate-y-1/2"
              style={{ "--size": "18px", "--thickness": "2px" } as React.CSSProperties}
            />
          )}

          <ul
            id={listId}
            role="listbox"
            aria-label={labels.fieldPlaceholder}
            hidden={!expanded}
            className="ld-pop-in absolute inset-x-0 top-[calc(100%+8px)] z-40 m-0 flex max-h-[380px] list-none flex-col overflow-y-auto rounded-lg border border-line bg-surface p-1.5 shadow-float"
          >
            {local.length > 0 && (
              <li role="presentation" className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                {labels.popular}
              </li>
            )}
            {local.map((o, i) => optionRow(o, i))}
            {(remote.length > 0 || (state === "done" && q.length >= 3)) && (
              <li role="presentation" className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
                {labels.addresses}
              </li>
            )}
            {remote.map((o, i) => optionRow(o, local.length + i))}
            {state === "done" && q.length >= 3 && remote.length === 0 && (
              <li role="presentation" className="px-3 py-2 text-[14px] text-ink-muted">
                {labels.searchNone}
              </li>
            )}
          </ul>
        </div>
      )}

      <p role="status" className={state === "unavailable" ? "body-s m-0 text-ink-muted" : "sr-only"}>
        {status}
      </p>

      {!compact && (
        <div className="flex flex-wrap items-center gap-2">
          {mix(offices, chips).map((o, _, list) => {
            const Icon = KIND_ICON[o.kind];
            // Two places with the same short name ("Universidade do Porto") keep their detail
            const name = list.filter((x) => short(x.label[lang]) === short(o.label[lang])).length > 1 ? o.label[lang] : short(o.label[lang]);
            const on = selected?.name === short(o.label[lang]);
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={on}
                onClick={() => onOffice(o.id)}
                className="ld-chip bg-surface/80"
              >
                <Icon aria-hidden size={15} strokeWidth={1.75} />
                {name}
              </button>
            );
          })}
          <button type="button" onClick={onPin} className="ld-chip ld-chip--pin">
            <MapPinned aria-hidden size={15} strokeWidth={1.75} />
            {labels.pinChip}
          </button>
        </div>
      )}
    </div>
  );
}
