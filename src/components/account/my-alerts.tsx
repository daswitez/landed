"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/format";
import { tpl } from "@/lib/tpl";

export type MyAlert = { id: string; label: string; last_notified_at: string | null };

export function MyAlerts({ lang, t, alerts }: { lang: Locale; t: Dictionary["auth"]["account"]["alerts"]; alerts: MyAlert[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <section aria-labelledby="my-alerts" className="flex flex-col gap-4">
      <h2 id="my-alerts" className="heading-l m-0">{t.title}</h2>
      {alerts.length === 0 ? (
        <p className="body-l m-0 rounded-xl bg-surface-sunk p-5 text-ink-muted sm:p-8">{t.empty}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {alerts.map((a) => (
            <li key={a.id} className={`flex items-center gap-3 rounded-xl bg-surface p-4 shadow-card ${busy === a.id ? "opacity-50" : ""}`}>
              <Bell aria-hidden size={18} strokeWidth={1.75} className="shrink-0 text-brand" />
              <div className="flex min-w-0 flex-1 flex-col">
                <strong className="truncate text-[15px] font-semibold">{a.label}</strong>
                {a.last_notified_at && <span className="text-[13px] text-ink-muted">{tpl(t.last, { date: formatDate(a.last_notified_at.slice(0, 10), lang) })}</span>}
              </div>
              <button
                type="button"
                aria-label={`${t.remove}: ${a.label}`}
                disabled={busy === a.id}
                onClick={async () => {
                  setBusy(a.id);
                  await fetch(`/api/alerts/${a.id}`, { method: "DELETE" }).catch(() => null);
                  setBusy(null);
                  router.refresh();
                }}
                className="ld-press grid h-9 w-9 place-items-center rounded-full hover:bg-surface-sunk"
              >
                <X aria-hidden size={17} strokeWidth={1.75} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
