"use client";

import { useState } from "react";
import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatInZone } from "@/lib/zoned";
import { Badge } from "./panel-shell";

export type EmailRow = { id: string; to_email: string; subject: string; html: string; template: string; status: "sent" | "simulated" | "failed"; error: string | null; created_at: string };

const TONE = { sent: "success", simulated: "warning", failed: "danger" } as const;

export function EmailsBoard({ lang, emails, p }: { lang: Locale; emails: EmailRow[]; p: PanelCopy }) {
  const e = p.emails;
  const [open, setOpen] = useState<string | null>(null);
  if (!emails.length) return <p className="body m-0 rounded-xl bg-surface-sunk p-8 text-ink-muted">{p.common.empty}</p>;
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {emails.map((m) => (
        <li key={m.id} className="flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={TONE[m.status]}>{e.statuses[m.status]}</Badge>
                <Badge>{e.templates[m.template as keyof typeof e.templates] ?? m.template}</Badge>
                <span className="text-[13px] text-ink-muted">{formatInZone(m.created_at, lang)}</span>
              </div>
              <strong className="truncate text-[15px] font-semibold">{m.subject}</strong>
              <span className="truncate text-[13px] text-ink-muted">
                {e.to}: {m.to_email}
                {m.error ? ` · ${m.error}` : ""}
              </span>
            </div>
            <button type="button" className="ld-btn ld-btn--sm ld-btn--secondary shrink-0" aria-expanded={open === m.id} onClick={() => setOpen(open === m.id ? null : m.id)}>
              {open === m.id ? e.hide : e.preview}
            </button>
          </div>
          {open === m.id && (
            // Sandboxed preview: the email's HTML can't run scripts or touch the panel
            <iframe title={m.subject} srcDoc={m.html} sandbox="allow-popups allow-popups-to-escape-sandbox" className="h-[520px] w-full rounded-lg border border-line bg-[#f6f3ee]" />
          )}
        </li>
      ))}
    </ul>
  );
}
