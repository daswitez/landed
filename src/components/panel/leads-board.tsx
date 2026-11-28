"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, Columns3, KeyRound, List, Mail, Phone } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatDate, formatEUR } from "@/lib/format";
import { Badge } from "./badge";
import { MoreDetails } from "./more-details";
import { NotesField } from "./notes-field";
import { ScheduleVisit } from "./schedule-visit";
import { ActivityList, type ActivityEntry } from "./activity-list";
import { requiredDocuments } from "@/lib/data/catalog";
import { panelApi } from "./api";
import { NextAction, ReplyDialog } from "./lead-followup";
import { leadUrgency } from "@/lib/lead-urgency";

export type Lead = {
  id: string;
  intent: "assistant" | "visit" | "apply" | "ask" | "contact";
  status: "new" | "contacted" | "visit_scheduled" | "closed";
  lang: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  notes: string | null;
  agent_notes: string | null;
  preferred_times: string | null;
  move_in: string | null;
  months: number | null;
  budget_total: number | null;
  situation: string | null;
  home_time_zone: string | null;
  city_id: string | null;
  assigned_agent_id: string | null;
  transcript: { role: string; content: string }[];
  created_at: string;
  property_id: string | null;
  documents_received: string[];
  next_action_at: string | null;
  next_action_note: string | null;
  last_reply_at: string | null;
  properties: { slug: string; title: Record<string, string> } | null;
};


const INTENT_TONE = { visit: "brand", apply: "success", ask: "warning", contact: "neutral", assistant: "neutral" } as const;
const STATUS_TONE = { new: "danger", contacted: "brand", visit_scheduled: "success", closed: "neutral" } as const;

export function LeadsBoard({ lang, leads, me, isAdmin, agents, files = {}, activity = {}, now, siteUrl, p }: { lang: Locale; leads: Lead[]; me: string; isAdmin: boolean; agents: Record<string, string>; files?: Record<string, { id: string; doc_type: string; file_name: string }[]>; activity?: Record<string, ActivityEntry[]>; now: number; siteUrl: string; p: PanelCopy }) {
  const router = useRouter();
  const [status, setStatus] = useState<string>("open");
  const [intent, setIntent] = useState<string>("all");
  const [whose, setWhose] = useState<"mine" | "all">(isAdmin ? "all" : "mine");
  const [view, setView] = useState<"list" | "board">("list");
  const [todo, setTodo] = useState(false);
  const [focus, setFocus] = useState<string | null>(null);
  const shown = leads.filter(
    (l) =>
      (focus ? l.id === focus : true) &&
      (status === "all" || (status === "open" ? l.status !== "closed" : l.status === status)) &&
      (intent === "all" || l.intent === intent) &&
      (whose === "all" || l.assigned_agent_id === me || !l.assigned_agent_id) &&
      (!todo || leadUrgency(l, now) !== null),
  );
  const todoCount = leads.filter((l) => (whose === "all" || l.assigned_agent_id === me || !l.assigned_agent_id) && leadUrgency(l, now)).length;
  const f = p.leads.follow;
  const homeLink = (l: Lead) => (l.properties ? `${siteUrl}/${["es", "pt", "en"].includes(l.lang) ? l.lang : "en"}/apartments/${l.properties.slug}?visita=1` : null);

  async function patch(id: string, body: object) {
    await panelApi(`/api/leads/${id}`, "PATCH", body).catch(() => alertError(p));
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-full bg-surface-sunk p-1" role="group">
          {(["mine", "all"] as const).map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={whose === w}
              onClick={() => setWhose(w)}
              className="ld-press h-9 rounded-full px-4 text-[14px] font-medium text-ink-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-card"
            >
              {w === "mine" ? p.leads.mine : p.leads.everyone}
            </button>
          ))}
        </div>
        <Select label={p.common.status} value={status} onChange={setStatus}>
          <option value="open">{p.leads.statuses.new} + {p.leads.statuses.contacted} + {p.leads.statuses.visit_scheduled}</option>
          <option value="all">{p.common.all}</option>
          {Object.entries(p.leads.statuses).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
        <Select label={p.leads.type} value={intent} onChange={setIntent}>
          <option value="all">{p.common.all}</option>
          {Object.entries(p.leads.intents).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </Select>
        <button type="button" aria-pressed={todo} onClick={() => setTodo(!todo)} className={`ld-btn ld-btn--sm ${todo ? "bg-telha text-white" : "ld-btn--secondary"}`}>
          <AlarmClock aria-hidden strokeWidth={1.75} />
          {f.today} ({todoCount})
        </button>
        <div className="ml-auto flex gap-1 rounded-full bg-surface-sunk p-1" role="group" aria-label={f.view}>
          {(["list", "board"] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => { setView(v); setFocus(null); }} className="ld-press flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium text-ink-muted aria-pressed:bg-surface aria-pressed:text-ink aria-pressed:shadow-card">
              {v === "list" ? <List aria-hidden size={16} strokeWidth={1.75} /> : <Columns3 aria-hidden size={16} strokeWidth={1.75} />}
              {v === "list" ? f.list : f.board}
            </button>
          ))}
        </div>
      </div>
      {focus && (
        <button type="button" className="ld-btn ld-btn--sm ld-btn--ghost self-start" onClick={() => { setFocus(null); setView("board"); }}>
          ← {f.back}
        </button>
      )}

      {view === "board" && !focus && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
          {(["new", "contacted", "visit_scheduled", "closed"] as const).map((col) => {
            const list = shown.filter((l) => l.status === col);
            return (
              <section key={col} aria-label={p.leads.statuses[col]} className="flex flex-col gap-2 rounded-xl bg-surface-sunk p-3">
                <h2 className="m-0 flex items-center justify-between text-[14px] font-semibold">
                  {p.leads.statuses[col]} <span className="font-normal text-ink-muted">{list.length}</span>
                </h2>
                {list.map((l) => {
                  const u = leadUrgency(l, now);
                  return (
                    <article key={l.id} className="flex flex-col gap-2 rounded-lg bg-surface p-3 shadow-card">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={INTENT_TONE[l.intent]}>{p.leads.intents[l.intent]}</Badge>
                        {u && <Badge tone="danger">{u.kind === "due" ? f.due : f.waiting.replace("{n}", String(Math.max(1, u.days)))}</Badge>}
                      </div>
                      <button type="button" className="m-0 truncate text-left text-[15px] font-semibold hover:underline" onClick={() => { setFocus(l.id); setView("list"); }}>
                        {l.full_name || l.email}
                      </button>
                      {l.properties && <span className="truncate text-[13px] text-ink-muted">{l.properties.title[lang] ?? l.properties.slug}</span>}
                      {l.next_action_note && <span className="truncate text-[13px]">→ {l.next_action_note}</span>}
                      <label className="sr-only" htmlFor={`bst-${l.id}`}>{f.move}</label>
                      <select id={`bst-${l.id}`} value={l.status} onChange={(e) => patch(l.id, { status: e.target.value })} className="ld-field__control ld-field__control--sm">
                        {Object.entries(p.leads.statuses).map(([k, v]) => (
                          <option key={k} value={k}>{v}</option>
                        ))}
                      </select>
                    </article>
                  );
                })}
              </section>
            );
          })}
        </div>
      )}

      {shown.length === 0 && <p className="body m-0 rounded-xl bg-surface-sunk p-8 text-ink-muted">{p.common.empty}</p>}

      {(view === "list" || focus) && <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {shown.map((l) => (
          <li key={l.id} className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={INTENT_TONE[l.intent]}>{p.leads.intents[l.intent]}</Badge>
                  <Badge tone={STATUS_TONE[l.status]}>{p.leads.statuses[l.status]}</Badge>
                  <span className="text-[13px] text-ink-muted">
                    {formatDate(l.created_at.slice(0, 10), lang)} · {l.lang.toUpperCase()}
                  </span>
                  {(() => {
                    const u = leadUrgency(l, now);
                    return u ? <Badge tone="danger">{u.kind === "due" ? f.due : f.waiting.replace("{n}", String(Math.max(1, u.days)))}</Badge> : null;
                  })()}
                </div>
                <h2 className="m-0 text-[17px] font-semibold">{l.full_name || l.email}</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
                  <a href={`mailto:${l.email}`} className="flex items-center gap-1.5 text-brand underline-offset-2 hover:underline">
                    <Mail aria-hidden size={14} strokeWidth={1.75} />
                    {l.email}
                  </a>
                  {l.phone && (
                    <a href={`tel:${l.phone}`} className="flex items-center gap-1.5 text-ink underline-offset-2 hover:underline">
                      <Phone aria-hidden size={14} strokeWidth={1.75} />
                      {l.phone}
                    </a>
                  )}
                </div>
                {l.properties && (
                  <p className="m-0 truncate text-[14px] text-ink-muted lg:hidden">{l.properties.title[lang] ?? l.properties.slug}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`st-${l.id}`}>{p.common.status}</label>
                <select
                  id={`st-${l.id}`}
                  value={l.status}
                  onChange={(e) => patch(l.id, { status: e.target.value })}
                  className="ld-field__control ld-field__control--sm"
                >
                  {Object.entries(p.leads.statuses).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                {isAdmin ? (
                  <label className="flex items-center gap-2 text-[13px] text-ink-muted">
                    {p.leads.assign}
                    <select
                      value={l.assigned_agent_id ?? ""}
                      onChange={(e) => patch(l.id, { assignedAgentId: e.target.value || null })}
                      className="ld-field__control ld-field__control--sm"
                    >
                      <option value="">{p.common.unassigned}</option>
                      {Object.entries(agents).map(([id, name]) => (
                        <option key={id} value={id}>{id === me ? `${name} (${p.common.you})` : name}</option>
                      ))}
                    </select>
                  </label>
                ) : l.assigned_agent_id === me ? (
                  <span className="text-[13px] text-ink-muted">{p.common.assignedTo} {p.common.you}</span>
                ) : (
                  <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => patch(l.id, { assignToMe: true })}>
                    {p.common.assignToMe}
                  </button>
                )}
              </div>
            </div>

            <MoreDetails show={p.common.showMore} hide={p.common.showLess}>
            <dl className="m-0 grid gap-x-6 gap-y-2 text-[14px] sm:grid-cols-2">
              {l.properties && (
                <Fact label={p.leads.home}>
                  <Link href={`/${lang}/apartments/${l.properties.slug}`} className="underline underline-offset-2" target="_blank">
                    {l.properties.title[lang] ?? l.properties.slug}
                  </Link>
                </Fact>
              )}
              {l.preferred_times && <Fact label={p.leads.times}>{l.preferred_times}</Fact>}
              {l.move_in && <Fact label={p.leads.moveIn}>{formatDate(l.move_in, lang)}{l.months ? ` · ${l.months} ${p.leads.months}` : ""}</Fact>}
              {l.budget_total && <Fact label={p.leads.budget}>{formatEUR(l.budget_total, lang)}</Fact>}
              {l.situation && <Fact label={p.leads.situation}>{p.tenants.situations[l.situation as keyof typeof p.tenants.situations] ?? l.situation}</Fact>}
              {l.home_time_zone && <Fact label={p.leads.tz}>{l.home_time_zone}</Fact>}
              {l.assigned_agent_id && l.assigned_agent_id !== me && (
                <Fact label={p.common.assignedTo}>{agents[l.assigned_agent_id] ?? "—"}</Fact>
              )}
            </dl>

            {l.notes && <p className="body m-0 whitespace-pre-wrap rounded-lg bg-surface-sunk p-4">{l.notes}</p>}

            {(l.next_action_at || l.last_reply_at) && (
              <p className="m-0 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {l.next_action_at && (
                  <span className={Date.parse(l.next_action_at) <= now ? "font-semibold text-telha" : ""}>
                    {f.next}: {formatDate(l.next_action_at.slice(0, 10), lang)}{l.next_action_note ? ` · ${l.next_action_note}` : ""}
                  </span>
                )}
                {l.last_reply_at && <span className="text-ink-muted">{f.lastReply}: {formatDate(l.last_reply_at.slice(0, 10), lang)}</span>}
              </p>
            )}

            {l.transcript?.length > 0 && (
              <details className="text-[14px]">
                <summary className="cursor-pointer font-semibold text-brand">{p.leads.transcript}</summary>
                <ol className="m-0 mt-2 flex list-none flex-col gap-1.5 p-0">
                  {l.transcript.map((m, i) => (
                    <li key={i} className={m.role === "user" ? "font-medium" : "text-ink-muted"}>
                      {m.role === "user" ? "→ " : "← "}
                      {m.content}
                    </li>
                  ))}
                </ol>
              </details>
            )}

            {(l.intent === "apply" || l.intent === "visit" || l.intent === "assistant") && (
              <Documents lead={l} files={files[l.email.toLowerCase()] ?? []} p={p} onChange={(docs) => patch(l.id, { documentsReceived: docs })} />
            )}

            <NotesField url={`/api/leads/${l.id}`} initial={l.agent_notes ?? ""} p={p} />

            <ActivityList entries={activity[l.id] ?? []} lang={lang} p={p} />
            </MoreDetails>

            <div className="flex flex-wrap gap-2">
            {l.status !== "closed" && (
              <ReplyDialog
                leadId={l.id}
                lang={l.lang}
                name={l.full_name || l.email}
                agent={agents[me] ?? "Landed"}
                home={l.properties ? (l.properties.title[l.lang] ?? l.properties.title.en ?? null) : null}
                link={homeLink(l)}
                docs={(requiredDocuments[(l.situation ?? "employed") as keyof typeof requiredDocuments] ?? requiredDocuments.employed).filter((d) => !(l.documents_received ?? []).includes(d)).map((d) => p.docs[d as keyof typeof p.docs] ?? d)}
                p={p}
              />
            )}
            {l.intent !== "contact" && l.status !== "closed" && (
              <ScheduleVisit
                lang={lang}
                p={p}
                target={{
                  leadId: l.id,
                  propertyId: l.property_id,
                  name: l.full_name || l.email,
                  email: l.email,
                  timeZone: l.home_time_zone,
                  lang: l.lang,
                  homeTitle: l.properties?.title[lang] ?? null,
                }}
              />
            )}
            {l.property_id && l.status !== "closed" && (
              <Link
                href={`/${lang}/panel/rentals?person=${encodeURIComponent(l.email.toLowerCase())}&property=${l.property_id}`}
                className="ld-btn ld-btn--sm ld-btn--secondary self-start"
              >
                <KeyRound aria-hidden strokeWidth={1.75} />
                {p.tenants.rentedHere}
              </Link>
            )}
            {l.status !== "closed" && <NextAction leadId={l.id} at={l.next_action_at} note={l.next_action_note} now={now} p={p} />}
            </div>
          </li>
        ))}
      </ul>}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 text-ink-muted">{label}:</dt>
      <dd className="m-0">{children}</dd>
    </div>
  );
}

export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-[14px]">
      <span className="text-ink-muted">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="ld-field__control ld-field__control--sm">
        {children}
      </select>
    </label>
  );
}

export function alertError(p: PanelCopy) {
  // Non-blocking: announce in the page instead of window.alert
  const el = document.getElementById("panel-status");
  if (el) el.textContent = p.common.error;
}

/** Checklist of the documents this person needs (by situation); ticks save straight away. */
function Documents({ lead, files, p, onChange }: { lead: Lead; files: { id: string; doc_type: string; file_name: string }[]; p: PanelCopy; onChange: (docs: string[]) => void }) {
  const situation = (lead.situation ?? "employed") as keyof typeof requiredDocuments;
  const needed = requiredDocuments[situation] ?? requiredDocuments.employed;
  const [got, setGot] = useState<string[]>(lead.documents_received ?? []);
  const label = p.tenants.situations[situation as keyof typeof p.tenants.situations] ?? situation;
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-[13px] font-semibold text-ink-muted">
        {p.leads.docs} · {got.filter((d) => needed.includes(d)).length}/{needed.length}{" "}
        <span className="font-normal">({p.leads.docsFor.replace("{situation}", label.toLowerCase())})</span>
      </legend>
      <div className="flex flex-wrap gap-2">
        {needed.map((d) => (
          <label key={d} className="ld-chip ld-chip--check">
            <input
              type="checkbox"
              className="sr-only"
              checked={got.includes(d)}
              onChange={(e) => {
                const next = e.target.checked ? [...got, d] : got.filter((x) => x !== d);
                setGot(next);
                onChange(next);
              }}
            />
            {p.docs[d as keyof typeof p.docs] ?? d}
          </label>
        ))}
      </div>
      {files.length > 0 && (
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-[13px]">
          {files.map((f) => (
            <li key={f.id}>
              <a href={`/api/documents/${f.id}`} target="_blank" className="text-brand underline underline-offset-2">
                {p.docs[f.doc_type as keyof typeof p.docs] ?? f.doc_type}: {f.file_name}
              </a>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
