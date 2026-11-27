"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, FileText, Lock, Trash2, Upload } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate } from "@/lib/format";
import { tpl } from "@/lib/tpl";

export type MyDocument = { id: string; doc_type: string; file_name: string; created_at: string };

/**
 * Upload the documents your situation needs (private bucket). Each upload ticks the document
 * on your requests, so your agent doesn't have to ask again.
 */
export function MyDocuments({
  lang,
  t,
  needed,
  labels,
  situationLabel,
  docs,
  variant = "section",
}: {
  lang: Locale;
  t: Dictionary["auth"]["account"]["documents"];
  needed: string[];
  labels: Record<string, string>;
  situationLabel: string;
  docs: MyDocument[];
  variant?: "section" | "aside";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);

  async function upload(docType: string, file: File | undefined) {
    if (!file) return;
    setBusy(docType);
    setError(false);
    const form = new FormData();
    form.append("file", file);
    form.append("docType", docType);
    const res = await fetch("/api/documents", { method: "POST", body: form }).catch(() => null);
    setBusy(null);
    if (!res?.ok) setError(true);
    router.refresh();
  }

  async function remove(id: string) {
    setBusy(id);
    await fetch(`/api/documents/${id}`, { method: "DELETE" }).catch(() => null);
    setBusy(null);
    router.refresh();
  }

  const done = needed.filter((d) => docs.some((x) => x.doc_type === d)).length;
  return (
    <section aria-labelledby={variant === "section" ? "my-docs" : undefined} className="flex flex-col gap-4">
      {variant === "section" ? (
      <div className="flex flex-col gap-1">
        <h2 id="my-docs" className="heading-l m-0 flex items-center gap-3">
          {t.title}
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-sunk px-2.5 py-1 text-[12px] font-semibold text-ink-muted">
            <Lock aria-hidden size={12} strokeWidth={2} />
            {t.private}
          </span>
        </h2>
        <p className="body m-0 text-ink-muted">
          {t.body} {tpl(t.for, { situation: situationLabel.toLowerCase() })} · {done}/{needed.length}
        </p>
      </div>
      ) : (
        <p className="m-0 flex items-center gap-2 text-[14px] text-ink-muted">
          <Lock aria-hidden size={13} strokeWidth={2} />
          {t.body} · {done}/{needed.length}
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {t.error}
        </p>
      )}
      <ul className={`m-0 grid list-none gap-3 p-0 ${variant === "section" ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
        {needed.map((d) => {
          const mine = docs.filter((x) => x.doc_type === d);
          return (
            <li key={d} className="flex flex-col gap-3 rounded-xl bg-surface p-4 shadow-card">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-[15px] font-semibold">{labels[d] ?? d}</strong>
                {mine.length ? (
                  <span className="flex items-center gap-1 text-[13px] font-semibold text-success">
                    <CircleCheck aria-hidden size={15} strokeWidth={2} />
                    {t.done}
                  </span>
                ) : (
                  <span className="text-[13px] text-ink-muted">{t.pending}</span>
                )}
              </div>
              {mine.map((f) => (
                <div key={f.id} className="flex items-center gap-2 text-[13px]">
                  <FileText aria-hidden size={15} strokeWidth={1.75} className="shrink-0 text-ink-muted" />
                  <a href={`/api/documents/${f.id}`} target="_blank" className="min-w-0 flex-1 truncate underline-offset-2 hover:underline">
                    {f.file_name}
                  </a>
                  <span className="shrink-0 text-ink-muted">{formatDate(f.created_at.slice(0, 10), lang)}</span>
                  <button type="button" aria-label={`${t.remove}: ${f.file_name}`} disabled={busy === f.id} onClick={() => remove(f.id)} className="ld-press grid h-8 w-8 shrink-0 place-items-center rounded-full text-telha hover:bg-telha-100">
                    <Trash2 aria-hidden size={15} strokeWidth={1.75} />
                  </button>
                </div>
              ))}
              <label className="ld-btn ld-btn--sm ld-btn--secondary cursor-pointer self-start has-[:disabled]:opacity-60">
                <Upload aria-hidden strokeWidth={1.75} />
                {busy === d ? t.uploading : mine.length ? t.replace : t.upload}
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif"
                  className="sr-only"
                  disabled={busy === d}
                  onChange={(e) => {
                    upload(d, e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
