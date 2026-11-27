"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Star, Trash2 } from "lucide-react";
import type { PanelCopy } from "@/lib/panel-copy";
import { tpl } from "@/lib/tpl";
import { panelApi } from "./api";

export type PanelPhoto = { id: string; src: string };

/** Upload, reorder (cover) and remove a home's photos. Conversion to WebP happens on the server. */
export function PhotoManager({ propertyId, photos, p }: { propertyId: string; photos: PanelPhoto[]; p: PanelCopy }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    setUploading(files.length);
    const form = new FormData();
    for (const f of files) form.append("files", f);
    try {
      await panelApi(`/api/properties/${propertyId}/images`, "POST", form);
      router.refresh();
    } catch (e) {
      setError(`${p.common.error} ${e instanceof Error ? e.message : ""}`);
    } finally {
      setUploading(0);
      if (input.current) input.current.value = "";
    }
  }

  async function act(id: string, run: () => Promise<unknown>) {
    setBusy(id);
    await run().catch(() => setError(p.common.error));
    setBusy(null);
    router.refresh();
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-surface p-5 shadow-card sm:p-6" aria-labelledby="photos-title">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-[560px] flex-col gap-1">
          <h2 id="photos-title" className="m-0 text-[18px] font-semibold">
            {p.photos.title} <span className="font-normal text-ink-muted">({photos.length})</span>
          </h2>
          <p className="body-s m-0 text-ink-muted">{p.photos.body}</p>
        </div>
        <label className="ld-btn ld-btn--primary cursor-pointer self-start has-[:disabled]:opacity-60">
          <ImagePlus aria-hidden strokeWidth={1.75} />
          {uploading ? tpl(p.photos.uploading, { n: uploading }) : p.photos.add}
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
            multiple
            disabled={uploading > 0}
            className="sr-only"
            onChange={(e) => upload(e.target.files)}
          />
        </label>
      </div>

      {error && (
        <p role="alert" className="m-0 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {error}
        </p>
      )}

      {photos.length === 0 ? (
        <p className="body m-0 rounded-lg bg-surface-sunk p-6 text-ink-muted">{p.photos.empty}</p>
      ) : (
        <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
          {photos.map((ph, i) => (
            <li key={ph.id} className={`relative overflow-hidden rounded-lg bg-surface-sunk ${busy === ph.id ? "opacity-50" : ""}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- panel preview straight from Storage */}
              <img src={ph.src} alt="" className="aspect-[4/3] w-full object-cover" loading="lazy" />
              {i === 0 && (
                <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-surface px-2 py-1 text-[12px] font-semibold shadow-card">
                  <Star aria-hidden size={12} className="fill-current text-[var(--warning-700)]" />
                  {p.photos.cover}
                </span>
              )}
              <div className="absolute inset-x-2 bottom-2 flex justify-end gap-1.5">
                {i > 0 && (
                  <button
                    type="button"
                    disabled={!!busy}
                    onClick={() => act(ph.id, () => panelApi(`/api/properties/${propertyId}/images/${ph.id}`, "PATCH", { cover: true }))}
                    className="ld-press rounded-full bg-surface px-3 py-1.5 text-[12px] font-semibold shadow-card"
                  >
                    {p.photos.makeCover}
                  </button>
                )}
                <button
                  type="button"
                  disabled={!!busy}
                  aria-label={p.photos.remove}
                  onClick={() => act(ph.id, () => panelApi(`/api/properties/${propertyId}/images/${ph.id}`, "DELETE"))}
                  className="ld-press grid h-8 w-8 place-items-center rounded-full bg-surface text-telha shadow-card"
                >
                  <Trash2 aria-hidden size={15} strokeWidth={1.75} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
