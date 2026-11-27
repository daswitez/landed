"use client";

import { Heart } from "lucide-react";
import { useSaved } from "./saved-provider";

/**
 * A short pop on the heart, played from the click itself, so hearts that load
 * already-saved never animate. WAAPI keeps it on the compositor.
 */
function pop(button: HTMLButtonElement) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  button.querySelector("svg")?.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.28)" }, { transform: "scale(1)" }],
    { duration: 360, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  );
}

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
  const { isSaved, signedIn, toggle } = useSaved();
  const saved = isSaved(slug);

  function onClick(e: React.MouseEvent<HTMLButtonElement>) {
    // Only celebrate when it will actually be saved (signed-out people get sent to sign in)
    if (!saved && signedIn) pop(e.currentTarget);
    toggle(slug);
  }

  if (variant === "wide") {
    return (
      <button
        type="button"
        aria-pressed={saved}
        onClick={onClick}
        className={`ld-btn ld-btn--ghost ld-heart w-full ${saved ? "text-telha" : ""} ${className}`}
      >
        <Heart aria-hidden strokeWidth={1.75} className={saved ? "fill-current" : "fill-transparent"} />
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
        onClick(e);
      }}
      className={`ld-press ld-heart grid h-10 w-10 place-items-center rounded-full bg-glass shadow-card backdrop-blur-md ${
        saved ? "text-telha" : "text-ink"
      } ${className}`}
    >
      <Heart aria-hidden size={19} strokeWidth={2} className={saved ? "fill-current" : "fill-transparent"} />
    </button>
  );
}
