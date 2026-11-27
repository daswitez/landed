"use client";

import { Heart } from "lucide-react";
import { useSaved } from "./saved-provider";

/**
 * Heart toggle. aria-pressed tells assistive tech whether the home is saved;
 * the visible label (in the "wide" variant) says what pressing it does.
 */
export function SaveButton({
  slug,
  label,
  savedLabel,
  variant = "icon",
  className = "",
}: {
  slug: string;
  label: string;
  savedLabel: string;
  variant?: "icon" | "wide";
  className?: string;
}) {
  const { isSaved, toggle } = useSaved();
  const saved = isSaved(slug);

  if (variant === "wide") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        onClick={() => toggle(slug)}
        className={`ld-btn ld-btn--ghost w-full ${saved ? "text-telha" : ""} ${className}`}
      >
        <Heart aria-hidden strokeWidth={1.75} className={saved ? "fill-current" : ""} />
        {saved ? savedLabel : label}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      title={saved ? savedLabel : label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle(slug);
      }}
      className={`grid h-10 w-10 place-items-center rounded-full bg-glass shadow-card backdrop-blur-md transition-transform hover:scale-105 active:scale-95 ${
        saved ? "text-telha" : "text-ink"
      } ${className}`}
    >
      <Heart aria-hidden size={19} strokeWidth={2} className={saved ? "fill-current" : ""} />
    </button>
  );
}
