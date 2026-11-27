"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Search } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatEUR } from "@/lib/format";
import { panelApi } from "./api";

export type PropertyValues = {
  slug: string;
  cityId: string;
  neighborhoodId: string;
  title: { es: string; en: string; pt: string };
  description: { es: string; en: string; pt: string };
  address: string;
  lat: string;
  lng: string;
  bedrooms: string;
  areaM2: string;
  rent: string;
  bills: string;
  internet: string;
  depositMonths: string;
  minMonths: string;
  maxMonths: string;
  availableFrom: string;
  visitedOn: string;
  videoUrl: string;
  furnished: boolean;
  petsAllowed: boolean;
  categoryIds: string[];
  ownerId: string;
};

type Option = { id: string; name: string };
type Place = { label: string; name: string; location: [number, number] };

const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

/**
 * Create or edit a home. Agents save drafts or send to review; admins publish from the list.
 * The exact address stays private (the public view only exposes rounded coordinates).
 */
export function PropertyForm({
  lang,
  p,
  mode,
  id,
  initial,
  cities,
  hoods,
  categories,
  ownerRequestId,
  owners = [],
}: {
  lang: Locale;
  p: PanelCopy;
  mode: "create" | "edit";
  id?: string;
  initial: PropertyValues;
  cities: Option[];
  hoods: (Option & { cityId: string })[];
  categories: Option[];
  ownerRequestId?: string;
  owners?: { id: string; name: string }[];
}) {
  const f = p.form;
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [slugTouched, setSlugTouched] = useState(mode === "edit");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const set = <K extends keyof PropertyValues>(k: K, val: PropertyValues[K]) => {
    setV((x) => ({ ...x, [k]: val }));
    setState("idle");
  };

  const total = (Number(v.rent) || 0) + (Number(v.bills) || 0) + (Number(v.internet) || 0);
  const cityHoods = hoods.filter((h) => h.cityId === v.cityId);

  function payload(submitForReview: boolean) {
    const num = (s: string) => (s.trim() === "" ? undefined : Number(s));
    const body: Record<string, unknown> = {
      cityId: v.cityId,
      neighborhoodId: v.neighborhoodId || undefined,
      title: v.title,
      description: v.description,
      address: v.address,
      lat: Number(v.lat),
      lng: Number(v.lng),
      bedrooms: Number(v.bedrooms),
      areaM2: num(v.areaM2),
      rent: Number(v.rent),
      bills: num(v.bills) ?? 0,
      internet: num(v.internet) ?? 0,
      depositMonths: num(v.depositMonths) ?? 2,
      minMonths: num(v.minMonths) ?? 3,
      maxMonths: num(v.maxMonths) ?? 12,
      availableFrom: v.availableFrom || undefined,
      visitedOn: v.visitedOn || undefined,
      videoUrl: v.videoUrl || undefined,
      furnished: v.furnished,
      petsAllowed: v.petsAllowed,
      categoryIds: v.categoryIds,
      ownerId: v.ownerId || undefined,
    };
    if (mode === "create") Object.assign(body, { slug: v.slug, submitForReview, ownerRequestId });
    else if (submitForReview) body.status = "pending_review";
    return body;
  }

  async function save(submitForReview: boolean) {
    setState("saving");
    setError("");
    try {
      if (mode === "create") {
        const res = (await panelApi("/api/properties", "POST", payload(submitForReview))) as { data: { id: string } };
        router.push(`/${lang}/panel/properties/${res.data.id}?created=1`);
      } else {
        await panelApi(`/api/properties/${id}`, "PATCH", payload(submitForReview));
        setState("saved");
        router.refresh();
      }
    } catch (e) {
      setState("error");
      setError(e instanceof Error ? e.message : "");
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        save(submitter?.value === "review");
      }}
      className="flex flex-col gap-6"
    >
      <Group title={f.text}>
        <div className="grid gap-3 md:grid-cols-3">
          {(["es", "en", "pt"] as const).map((l) => (
            <Field key={l} label={f[`title${l[0].toUpperCase()}${l[1]}` as "titleEs"]}>
              <input
                required
                maxLength={200}
                value={v.title[l]}
                onChange={(e) => {
                  const title = { ...v.title, [l]: e.target.value };
                  set("title", title);
                  if (!slugTouched && l === "en") set("slug", slugify(e.target.value));
                }}
                className="ld-field__control"
              />
            </Field>
          ))}
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {(["es", "en", "pt"] as const).map((l) => (
            <Field key={l} label={f[`desc${l[0].toUpperCase()}${l[1]}` as "descEs"]}>
              <textarea
                rows={4}
                maxLength={5000}
                value={v.description[l]}
                onChange={(e) => set("description", { ...v.description, [l]: e.target.value })}
                className="ld-field__control min-h-[110px] py-2.5 text-[14px]"
              />
            </Field>
          ))}
        </div>
        <Field label={f.slug} hint={f.slugHint}>
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={120}
            disabled={mode === "edit"}
            value={v.slug}
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", e.target.value);
            }}
            className="ld-field__control font-mono text-[14px]"
          />
        </Field>
      </Group>

      <Group title={f.location}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={f.city}>
            <select required value={v.cityId} onChange={(e) => setV((x) => ({ ...x, cityId: e.target.value, neighborhoodId: "" }))} className="ld-field__control">
              {cities.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
          <Field label={f.hood}>
            <select required value={v.neighborhoodId} onChange={(e) => set("neighborhoodId", e.target.value)} className="ld-field__control">
              <option value="" disabled>—</option>
              {cityHoods.map((h) => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <AddressSearch
          lang={lang}
          city={v.cityId}
          p={p}
          onPick={(pl) => setV((x) => ({ ...x, address: x.address || pl.label, lat: pl.location[1].toFixed(6), lng: pl.location[0].toFixed(6) }))}
        />
        <Field label={f.address} hint={f.addressHint}>
          <input required minLength={3} maxLength={300} value={v.address} onChange={(e) => set("address", e.target.value)} className="ld-field__control" />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label={f.lat}>
            <input required type="number" step="any" min={-90} max={90} value={v.lat} onChange={(e) => set("lat", e.target.value)} className="ld-field__control" />
          </Field>
          <Field label={f.lng}>
            <input required type="number" step="any" min={-180} max={180} value={v.lng} onChange={(e) => set("lng", e.target.value)} className="ld-field__control" />
          </Field>
          {v.lat && v.lng && (
            <a
              href={`https://www.openstreetmap.org/?mlat=${v.lat}&mlon=${v.lng}#map=17/${v.lat}/${v.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="ld-btn ld-btn--sm ld-btn--ghost col-span-2 justify-self-start sm:col-span-1"
            >
              <ExternalLink aria-hidden strokeWidth={1.75} />
              {f.map}
            </a>
          )}
        </div>
      </Group>

      <Group title={f.money}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumField label={f.rent} value={v.rent} onChange={(x) => set("rent", x)} required min={1} />
          <NumField label={f.bills} value={v.bills} onChange={(x) => set("bills", x)} min={0} />
          <NumField label={f.internet} value={v.internet} onChange={(x) => set("internet", x)} min={0} />
          <div className="flex flex-col justify-end rounded-lg bg-azulejo-100 px-4 py-2.5">
            <span className="text-[13px] font-semibold text-brand">{f.total}</span>
            <strong className="text-[20px] tabular-nums">{formatEUR(total, lang)}</strong>
          </div>
          <NumField label={f.deposit} value={v.depositMonths} onChange={(x) => set("depositMonths", x)} min={0} max={6} />
          <NumField label={f.minMonths} value={v.minMonths} onChange={(x) => set("minMonths", x)} min={1} max={24} />
          <NumField label={f.maxMonths} value={v.maxMonths} onChange={(x) => set("maxMonths", x)} min={1} max={36} />
          <Field label={f.available}>
            <input type="date" value={v.availableFrom} onChange={(e) => set("availableFrom", e.target.value)} className="ld-field__control" />
          </Field>
        </div>
      </Group>

      <Group title={f.details}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <NumField label={f.bedrooms} hint={f.bedroomsHint} value={v.bedrooms} onChange={(x) => set("bedrooms", x)} required min={0} max={10} />
          <NumField label={f.area} value={v.areaM2} onChange={(x) => set("areaM2", x)} min={1} />
          <Field label={f.visited}>
            <input type="date" value={v.visitedOn} onChange={(e) => set("visitedOn", e.target.value)} className="ld-field__control" />
          </Field>
          <Field label={f.video}>
            <input type="url" value={v.videoUrl} onChange={(e) => set("videoUrl", e.target.value)} className="ld-field__control" />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="ld-chip ld-chip--check">
            <input type="checkbox" className="sr-only" checked={v.furnished} onChange={(e) => set("furnished", e.target.checked)} />
            {f.furnished}
          </label>
          <label className="ld-chip ld-chip--check">
            <input type="checkbox" className="sr-only" checked={v.petsAllowed} onChange={(e) => set("petsAllowed", e.target.checked)} />
            {f.pets}
          </label>
        </div>
        {owners.length > 0 && (
          <Field label={f.owner} hint={f.ownerHint}>
            <select value={v.ownerId} onChange={(e) => set("ownerId", e.target.value)} className="ld-field__control">
              <option value="">{f.ownerNone}</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
          </Field>
        )}
        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className="ld-field__label mb-2 p-0">{f.categories}</legend>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <label key={c.id} className="ld-chip ld-chip--check">
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={v.categoryIds.includes(c.id)}
                  onChange={(e) => set("categoryIds", e.target.checked ? [...v.categoryIds, c.id] : v.categoryIds.filter((x) => x !== c.id))}
                />
                {c.name}
              </label>
            ))}
          </div>
        </fieldset>
      </Group>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-xl sm:border sm:px-5">
        {mode === "create" ? (
          <>
            <button type="submit" value="review" className="ld-btn ld-btn--primary" disabled={state === "saving"}>
              {f.saveReview}
            </button>
            <button type="submit" value="draft" className="ld-btn ld-btn--secondary" disabled={state === "saving"}>
              {f.saveDraft}
            </button>
          </>
        ) : (
          <button type="submit" value="save" className="ld-btn ld-btn--primary" disabled={state === "saving"}>
            {state === "saving" ? p.common.saving : f.saveChanges}
          </button>
        )}
        <span role="status" className="text-[14px] text-ink-muted">
          {state === "saved" ? p.common.saved : state === "error" ? `${p.common.error} ${error}` : ""}
        </span>
      </div>
    </form>
  );
}

/** Address search through /api/places (TravelTime geocoding): picking a hit fills lat/lng. */
function AddressSearch({ lang, city, p, onPick }: { lang: Locale; city: string; p: PanelCopy; onPick: (pl: Place) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Place[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className="relative flex flex-col gap-1.5">
      <label className="ld-field">
        <span className="ld-field__label">{p.form.search}</span>
        <span className="relative">
          <Search aria-hidden size={16} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input
            type="search"
            value={q}
            onChange={(e) => {
              const value = e.target.value;
              setQ(value);
              clearTimeout(timer.current);
              if (value.trim().length < 3) return setHits([]);
              timer.current = setTimeout(async () => {
                const r = await fetch(`/api/places?q=${encodeURIComponent(value)}&city=${city}&lang=${lang}`).catch(() => null);
                const d = r?.ok ? ((await r.json()) as { places: Place[] }) : { places: [] };
                setHits(d.places.slice(0, 6));
              }, 300);
            }}
            className="ld-field__control" style={{ paddingInlineStart: 40 }}
          />
        </span>
        <span className="text-[13px] text-ink-muted">{p.form.searchHint}</span>
      </label>
      {hits.length > 0 && (
        <ul className="ld-pop-in absolute inset-x-0 top-[76px] z-20 m-0 list-none rounded-lg bg-surface p-1 shadow-float">
          {hits.map((h) => (
            <li key={h.label}>
              <button
                type="button"
                className="w-full rounded-md px-3 py-2.5 text-left text-[14px] hover:bg-surface-sunk"
                onClick={() => {
                  onPick(h);
                  setQ(h.label);
                  setHits([]);
                }}
              >
                {h.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-4 rounded-xl border-0 bg-surface p-5 shadow-card sm:p-6">
      <legend className="float-left mb-1 p-0 text-[18px] font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="ld-field">
      <span className="ld-field__label">{label}</span>
      {children}
      {hint && <span className="text-[13px] text-ink-muted">{hint}</span>}
    </label>
  );
}

function NumField({ label, hint, value, onChange, required, min, max }: { label: string; hint?: string; value: string; onChange: (v: string) => void; required?: boolean; min?: number; max?: number }) {
  return (
    <Field label={label} hint={hint}>
      <input type="number" inputMode="numeric" required={required} min={min} max={max} step={1} value={value} onChange={(e) => onChange(e.target.value)} className="ld-field__control" />
    </Field>
  );
}
