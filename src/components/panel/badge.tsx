import type { ReactNode } from "react";

/** Small colored pill for statuses and intents. */
export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "brand" | "success" | "warning" | "danger"; children: ReactNode }) {
  const tones = {
    neutral: "bg-surface-sunk text-ink-muted",
    brand: "bg-azulejo-100 text-brand",
    success: "bg-success-100 text-success",
    warning: "bg-electrico-100 text-[var(--warning-700)]",
    danger: "bg-telha-100 text-telha",
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold ${tones[tone]}`}>{children}</span>;
}
