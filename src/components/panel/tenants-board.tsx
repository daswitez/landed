"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Heart, KeyRound, Mail, Phone, Search } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatDate, formatEUR } from "@/lib/format";
import { Badge } from "./badge";
import { MoreDetails } from "./more-details";

export type TenantPerson = {
  key: string;
  name: string;
  email: string;
  phone: string | null;
  accountId: string | null;
  lang: string | null;
  situation: string | null;
  moveIn: string | null;
  months: number | null;
  budget: number | null;
  timezone: string | null;
  about: string | null;
  saved: string[];
  leads: { id: string; intent: string; status: string; created_at: string; property_id: string | null }[];
  rentedPropertyIds: string[];
  lastAt: string;
  stage: "new" | "talking" | "visit" | "rented" | "closed";
};
export type HomeRef = { id: string; slug: string; title: string; cover: string | null };

const STAGE_TONE = { new: "danger", talking: "brand", visit: "success", rented: "warning", closed: "neutral" } as const;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function TenantsBoard({ lang, people, homes, p }: { lang: Locale; people: TenantPerson[]; homes: HomeRef[]; p: PanelCopy }) {
  const t = p.tenants;
  const [q, setQ] = useState("");
  const [stage, setStage] = useState<"all" | TenantPerson["stage"]>("all");
  const byId = useMemo(() => new Map(homes.map((h) => [h.id, h])), [homes]);
  const bySlug = useMemo(() => new Map(homes.map((h) => [h.slug, h])), [homes]);
  const shown = people.filter((x) => (stage === "all" || x.stage === stage) && (!q.trim() || norm(`${x.name} ${x.email}`).includes(norm(q.trim()))));
  const count = (s: TenantPerson["stage"]) => people.filter((x) => x.stage === s).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative sm:w-80">
          <span className="sr-only">{t.search}</span>
          <Search aria-hidden size={16} strokeWidth={1.75} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-muted" />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} className="ld-field__control" style={{ paddingInlineStart: 40 }} />
        </label>
        <div className="flex gap-1.5 overflow-x-auto max-sm:-mx-4 max-sm:px-4 max-sm:[scrollbar-width:none]" role="group" aria-label={p.common.status}>
          {(["all", "new", "talking", "visit", "rented", "closed"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={stage === s}
              onClick={() => setStage(s)}
              className="ld-chip shrink-0"
            >
              {s === "all" ? p.common.all : t.stages[s]}
              <span className="text-ink-muted">{s === "all" ? people.length : count(s)}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && <p className="body m-0 rounded-xl bg-surface-sunk p-8 text-ink-muted">{p.common.empty}</p>}

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {shown.map((x) => {
          const lastHome = x.leads.find((l) => l.property_id)?.property_id ?? "";
          const saved = x.saved.map((s) => bySlug.get(s)).filter((h): h is HomeRef => !!h);
          return (
            <li key={x.key} className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={STAGE_TONE[x.stage]}>{t.stages[x.stage]}</Badge>
                    <Badge tone={x.accountId ? "brand" : "neutral"}>{x.accountId ? t.account : t.noAccount}</Badge>
                    {x.lang && <span className="text-[13px] text-ink-muted">{x.lang.toUpperCase()}</span>}
                    {x.lastAt && <span className="text-[13px] text-ink-muted">· {t.lastContact} {formatDate(x.lastAt.slice(0, 10), lang)}</span>}
                  </div>
                  <h2 className="m-0 text-[17px] font-semibold">{x.name}</h2>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
                    <a href={`mailto:${x.email}`} className="flex items-center gap-1.5 text-brand underline-offset-2 hover:underline">
                      <Mail aria-hidden size={14} strokeWidth={1.75} />
                      {x.email}
                    </a>
                    {x.phone && (
                      <a href={`tel:${x.phone}`} className="flex items-center gap-1.5 underline-offset-2 hover:underline">
                        <Phone aria-hidden size={14} strokeWidth={1.75} />
                        {x.phone}
                      </a>
                    )}
                  </div>
                </div>
                {x.stage !== "rented" && (
                  <Link
                    href={`/${lang}/panel/rentals?person=${encodeURIComponent(x.key)}${lastHome ? `&property=${lastHome}` : ""}`}
                    className="ld-btn ld-btn--sm ld-btn--secondary"
                  >
                    <KeyRound aria-hidden strokeWidth={1.75} />
                    {p.properties.markRented}
                  </Link>
                )}
              </div>

              {(x.situation || x.moveIn || x.budget || x.timezone) && (
                <div className="flex flex-wrap items-center gap-2 text-[13px]">
                  <span className="font-semibold text-ink-muted">{t.wants}:</span>
                  {x.situation && <Badge>{t.situations[x.situation as keyof typeof t.situations] ?? x.situation}</Badge>}
                  {x.moveIn && <Badge>{t.moveIn} {formatDate(x.moveIn, lang)}{x.months ? ` · ${x.months} ${t.months}` : ""}</Badge>}
                  {x.budget && <Badge>{t.budget} {formatEUR(x.budget, lang)}</Badge>}
                  {x.timezone && <Badge>{x.timezone}</Badge>}
                </div>
              )}

              <MoreDetails show={p.common.showMore} hide={p.common.showLess}>
              {x.about && <p className="body m-0 rounded-lg bg-surface-sunk p-4">{x.about}</p>}

              {x.rentedPropertyIds.length > 0 && (
                <p className="m-0 text-[14px]">
                  <strong>{t.rentedHere}:</strong>{" "}
                  {x.rentedPropertyIds.map((id) => byId.get(id)?.title ?? "—").join(", ")}
                </p>
              )}

              {x.leads.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] font-semibold text-ink-muted">{t.requests} ({x.leads.length})</span>
                  <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[14px]">
                    {x.leads.slice(0, 5).map((l) => {
                      const h = l.property_id ? byId.get(l.property_id) : undefined;
                      return (
                        <li key={l.id} className="flex flex-wrap items-center gap-2">
                          <Badge tone="brand">{p.leads.intents[l.intent as keyof typeof p.leads.intents] ?? l.intent}</Badge>
                          <span className="text-ink-muted">{formatDate(l.created_at.slice(0, 10), lang)}</span>
                          {h && (
                            <Link href={`/${lang}/apartments/${h.slug}`} target="_blank" className="truncate underline underline-offset-2">
                              {h.title}
                            </Link>
                          )}
                          <span className="text-ink-muted">· {p.leads.statuses[l.status as keyof typeof p.leads.statuses] ?? l.status}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {saved.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-muted">
                    <Heart aria-hidden size={13} strokeWidth={2} />
                    {t.saved} ({saved.length})
                  </span>
                  <ul className="m-0 flex list-none gap-2 overflow-x-auto p-0 pb-1">
                    {saved.map((h) => (
                      <li key={h.id} className="shrink-0">
                        <Link href={`/${lang}/apartments/${h.slug}`} target="_blank" title={h.title} className="block w-36 no-underline">
                          <span className="block aspect-[4/3] overflow-hidden rounded-md bg-surface-sunk">
                            {h.cover && (
                              // eslint-disable-next-line @next/next/no-img-element -- small panel thumbnail from Storage
                              <img src={h.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                            )}
                          </span>
                          <span className="mt-1 block truncate text-[12px] text-ink">{h.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {!x.leads.length && !saved.length && <p className="body-s m-0 text-ink-muted">{t.noActivity}</p>}
              </MoreDetails>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
