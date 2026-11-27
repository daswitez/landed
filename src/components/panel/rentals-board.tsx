"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, Search, UserPlus, UserRound } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatDate, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { Badge } from "./panel-shell";
import { alertError } from "./leads-board";
import { panelApi } from "./api";
import { RentalDocs, type DocRow } from "./rental-docs";

export type Rental = {
  id: string;
  status: "active" | "ended" | "cancelled";
  tenant_name: string | null;
  tenant_email: string | null;
  start_date: string;
  end_date: string | null;
  monthly_rent: number;
  commission_percent: number;
  commission_amount: number;
  property: { slug: string; title: string; cover: string | null } | null;
  docs: DocRow[];
  accountDocs: DocRow[];
  hasAccount: boolean;
};
export type FreeHome = {
  id: string;
  title: string;
  place: string;
  total: number;
  bedrooms: number;
  cover: string | null;
  availableFrom: string | null;
  minMonths: number;
};
export type PersonOption = { key: string; name: string; email: string; accountId: string | null; hint: string };

const today = () => new Date().toISOString().slice(0, 10);
const addMonths = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00`);
  d.setMonth(d.getMonth() + n);
  return d.toISOString().slice(0, 10);
};
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/**
 * "Mark as rented" in three short steps: pick the home (cards with photo + search),
 * pick who rents it (people who got in touch, accounts, or someone new), confirm dates and price.
 */
export function RentalsBoard({
  lang,
  rentals,
  free,
  people,
  commission,
  initialHome,
  initialPerson,
  p,
}: {
  lang: Locale;
  rentals: Rental[];
  free: FreeHome[];
  people: PersonOption[];
  commission: number | null;
  initialHome?: string;
  initialPerson?: string;
  p: PanelCopy;
}) {
  const router = useRouter();
  const r = p.rentals;
  const [homeId, setHomeId] = useState(free.some((h) => h.id === initialHome) ? initialHome! : "");
  const [personKey, setPersonKey] = useState(people.some((x) => x.key === initialPerson) ? initialPerson! : "");
  const [newPerson, setNewPerson] = useState({ name: "", email: "" });
  const [creatingPerson, setCreatingPerson] = useState(false);
  const [who, setWho] = useState<"all" | "accounts" | "leads">("all");
  const [justCreated, setJustCreated] = useState<string | null>(null);
  // Typing the email of someone we already know: offer that person instead of a duplicate
  const existing = creatingPerson && newPerson.email.includes("@") ? people.find((x) => x.email.toLowerCase() === newPerson.email.trim().toLowerCase()) : undefined;
  const listed = people.filter((x) => (who === "all" ? true : who === "accounts" ? !!x.accountId : !x.accountId));
  const home = free.find((h) => h.id === homeId);
  const person = people.find((x) => x.key === personKey);
  const startInit = home?.availableFrom && home.availableFrom > today() ? home.availableFrom : today();
  const [start, setStart] = useState(startInit);
  const [end, setEnd] = useState(home ? addMonths(startInit, home.minMonths) : "");
  const [rent, setRent] = useState(home ? String(home.total) : "");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [error, setError] = useState("");

  function pickHome(h: FreeHome) {
    setHomeId(h.id);
    setRent(String(h.total));
    const s = h.availableFrom && h.availableFrom > today() ? h.availableFrom : today();
    setStart(s);
    setEnd(addMonths(s, h.minMonths));
    setState("idle");
  }

  const tenantName = person ? person.name : newPerson.name.trim();
  const tenantEmail = person ? person.email : newPerson.email.trim();
  const ready = !!home && tenantName.length >= 2 && !!start && Number(rent) > 0;

  async function confirm() {
    if (!home) return;
    setState("saving");
    try {
      const created = await panelApi("/api/rentals", "POST", {
        propertyId: home.id,
        tenantId: person?.accountId ?? undefined,
        tenantName,
        tenantEmail: tenantEmail || undefined,
        startDate: start,
        endDate: end || undefined,
        monthlyRent: Number(rent),
      });
      setState("done");
      setJustCreated((created.data as { id?: string } | undefined)?.id ?? null);
      setHomeId("");
      setPersonKey("");
      setNewPerson({ name: "", email: "" });
      setCreatingPerson(false);
      router.refresh();
    } catch (e) {
      setState("error");
      setError(e instanceof Error ? e.message : "");
    }
  }

  const active = rentals.filter((x) => x.status === "active");
  const history = rentals.filter((x) => x.status !== "active");

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="new-rental" className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card sm:p-6">
        <h2 id="new-rental" className="m-0 text-[20px] font-semibold">{r.add}</h2>

        {state === "done" && (
          <p role="status" className="ld-rise m-0 flex items-center gap-2 rounded-lg bg-success-100 px-4 py-3 text-[15px] text-success">
            <CircleCheck aria-hidden size={18} strokeWidth={1.75} />
            {r.done}
          </p>
        )}

        {free.length === 0 ? (
          <p className="body m-0 text-ink-muted">{r.noneAvailable}</p>
        ) : (
          <>
            {/* 1 · Home */}
            <Step n={1} title={r.stepHome} done={!!home}>
              {home ? (
                <Selected onChange={() => setHomeId("")} label={r.change}>
                  <HomeCard h={home} lang={lang} selected />
                </Selected>
              ) : (
                <Picker
                  items={free}
                  placeholder={r.searchHome}
                  empty={r.noResults}
                  match={(h, q) => norm(`${h.title} ${h.place}`).includes(q)}
                  render={(h) => (
                    <button type="button" onClick={() => pickHome(h)} className="ld-press block w-full text-left">
                      <HomeCard h={h} lang={lang} />
                    </button>
                  )}
                />
              )}
            </Step>

            {/* 2 · Tenant */}
            <Step n={2} title={r.stepTenant} done={!!person || (creatingPerson && newPerson.name.trim().length >= 2)}>
              {person ? (
                <Selected onChange={() => setPersonKey("")} label={r.change}>
                  <PersonCard x={person} selected />
                </Selected>
              ) : creatingPerson ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="ld-field">
                    <span className="ld-field__label">{r.tenantName}</span>
                    <input autoFocus value={newPerson.name} maxLength={120} onChange={(e) => setNewPerson({ ...newPerson, name: e.target.value })} className="ld-field__control" />
                  </label>
                  <label className="ld-field">
                    <span className="ld-field__label">{r.tenantEmail}</span>
                    <input type="email" value={newPerson.email} maxLength={200} onChange={(e) => setNewPerson({ ...newPerson, email: e.target.value })} className="ld-field__control" />
                  </label>
                  {existing && (
                    <p className="m-0 flex flex-wrap items-center gap-2 rounded-md bg-azulejo-100 px-3 py-2 text-[14px] sm:col-span-2">
                      {tpl(r.alreadyKnown, { name: existing.name })}
                      <button type="button" className="ld-btn ld-btn--sm ld-btn--primary" onClick={() => { setPersonKey(existing.key); setCreatingPerson(false); }}>
                        {r.useThem}
                      </button>
                    </p>
                  )}
                  <p className="m-0 text-[13px] text-ink-muted sm:col-span-2">{r.newPersonHint}</p>
                  <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost justify-self-start" onClick={() => setCreatingPerson(false)}>
                    {r.searchPerson}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="flex flex-wrap gap-2" role="group" aria-label={r.whoFilter}>
                    {(["all", "accounts", "leads"] as const).map((w) => (
                      <button key={w} type="button" aria-pressed={who === w} onClick={() => setWho(w)} className={`ld-btn ld-btn--sm ${who === w ? "ld-btn--primary" : "ld-btn--secondary"}`}>
                        {r.who[w]} ({people.filter((x) => (w === "all" ? true : w === "accounts" ? !!x.accountId : !x.accountId)).length})
                      </button>
                    ))}
                  </div>
                  <Picker
                    items={listed}
                    placeholder={r.searchPerson}
                    empty={r.noResults}
                    compact
                    match={(x, q) => q.split(/\s+/).every((w) => norm(`${x.name} ${x.email}`).includes(w))}
                    render={(x) => (
                      <button type="button" onClick={() => setPersonKey(x.key)} className="ld-press block w-full text-left">
                        <PersonCard x={x} />
                      </button>
                    )}
                  />
                  <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary self-start" onClick={() => setCreatingPerson(true)}>
                    <UserPlus aria-hidden strokeWidth={1.75} />
                    {r.newPerson}
                  </button>
                </div>
              )}
            </Step>

            {/* 3 · Terms */}
            <Step n={3} title={r.stepTerms} done={ready}>
              {!home ? (
                <p className="body-s m-0 text-ink-muted">{r.pickHomeFirst}</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  <label className="ld-field">
                    <span className="ld-field__label">{r.start}</span>
                    <input type="date" required value={start} onChange={(e) => setStart(e.target.value)} className="ld-field__control" />
                  </label>
                  <label className="ld-field">
                    <span className="ld-field__label">{r.end}</span>
                    <input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} className="ld-field__control" />
                  </label>
                  <label className="ld-field">
                    <span className="ld-field__label">{r.rent}</span>
                    <input type="number" min={1} required value={rent} onChange={(e) => setRent(e.target.value)} className="ld-field__control" />
                  </label>
                  {commission !== null && (
                    <div className="flex flex-col justify-end rounded-lg bg-azulejo-100 px-4 py-2.5">
                      <span className="text-[13px] font-semibold text-brand">{r.commission} · {commission}%</span>
                      <strong className="text-[20px] tabular-nums">{formatEUR(Math.round(((Number(rent) || 0) * commission) / 100), lang)}</strong>
                    </div>
                  )}
                </div>
              )}
            </Step>

            <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="m-0 text-[15px]" aria-live="polite">
                {ready && home
                  ? tpl(r.summary, { tenant: tenantName, home: home.title, date: formatDate(start, lang), rent: formatEUR(Number(rent), lang) })
                  : ""}
              </p>
              <button type="button" onClick={confirm} disabled={!ready || state === "saving"} className="ld-btn ld-btn--highlight shrink-0">
                <Check aria-hidden strokeWidth={2} />
                {state === "saving" ? p.common.saving : r.confirm}
              </button>
            </div>
            {state === "error" && (
              <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
                {p.common.error} {error}
              </p>
            )}
          </>
        )}
      </section>

      <RentalList title={r.active} items={active} lang={lang} p={p} router={router} openDocsFor={justCreated} />
      {history.length > 0 && <RentalList title={r.history} items={history} lang={lang} p={p} router={router} />}
    </div>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <legend className="mb-3 flex items-center gap-2.5 p-0 text-[16px] font-semibold">
        <span className={`grid h-7 w-7 place-items-center rounded-full text-[13px] font-bold ${done ? "bg-success text-white" : "bg-ink text-white"}`}>
          {done ? <Check aria-hidden size={15} strokeWidth={2.5} /> : n}
        </span>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

function Selected({ children, onChange, label }: { children: ReactNode; onChange: () => void; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="min-w-0 flex-1">{children}</div>
      <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost shrink-0" onClick={onChange}>
        {label}
      </button>
    </div>
  );
}

function Picker<T extends { id?: string; key?: string }>({
  items,
  placeholder,
  empty,
  match,
  render,
  compact = false,
}: {
  items: T[];
  placeholder: string;
  empty: string;
  match: (item: T, q: string) => boolean;
  render: (item: T) => ReactNode;
  compact?: boolean;
}) {
  const [q, setQ] = useState("");
  const shown = useMemo(() => (q.trim() ? items.filter((i) => match(i, norm(q.trim()))) : items), [items, q, match]);
  return (
    <div className="flex flex-col gap-3">
      <label className="relative">
        <span className="sr-only">{placeholder}</span>
        <Search aria-hidden size={16} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="ld-field__control" style={{ paddingInlineStart: 40 }} />
      </label>
      {shown.length === 0 ? (
        <p className="body-s m-0 text-ink-muted">{empty}</p>
      ) : (
        <ul className={`m-0 grid max-h-[420px] list-none grid-cols-1 gap-2 overflow-y-auto p-0.5 [&>li]:min-w-0 ${compact ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
          {shown.map((i) => (
            <li key={i.id ?? i.key}>{render(i)}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HomeCard({ h, lang, selected = false }: { h: FreeHome; lang: Locale; selected?: boolean }) {
  return (
    <span className={`flex items-center gap-3 rounded-lg border p-2 ${selected ? "border-brand bg-azulejo-100/50" : "border-line bg-surface hover:border-[var(--pedra-400)]"}`}>
      <span className="relative h-16 w-20 shrink-0 overflow-hidden rounded-md bg-surface-sunk">
        {h.cover && (
          // eslint-disable-next-line @next/next/no-img-element -- small panel thumbnail from Storage
          <img src={h.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
        )}
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <strong className="truncate text-[14px] font-semibold">{h.title}</strong>
        <span className="truncate text-[13px] text-ink-muted">{h.place}</span>
        <span className="text-[13px] font-semibold tabular-nums">
          {formatEUR(h.total, lang)}
          {h.availableFrom && <span className="font-normal text-ink-muted"> · {formatDate(h.availableFrom, lang)}</span>}
        </span>
      </span>
    </span>
  );
}

function PersonCard({ x, selected = false }: { x: PersonOption; selected?: boolean }) {
  return (
    <span className={`flex items-center gap-3 rounded-lg border p-3 ${selected ? "border-brand bg-azulejo-100/50" : "border-line bg-surface hover:border-[var(--pedra-400)]"}`}>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-azulejo-100 text-brand">
        <UserRound aria-hidden size={18} strokeWidth={1.75} />
      </span>
      <span className="flex min-w-0 flex-col">
        <strong className="truncate text-[14px] font-semibold">{x.name}</strong>
        <span className="truncate text-[13px] text-ink-muted">{x.email}</span>
        <span className="truncate text-[12px] text-ink-muted">{x.hint}</span>
      </span>
    </span>
  );
}

function RentalList({ title, items, lang, p, router, openDocsFor }: { title: string; items: Rental[]; lang: Locale; p: PanelCopy; router: ReturnType<typeof useRouter>; openDocsFor?: string | null }) {
  const r = p.rentals;
  async function update(id: string, status: "ended" | "cancelled") {
    await panelApi(`/api/rentals/${id}`, "PATCH", { status, ...(status === "ended" ? { endDate: today() } : {}) }).catch(() => alertError(p));
    router.refresh();
  }
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-[18px] font-semibold">
        {title} <span className="font-normal text-ink-muted">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="body m-0 rounded-xl bg-surface-sunk p-6 text-ink-muted">{p.common.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {items.map((x) => (
            <li key={x.id} className="flex flex-col gap-3 rounded-xl bg-surface p-3 shadow-card">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <span className="relative hidden h-14 w-20 shrink-0 overflow-hidden rounded-md bg-surface-sunk sm:block">
                {x.property?.cover && (
                  // eslint-disable-next-line @next/next/no-img-element -- small panel thumbnail from Storage
                  <img src={x.property.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={x.status === "active" ? "success" : "neutral"}>{r.statuses[x.status]}</Badge>
                  <strong className="truncate text-[15px] font-semibold">{x.property?.title ?? "—"}</strong>
                </div>
                <span className="text-[13px] text-ink-muted">
                  {x.tenant_name ?? x.tenant_email ?? "—"}
                  {x.tenant_email && x.tenant_name ? ` (${x.tenant_email})` : ""} · {x.hasAccount ? r.hasAccount : r.noAccount} · {formatDate(x.start_date, lang)}
                  {x.end_date ? ` → ${formatDate(x.end_date, lang)}` : ""} · {formatEUR(x.monthly_rent, lang)} · {r.commission}{" "}
                  {formatEUR(Number(x.commission_amount), lang)} ({Number(x.commission_percent)}%)
                </span>
              </div>
              {x.status === "active" && (
                <div className="flex gap-2">
                  <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => update(x.id, "ended")}>
                    {r.endNow}
                  </button>
                  <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => update(x.id, "cancelled")}>
                    {r.cancel}
                  </button>
                </div>
              )}
              </div>
              <RentalDocs rentalId={x.id} docs={x.docs} accountDocs={x.accountDocs} p={p} startOpen={openDocsFor === x.id} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
