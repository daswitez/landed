"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BellPlus, Check } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { useSaved } from "@/components/saved/saved-provider";

/** "Alert me about homes like these": saves the current filters; signed-out people go to sign in first. */
export function SearchAlertButton({
  lang,
  labels: t,
  label,
  filters,
}: {
  lang: Locale;
  labels: Dictionary["homes"];
  label: string;
  filters: Record<string, unknown>;
}) {
  const router = useRouter();
  const { signedIn } = useSaved();
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function save() {
    if (signedIn === false) {
      router.push(`/${lang}/sign-in?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
      return;
    }
    setState("saving");
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang, label, filters }),
    }).catch(() => null);
    setState(res?.ok ? "saved" : "error");
  }

  if (state === "saved") {
    return (
      <span role="status" className="ld-rise flex items-center gap-1.5 text-[14px] font-medium text-success">
        <Check aria-hidden size={16} strokeWidth={2} />
        {t.alertSaved}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={save}
      disabled={state === "saving"}
      title={signedIn === false ? t.alertSignIn : undefined}
      className="ld-press flex items-center gap-2 rounded-full px-3 py-1.5 text-[14px] font-semibold text-brand hover:bg-azulejo-100 disabled:opacity-60"
    >
      <BellPlus aria-hidden size={16} strokeWidth={1.75} />
      {state === "error" ? t.alertError : t.alertCta}
    </button>
  );
}
