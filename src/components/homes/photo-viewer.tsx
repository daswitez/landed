"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { tpl } from "@/lib/tpl";

export type ViewerPhoto = { src: string; alt: string };
export type ViewerLabels = { title: string; close: string; prev: string; next: string; counter: string; slide: string };

const OPEN_EVENT = "ld:photos";

/** Opens the photo viewer at a given photo (any component on the page can call this). */
export function openPhotos(index = 0) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { index } }));
}

/** Button that opens the viewer. Renders as a plain button so it can wrap a tile or be a pill. */
export function OpenPhotosButton({ index = 0, className, label, children }: { index?: number; className?: string; label?: string; children?: React.ReactNode }) {
  return (
    <button type="button" className={className} aria-label={label} onClick={() => openPhotos(index)}>
      {children}
    </button>
  );
}

/**
 * Full-screen photo viewer: native <dialog> (Esc / back gesture / click outside close it),
 * a natively scrollable scroll-snap track (swipe on touch, arrow keys when focused),
 * previous/next buttons that loop, and a polite "3 of 8" status after scrolling settles.
 */
export function PhotoViewer({ photos, t }: { photos: ViewerPhoto[]; t: ViewerLabels }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const [announce, setAnnounce] = useState("");
  const n = photos.length;

  const nearest = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 0;
    return Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  }, []);

  const goTo = useCallback((i: number, smooth = true) => {
    const track = trackRef.current;
    if (!track || !n) return;
    const target = ((i % n) + n) % n;
    setCurrent(target);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: target * track.clientWidth, behavior: smooth && !reduce ? "smooth" : "instant" });
  }, [n]);

  // Open from anywhere on the page
  useEffect(() => {
    const onOpen = (e: Event) => {
      const index = (e as CustomEvent<{ index: number }>).detail?.index ?? 0;
      const dialog = dialogRef.current;
      if (!dialog) return;
      if (!dialog.open) dialog.showModal();
      setAnnounce("");
      requestAnimationFrame(() => goTo(index, false));
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, [goTo]);

  // Keep counter in sync with direct swipes; announce once scrolling settles
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      const i = nearest();
      setCurrent(i);
      setAnnounce(tpl(t.counter, { i: i + 1, n }));
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setCurrent(nearest()));
      if (!("onscrollend" in window)) {
        clearTimeout(timer);
        timer = setTimeout(settle, 120);
      }
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("scrollend", settle);
    return () => {
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("scrollend", settle);
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [nearest, n, t.counter]);

  if (!n) return null;
  return (
    <dialog ref={dialogRef} className="ld-viewer" aria-labelledby="ld-viewer-title" {...({ closedby: "any" } as object)}>
      <div className="ld-viewer__bar">
        <h2 id="ld-viewer-title" className="m-0 text-[15px] font-semibold">{t.title}</h2>
        <p className="m-0 text-[14px] tabular-nums text-white/75" aria-hidden>{current + 1} / {n}</p>
        <form method="dialog">
          <button type="submit" className="ld-viewer__btn" aria-label={t.close}>
            <X aria-hidden size={20} strokeWidth={1.75} />
          </button>
        </form>
      </div>

      <div className="ld-viewer__stage">
        {n > 1 && (
          <div className="ld-viewer__controls">
            <button type="button" className="ld-viewer__btn" aria-label={t.prev} onClick={() => goTo(nearest() - 1)}>
              <ChevronLeft aria-hidden size={22} strokeWidth={1.75} />
            </button>
            <button type="button" className="ld-viewer__btn" aria-label={t.next} onClick={() => goTo(nearest() + 1)}>
              <ChevronRight aria-hidden size={22} strokeWidth={1.75} />
            </button>
          </div>
        )}
        <div ref={trackRef} className="ld-viewer__track" tabIndex={0} role="group" aria-label={t.title}>
          {photos.map((p, i) => (
            <figure key={p.src} className="ld-viewer__slide" role="group" aria-roledescription={t.slide} aria-label={tpl(t.counter, { i: i + 1, n })}>
              <Image src={p.src} alt={p.alt} fill quality={90} sizes="100vw" className="object-contain" loading={i < 2 ? "eager" : "lazy"} />
            </figure>
          ))}
        </div>
      </div>

      {n > 1 && (
        <nav className="ld-viewer__dots" aria-label={t.title}>
          {photos.map((p, i) => (
            <button key={p.src} type="button" aria-label={tpl(t.counter, { i: i + 1, n })} aria-current={i === current ? "true" : undefined} onClick={() => goTo(i)} />
          ))}
        </nav>
      )}
      <p className="sr-only" role="status" aria-live="polite">{announce}</p>
    </dialog>
  );
}
