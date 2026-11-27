"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Trash2, Upload } from "lucide-react";
import type { PanelCopy } from "@/lib/panel-copy";

export type DocRow = { id: string; doc_type: string; file_name: string };
const TYPES = ["lease", "passport", "contract", "payslips_3", "tax_return", "bank_statements_3", "enrolment", "guarantor", "other"] as const;

/**
 * Papers of a rental. Staff upload them (useful when the tenant has no account or sent them
 * by email); the tenant sees them in their account if their email matches. Documents the
 * tenant uploaded from their own account are listed too, read-only.
 */
export function RentalDocs({ rentalId, docs, accountDocs, p, startOpen = false }: { rentalId: string; docs: DocRow[]; accountDocs: DocRow[]; p: PanelCopy; startOpen?: boolean }) {
  const d = p.rentals.docs;
  const router = useRouter();
  const [type, setType] = useState<(typeof TYPES)[number]>("lease");
  const [state, setState] = useState<"idle" | "uploading" | "error" | "tooBig">("idle");
  const label = (t: string) => (d.types as Record<string, string>)[t] ?? (p.docs as Record<string, string>)[t] ?? t;

  async function upload(file: File) {
    if (file.size > 10 * 1024 * 1024) return setState("tooBig");
    setState("uploading");
    const form = new FormData();
    form.set("file", file);
    form.set("docType", type);
    const res = await fetch(`/api/rentals/${rentalId}/documents`, { method: "POST", body: form }).catch(() => null);
    setState(res?.ok ? "idle" : "error");
    router.refresh();
  }

  async function remove(id: string) {
    const res = await fetch(`/api/rental-documents/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) setState("error");
    router.refresh();
  }

  return (
    <details className="w-full rounded-lg bg-surface-sunk px-3 py-2 text-[14px]" open={startOpen}>
      <summary className="cursor-pointer font-semibold">
        {d.title} ({docs.length + accountDocs.length})
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        {docs.length + accountDocs.length === 0 && <p className="m-0 text-ink-muted">{d.empty}</p>}
        {docs.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
            {docs.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-2">
                <a href={`/api/rental-documents/${x.id}`} target="_blank" className="flex min-w-0 items-center gap-2 text-brand underline-offset-2 hover:underline">
                  <FileText aria-hidden size={15} strokeWidth={1.75} className="shrink-0" />
                  <span className="truncate">{label(x.doc_type)}: {x.file_name}</span>
                </a>
                <button type="button" aria-label={`${d.remove}: ${x.file_name}`} className="ld-btn ld-btn--sm ld-btn--ghost" onClick={() => remove(x.id)}>
                  <Trash2 aria-hidden strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {accountDocs.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-semibold text-ink-muted">{d.fromAccount}</span>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {accountDocs.map((x) => (
                <li key={x.id}>
                  <a href={`/api/documents/${x.id}`} target="_blank" className="flex items-center gap-2 text-brand underline-offset-2 hover:underline">
                    <FileText aria-hidden size={15} strokeWidth={1.75} />
                    {label(x.doc_type)}: {x.file_name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap items-end gap-2">
          <label className="ld-field">
            <span className="ld-field__label">{d.type}</span>
            <select value={type} onChange={(e) => setType(e.target.value as (typeof TYPES)[number])} className="ld-field__control ld-field__control--sm">
              {TYPES.map((t) => (
                <option key={t} value={t}>{label(t)}</option>
              ))}
            </select>
          </label>
          <label className="ld-btn ld-btn--sm ld-btn--secondary cursor-pointer">
            <Upload aria-hidden strokeWidth={1.75} />
            {state === "uploading" ? d.uploading : d.upload}
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp,image/heic"
              className="sr-only"
              disabled={state === "uploading"}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
          </label>
          <span role="status" className="text-[13px] text-telha">
            {state === "error" ? p.common.error : state === "tooBig" ? d.tooBig : ""}
          </span>
        </div>
        <p className="m-0 text-[12px] text-ink-muted">{d.hint}</p>
      </div>
    </details>
  );
}
