"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, Check, KeyRound, Pencil, Star, Trash2, Undo2 } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatEUR } from "@/lib/format";
import { Badge } from "./panel-shell";
import { alertError, Select } from "./leads-board";
import { panelApi } from "./api";

export type PropertyRow = {
  id: string;
  slug: string;
  status: "draft" | "pending_review" | "published" | "reserved" | "rented" | "archived";
  title: Record<string, string>;
  neighborhood: string;
  city: string;
  total_monthly: number;
  bedrooms: number;
  featured: boolean;
  photos: number;
  cover: string | null;
  agent: string;
  mine: boolean;
};

const TONE = { draft: "neutral", pending_review: "warning", published: "success", reserved: "brand", rented: "brand", archived: "neutral" } as const;

export function PropertiesTable({ lang, rows, isAdmin, p }: { lang: Locale; rows: PropertyRow[]; isAdmin: boolean; p: PanelCopy }) {
  const router = useRouter();
  const [status, setStatus] = useState(isAdmin && rows.some((r) => r.status === "pending_review") ? "pending_review" : "all");
  const [busy, setBusy] = useState<string | null>(null);
  const shown = rows.filter((r) => status === "all" || r.status === status);

  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  async function act(id: string, run: () => Promise<unknown>) {
    setBusy(id);
    await run().catch((e: Error) => {
      alertError(p);
      const el = document.getElementById("panel-status");
      if (el && /demo/i.test(e.message)) el.textContent = p.properties.demoNo;
    });
    setBusy(null);
    setConfirmDelete(null);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Select label={p.common.status} value={status} onChange={setStatus}>
        <option value="all">{p.common.all}</option>
        {Object.entries(p.properties.statuses).map(([k, v]) => (
          <option key={k} value={k}>{v} ({rows.filter((r) => r.status === k).length})</option>
        ))}
      </Select>

      {shown.length === 0 && <p className="body m-0 rounded-xl bg-surface-sunk p-8 text-ink-muted">{p.common.empty}</p>}

      <ul className="m-0 flex list-none flex-col gap-2 p-0">
        {shown.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 rounded-xl bg-surface p-3 shadow-card sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded-md bg-surface-sunk">
                {r.cover && (
                  // eslint-disable-next-line @next/next/no-img-element -- small panel thumbnail from Storage
                  <img src={r.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </span>
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONE[r.status]}>{p.properties.statuses[r.status]}</Badge>
                  {r.featured && (
                    <Badge tone="warning">
                      <Star aria-hidden size={12} className="mr-1 fill-current" />
                      {p.properties.featured}
                    </Badge>
                  )}
                </div>
                <strong className="truncate text-[15px] font-semibold">{r.title[lang] ?? r.title.en}</strong>
                <span className="text-[13px] text-ink-muted">
                  {r.neighborhood} · {r.city} · {formatEUR(r.total_monthly, lang)} · {r.photos} {p.properties.photos} · {r.agent}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && r.status === "pending_review" && (
                <>
                  <button
                    type="button"
                    disabled={busy === r.id}
                    className="ld-btn ld-btn--sm ld-btn--primary"
                    onClick={() => act(r.id, () => panelApi(`/api/properties/${r.id}/review`, "POST", { decision: "approve" }))}
                  >
                    <Check aria-hidden strokeWidth={2} />
                    {p.properties.approve}
                  </button>
                  <button
                    type="button"
                    disabled={busy === r.id}
                    className="ld-btn ld-btn--sm ld-btn--secondary"
                    onClick={() => act(r.id, () => panelApi(`/api/properties/${r.id}/review`, "POST", { decision: "reject" }))}
                  >
                    <Undo2 aria-hidden strokeWidth={1.75} />
                    {p.properties.reject}
                  </button>
                </>
              )}
              {r.status === "draft" && (r.mine || isAdmin) && (
                <button
                  type="button"
                  disabled={busy === r.id}
                  className="ld-btn ld-btn--sm ld-btn--secondary"
                  onClick={() => act(r.id, () => panelApi(`/api/properties/${r.id}`, "PATCH", { status: "pending_review" }))}
                >
                  {p.properties.submit}
                </button>
              )}
              {isAdmin && r.status === "published" && (
                <label className="flex items-center gap-2 text-[13px]">
                  <input
                    type="checkbox"
                    checked={r.featured}
                    disabled={busy === r.id}
                    onChange={(e) => act(r.id, () => panelApi(`/api/properties/${r.id}`, "PATCH", { featured: e.target.checked }))}
                    className="h-4 w-4 accent-[var(--brand)]"
                  />
                  {p.properties.featured}
                </label>
              )}
              {r.status === "published" && (
                <Link href={`/${lang}/panel/rentals?property=${r.id}`} className="ld-btn ld-btn--sm ld-btn--secondary">
                  <KeyRound aria-hidden strokeWidth={1.75} />
                  {p.properties.markRented}
                </Link>
              )}
              {(r.status === "published" || r.status === "reserved") && (
                <Link href={`/${lang}/apartments/${r.slug}`} target="_blank" className="ld-btn ld-btn--sm ld-btn--ghost">
                  {p.common.view}
                </Link>
              )}
              <Link href={`/${lang}/panel/properties/${r.id}`} className="ld-btn ld-btn--sm ld-btn--ghost" aria-label={`${p.common.edit}: ${r.title[lang] ?? r.slug}`}>
                <Pencil aria-hidden strokeWidth={1.75} />
                {p.common.edit}
              </Link>
              {(r.mine || isAdmin) && r.status !== "archived" && r.status !== "rented" && (
                <button
                  type="button"
                  className="ld-btn ld-btn--sm ld-btn--ghost"
                  title={p.properties.archiveHint}
                  disabled={busy === r.id}
                  onClick={() => act(r.id, () => panelApi(`/api/properties/${r.id}`, "PATCH", { status: "archived" }))}
                >
                  <Archive aria-hidden strokeWidth={1.75} />
                  {p.properties.archive}
                </button>
              )}
              {(r.mine || isAdmin) && r.status === "archived" && (
                <button
                  type="button"
                  className="ld-btn ld-btn--sm ld-btn--secondary"
                  disabled={busy === r.id}
                  onClick={() => act(r.id, () => panelApi(`/api/properties/${r.id}`, "PATCH", { status: "draft" }))}
                >
                  <ArchiveRestore aria-hidden strokeWidth={1.75} />
                  {p.properties.unarchive}
                </button>
              )}
              {isAdmin && r.status === "archived" && (
                <button
                  type="button"
                  className={`ld-btn ld-btn--sm ${confirmDelete === r.id ? "bg-telha text-white" : "ld-btn--ghost"}`}
                  disabled={busy === r.id}
                  onBlur={() => setConfirmDelete((c) => (c === r.id ? null : c))}
                  onClick={() =>
                    confirmDelete === r.id
                      ? act(r.id, () => panelApi(`/api/properties/${r.id}`, "DELETE"))
                      : setConfirmDelete(r.id)
                  }
                >
                  <Trash2 aria-hidden strokeWidth={1.75} />
                  {confirmDelete === r.id ? p.properties.removeConfirm : p.properties.remove}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
