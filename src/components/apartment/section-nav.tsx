"use client";

import { useEffect, useRef } from "react";

/**
 * In-page navigation that highlights the section in view.
 * Native CSS (scroll-target-group + :target-current) where supported,
 * IntersectionObserver elsewhere. aria-current mirrors the visual state.
 */
export function SectionNav({ label, items }: { label: string; items: { id: string; label: string }[] }) {
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const links = [...nav.querySelectorAll<HTMLAnchorElement>("a")];

    if (CSS.supports("scroll-target-group: auto")) {
      const sync = () => {
        const current = nav.querySelector("a:target-current");
        links.forEach((l) => l.setAttribute("aria-current", String(l === current)));
      };
      let frame = 0;
      const onScroll = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(sync);
      };
      sync();
      document.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        document.removeEventListener("scroll", onScroll);
        cancelAnimationFrame(frame);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = entry.target.id;
          links.forEach((l) => {
            const active = l.getAttribute("href") === `#${id}`;
                        l.setAttribute("aria-current", String(active));
          });
        }
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 },
    );
    items.forEach((i) => {
      const el = document.getElementById(i.id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [items]);

  return (
    <nav ref={navRef} aria-label={label} className="ld-section-nav">
      {items.map((i) => (
        <a key={i.id} href={`#${i.id}`}>
          {i.label}
        </a>
      ))}
    </nav>
  );
}
