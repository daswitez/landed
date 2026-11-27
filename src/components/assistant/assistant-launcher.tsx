"use client";

import { usePathname } from "next/navigation";
import { Sparkles } from "lucide-react";

const HOME_PAGE = /^\/(en|pt|es)\/apartments\/([a-z0-9-]+)\/?$/;

/**
 * Floating "Ask the assistant" button on every public page (not in the staff panel or auth screens).
 * On a listing it opens the chat already knowing which home you're looking at.
 */
export function AssistantLauncher({ label }: { label: string }) {
  const path = usePathname() ?? "";
  if (/^\/(en|pt|es)\/(panel|sign-in|sign-up|forgot-password|reset-password)(\/|$)/.test(path)) return null;
  const slug = path.match(HOME_PAGE)?.[2] ?? null;

  return (
    <div className={`pointer-events-none fixed right-4 z-50 lg:bottom-6 lg:right-6 ${slug ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]" : "bottom-[max(1rem,env(safe-area-inset-bottom))]"}`}>
      <button
        type="button"
        aria-label={label}
        onClick={() => {
          const title = slug ? (document.querySelector("main h1")?.textContent?.trim() ?? "") : "";
          window.dispatchEvent(new CustomEvent("landed:assistant", { detail: slug ? { slug, title } : null }));
        }}
        className="ld-btn ld-btn--primary pointer-events-auto shadow-float max-sm:h-14 max-sm:w-14 max-sm:p-0"
      >
        <Sparkles aria-hidden strokeWidth={1.75} />
        <span className="max-sm:sr-only">{label}</span>
      </button>
    </div>
  );
}
