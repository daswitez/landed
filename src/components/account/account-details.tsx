"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, FileText } from "lucide-react";
import { MyDocuments, type MyDocument } from "./my-documents";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { useValidityAria } from "@/components/ui/use-validity-aria";

type T = Dictionary["auth"]["account"];
type Situation = "employed" | "freelance" | "student";

export interface ProfileValues {
  fullName: string;
  phone: string | null;
  preferredLang: Locale;
  situation: Situation | null;
  moveIn: string | null;
  stayMonths: number | null;
  budgetMax: number | null;
  timezone: string | null;
  about: string | null;
}

const LANG_NAMES: Record<Locale, string> = { en: "English", pt: "Português", es: "Español" };
const noop = () => () => {};
const browserTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
// useSyncExternalStore needs the same array every time, so compute it once
let zonesCache: string[] | null = null;
const allTimeZones = () =>
  (zonesCache ??= typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : []);
const noZones: string[] = [];

/**
 * "Your details" form + the documents checklist, which follows the situation chosen
 * in the form right away (before saving).
 */
export function AccountDetails({
  lang,
  t,
  initial,
  documents,
  docLabels,
  uploaded,
  docsT,
  staff = false,
}: {
  lang: Locale;
  t: T;
  initial: ProfileValues;
  documents: Record<Situation, string[]>;
  docLabels: Record<string, string>;
  /** Files already uploaded, and the uploader's copy (people who rent can hand documents in). */
  uploaded?: MyDocument[];
  docsT?: Dictionary["auth"]["account"]["documents"];
  /** Agents and admins: only the basics, no renting fields or documents. */
  staff?: boolean;
}) {
  const p = t.profile;
  const formRef = useRef<HTMLFormElement>(null);
  useValidityAria(formRef);
  const [situation, setSituation] = useState<Situation | null>(initial.situation);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  // Suggest the browser's time zone when none is saved (client only, no hydration mismatch)
  const detectedTz = useSyncExternalStore(noop, browserTz, () => "");
  const zones = useSyncExternalStore(noop, allTimeZones, () => noZones);
  const [tz, setTz] = useState(initial.timezone ?? "");
  const tzValue = tz || detectedTz;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    setState("saving");
    try {
      const res = await fetch("/api/me", { method: "POST", headers: { Accept: "application/json" }, body: new FormData(form) });
      setState(res.ok ? "saved" : "error");
    } catch {
      setState("error");
    }
  }

  const docs = situation ? documents[situation] : [];
  const optional = <span className="font-normal text-ink-muted"> · {p.optional}</span>;

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <form
        ref={formRef}
        action="/api/me"
        method="post"
        onSubmit={onSubmit}
        onChange={() => state === "saved" && setState("idle")}
        aria-labelledby="profile-title"
        className={`flex min-w-0 flex-col gap-6 rounded-xl bg-surface p-5 shadow-card sm:p-10 ${staff ? "lg:col-span-12" : "lg:col-span-7"}`}
      >
        <input type="hidden" name="lang" value={lang} />
        <div className="flex flex-col gap-2">
          <h2 id="profile-title" className="m-0 text-[26px] font-semibold tracking-[-0.015em]">
            {p.title}
          </h2>
          <p className="body-m m-0 text-ink-muted">{staff ? p.staffBody : p.body}</p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="p-name">{p.fullName}</label>
            <input id="p-name" name="fullName" autoComplete="name" required minLength={2} maxLength={120} defaultValue={initial.fullName} className="ld-field__control" />
          </div>
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="p-phone">{p.phone}{optional}</label>
            <input
              id="p-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              maxLength={40}
              pattern="^[+\d][\d\s().\-]{5,}$"
              defaultValue={initial.phone ?? ""}
              data-error="p-phone-error"
              className="ld-field__control"
            />
            <p id="p-phone-error" className="ld-field__error">
              <CircleAlert aria-hidden size={16} strokeWidth={2} />
              {p.phoneError}
            </p>
          </div>
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="p-lang">{staff ? p.staffLang : p.preferredLang}</label>
            <select id="p-lang" name="preferredLang" defaultValue={initial.preferredLang} className="ld-field__control">
              {(Object.keys(LANG_NAMES) as Locale[]).map((l) => (
                <option key={l} value={l}>{LANG_NAMES[l]}</option>
              ))}
            </select>
          </div>
          {!staff && (<>
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="p-situation">{p.situation}</label>
            <select
              id="p-situation"
              name="situation"
              value={situation ?? ""}
              onChange={(e) => setSituation((e.target.value || null) as Situation | null)}
              className="ld-field__control"
            >
              <option value="">{p.situationNone}</option>
              {(Object.keys(p.situations) as Situation[]).map((s) => (
                <option key={s} value={s}>{p.situations[s]}</option>
              ))}
            </select>
          </div>
          <div className="ld-field">
            <label className="ld-field__label" htmlFor="p-movein">{p.moveIn}{optional}</label>
            <input id="p-movein" name="moveIn" type="date" defaultValue={initial.moveIn ?? ""} className="ld-field__control" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="ld-field">
              <label className="ld-field__label" htmlFor="p-months">{p.stayMonths}</label>
              <input id="p-months" name="stayMonths" type="number" inputMode="numeric" min={1} max={36} defaultValue={initial.stayMonths ?? ""} className="ld-field__control" />
            </div>
            <div className="ld-field">
              <label className="ld-field__label" htmlFor="p-budget">{p.budgetMax}</label>
              <input id="p-budget" name="budgetMax" type="number" inputMode="numeric" min={0} max={100000} step={50} defaultValue={initial.budgetMax ?? ""} className="ld-field__control" />
            </div>
          </div>
          </>)}
          <div className="ld-field sm:col-span-2">
            <label className="ld-field__label" htmlFor="p-tz">{p.timezone}</label>
            <select id="p-tz" name="timezone" value={tzValue} onChange={(e) => setTz(e.target.value)} className="ld-field__control">
              <option value="">—</option>
              {zones.map((z) => (
                <option key={z} value={z}>{z.replaceAll("_", " ")}</option>
              ))}
            </select>
          </div>
          {!staff && (
          <div className="ld-field sm:col-span-2">
            <label className="ld-field__label" htmlFor="p-about">{p.about}{optional}</label>
            <textarea id="p-about" name="about" rows={3} maxLength={600} defaultValue={initial.about ?? ""} placeholder={p.aboutHint} className="ld-field__control resize-y" />
          </div>
          )}
        </div>

        <div className="flex items-center gap-4">
          <button type="submit" className="ld-btn ld-btn--primary" disabled={state === "saving"}>
            {state === "saving" ? p.saving : p.save}
          </button>
          <p role="status" className="m-0 flex items-center gap-2 text-[14px] font-medium">
            {state === "saved" && (
              <span className="flex items-center gap-2 text-[var(--success-600)]">
                <CircleCheck aria-hidden size={18} strokeWidth={2} />
                {p.saved}
              </span>
            )}
            {state === "error" && <span className="text-[var(--danger-600)]">{p.error}</span>}
          </p>
        </div>
      </form>

      {!staff && <aside aria-labelledby="docs-title" className="flex min-w-0 flex-col gap-4 rounded-xl bg-telha-100 p-5 sm:p-8 lg:sticky lg:top-6 lg:col-span-5">
        <h2 id="docs-title" className="m-0 flex items-center gap-2 text-[22px] font-semibold tracking-[-0.01em]">
          <FileText aria-hidden size={22} strokeWidth={1.75} className="text-telha" />
          {t.docs.title}
        </h2>
        <p className="body-m m-0 text-ink-muted">{situation ? t.docs.body : t.docs.choose}</p>
        {docsT && uploaded ? (
          <MyDocuments
            lang={lang}
            t={docsT}
            needed={documents[situation ?? "employed"]}
            labels={docLabels}
            situationLabel={p.situations[situation ?? "employed"]}
            docs={uploaded}
            variant="aside"
          />
        ) : (
          docs.length > 0 && (
            <ul aria-live="polite" className="m-0 flex list-none flex-col gap-2 p-0">
              {docs.map((d) => (
                <li key={d} className="flex items-center gap-3 rounded-md bg-surface px-4 py-3 text-[15px] font-medium">
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-telha" />
                  {docLabels[d] ?? d}
                </li>
              ))}
            </ul>
          )
        )}
      </aside>}
    </div>
  );
}
