"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, MapPin, Phone, Plus } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatDate, formatEUR } from "@/lib/format";
import { Badge } from "./panel-shell";
import { NotesField } from "./notes-field";
import { alertError, Select } from "./leads-board";
import { panelApi } from "./api";

export type OwnerRequest = {
  id: string;
  status: "new" | "contacted" | "visit_scheduled" | "converted" | "declined";
  full_name: string;
  email: string;
  phone: string | null;
  lang: string;
  city_id: string;
  address: string;
  property_type: "studio" | "t1" | "t2" | "t3";
  furnished: "yes" | "partly" | "no" | null;
  available_from: string | null;
  expected_rent: number | null;
  message: string | null;
  assigned_agent_id: string | null;
  agent_notes: string | null;
  created_at: string;
  properties: { id: string; title: Record<string, string>; status: string }[] | null;
};

const TONE = { new: "danger", contacted: "brand", visit_scheduled: "success", converted: "success", declined: "neutral" } as const;

export function RequestsBoard({ lang, requests, me, cities, p }: { lang: Locale; requests: OwnerRequest[]; me: string; cities: Record<string, string>; p: PanelCopy }) {
  const router = useRouter();
  const [status, setStatus] = useState("open");
  const shown = requests.filter((r) => (status === "all" ? true : status === "open" ? !["converted", "declined"].includes(r.status) : r.status === status));

  async function patch(id: string, body: object) {
    await panelApi(`/api/owner-requests/${id}`, "PATCH", body).catch(() => alertError(p));
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Select label={p.common.status} value={status} onChange={setStatus}>
        <option value="open">{p.requests.statuses.new} + {p.requests.statuses.contacted} + {p.requests.statuses.visit_scheduled}</option>
        <option value="all">{p.common.all}</option>
        {Object.entries(p.requests.statuses).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </Select>

      {shown.length === 0 && <p className="body m-0 rounded-xl bg-surface-sunk p-8 text-ink-muted">{p.common.empty}</p>}

      <ul className="m-0 flex list-none flex-col gap-3 p-0">
        {shown.map((r) => (
          <li key={r.id} className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONE[r.status]}>{p.requests.statuses[r.status]}</Badge>
                  <Badge tone="brand">{p.requests.types[r.property_type]}</Badge>
                  <span className="text-[13px] text-ink-muted">
                    {formatDate(r.created_at.slice(0, 10), lang)} · {r.lang.toUpperCase()}
                  </span>
                </div>
                <h2 className="m-0 text-[17px] font-semibold">{r.full_name}</h2>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px]">
                  <a href={`mailto:${r.email}`} className="flex items-center gap-1.5 text-brand underline-offset-2 hover:underline">
                    <Mail aria-hidden size={14} strokeWidth={1.75} />
                    {r.email}
                  </a>
                  {r.phone && (
                    <a href={`tel:${r.phone}`} className="flex items-center gap-1.5 underline-offset-2 hover:underline">
                      <Phone aria-hidden size={14} strokeWidth={1.75} />
                      {r.phone}
                    </a>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={p.common.status}
                  value={r.status}
                  onChange={(e) => patch(r.id, { status: e.target.value })}
                  className="ld-field__control ld-field__control--sm"
                >
                  {Object.entries(p.requests.statuses).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                {r.assigned_agent_id === me ? (
                  <span className="text-[13px] text-ink-muted">{p.common.assignedTo} {p.common.you}</span>
                ) : (
                  <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary" onClick={() => patch(r.id, { assignToMe: true })}>
                    {p.common.assignToMe}
                  </button>
                )}
              </div>
            </div>

            <p className="m-0 flex items-start gap-2 text-[15px]">
              <MapPin aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
              {r.address} · {cities[r.city_id] ?? r.city_id}
            </p>
            <div className="flex flex-wrap gap-2 text-[13px]">
              {r.furnished && <Badge>{p.requests.furnished[r.furnished]}</Badge>}
              {r.expected_rent && <Badge>{p.requests.expected}: {formatEUR(r.expected_rent, lang)}</Badge>}
              {r.available_from && <Badge>{p.requests.available}: {formatDate(r.available_from, lang)}</Badge>}
            </div>
            {r.message && <p className="body m-0 whitespace-pre-wrap rounded-lg bg-surface-sunk p-4">{r.message}</p>}

            <NotesField url={`/api/owner-requests/${r.id}`} initial={r.agent_notes ?? ""} p={p} />

            {r.properties?.map((h) => (
              <Link
                key={h.id}
                href={`/${lang}/panel/properties/${h.id}`}
                className="flex items-center gap-2 self-start rounded-lg bg-success-100 px-3 py-2 text-[14px] text-success no-underline"
              >
                <Badge tone="success">{p.properties.statuses[h.status as keyof typeof p.properties.statuses] ?? h.status}</Badge>
                {h.title[lang] ?? h.title.en}
              </Link>
            ))}

            {r.status !== "converted" && r.status !== "declined" && (
              <Link href={`/${lang}/panel/properties/new?request=${r.id}`} className="ld-btn ld-btn--sm ld-btn--primary self-start">
                <Plus aria-hidden strokeWidth={1.75} />
                {p.requests.register}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
