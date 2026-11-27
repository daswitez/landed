"use client";

import { useRef } from "react";
import { Play, X } from "lucide-react";
import { openPhotos } from "./photo-viewer";

/** YouTube / Vimeo links become privacy-friendly embeds; anything else is played as a file. */
function toEmbed(url: string): { kind: "iframe" | "file"; src: string } {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtu.be") return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${u.pathname.slice(1)}?autoplay=1&rel=0` };
    if (host.endsWith("youtube.com")) {
      const id = u.searchParams.get("v") ?? u.pathname.split("/").pop();
      return { kind: "iframe", src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` };
    }
    if (host === "vimeo.com") return { kind: "iframe", src: `https://player.vimeo.com/video/${u.pathname.split("/").filter(Boolean).pop()}?autoplay=1&dnt=1` };
  } catch {}
  return { kind: "file", src: url };
}

/**
 * The play button of the "unedited video" section. With a video it opens a player dialog
 * (nothing loads until then); without one it opens the photo tour instead.
 */
export function VideoTour({ url, label, close, title, children }: { url?: string; label: string; close: string; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const embed = url ? toEmbed(url) : null;

  const open = () => {
    if (!embed) return openPhotos(0);
    const dialog = ref.current;
    const box = holder.current;
    if (!dialog || !box) return;
    // Mount the player on open and remove it on close, so audio stops and nothing loads up front
    box.replaceChildren();
    if (embed.kind === "iframe") {
      const f = document.createElement("iframe");
      f.src = embed.src;
      f.title = title;
      f.allow = "autoplay; fullscreen; picture-in-picture";
      f.allowFullscreen = true;
      box.append(f);
    } else {
      const v = document.createElement("video");
      v.src = embed.src;
      v.controls = true;
      v.autoplay = true;
      v.playsInline = true;
      box.append(v);
    }
    dialog.showModal();
  };

  return (
    <>
      <button type="button" onClick={open} aria-label={label} className="group absolute inset-0 grid place-items-center">
        {children}
        <span className="grid h-20 w-20 place-items-center rounded-full bg-white/95 text-ink shadow-float transition-transform duration-200 ease-(--ease-out) group-hover:scale-105 group-active:scale-95 motion-reduce:transform-none">
          <Play aria-hidden size={30} strokeWidth={1.75} className="translate-x-0.5" />
        </span>
      </button>
      {embed && (
        <dialog ref={ref} className="ld-viewer ld-viewer--video" aria-label={title} onClose={() => holder.current?.replaceChildren()} {...({ closedby: "any" } as object)}>
          <div className="ld-viewer__bar">
            <h2 className="m-0 text-[15px] font-semibold">{title}</h2>
            <span />
            <form method="dialog">
              <button type="submit" className="ld-viewer__btn" aria-label={close}>
                <X aria-hidden size={20} strokeWidth={1.75} />
              </button>
            </form>
          </div>
          <div ref={holder} className="ld-viewer__video" />
        </dialog>
      )}
    </>
  );
}
