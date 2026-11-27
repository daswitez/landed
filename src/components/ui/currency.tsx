"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import type { Locale } from "@/i18n/config";
import { formatMoney, fxRates, type FxCurrency } from "@/lib/format";

const CurrencyContext = createContext<{
  currency: FxCurrency;
  setCurrency: (c: FxCurrency) => void;
  /** EUR → currency, daily ECB rates from the server (fixed fallback if unavailable). */
  rates: Record<FxCurrency, number>;
}>({ currency: "USD", setCurrency: () => {}, rates: fxRates });

const STORAGE_KEY = "landed:currency";

// Per-viewer preference kept in localStorage, read through an external store.
const listeners = new Set<() => void>();
let memory: FxCurrency = "USD";

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function getSnapshot(): FxCurrency {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && saved in fxRates) return saved as FxCurrency;
  } catch {}
  return memory;
}

export function CurrencyProvider({ children, rates = fxRates }: { children: React.ReactNode; rates?: Record<FxCurrency, number> }) {
  const currency = useSyncExternalStore(subscribe, getSnapshot, () => "USD" as FxCurrency);

  const setCurrency = (c: FxCurrency) => {
    memory = c;
    try {
      localStorage.setItem(STORAGE_KEY, c);
    } catch {}
    listeners.forEach((l) => l());
  };

  return (
    <CurrencyContext.Provider value={{ currency, setCurrency, rates }}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function CurrencySelect({ label, tone = "light" }: { label: string; tone?: "light" | "glass" }) {
  const { currency, setCurrency } = useContext(CurrencyContext);
  return (
    <label
      className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-medium ${
        tone === "glass" ? "bg-glass backdrop-blur-md" : "bg-surface-sunk"
      }`}
    >
      <span className="sr-only">{label}</span>
      <span aria-hidden className="text-ink-muted">≈</span>
      <select
        value={currency}
        onChange={(e) => setCurrency(e.target.value as FxCurrency)}
        className="cursor-pointer bg-transparent font-semibold outline-none"
      >
        {Object.keys(fxRates).map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </label>
  );
}

/** "≈ US$1,566 · estimate" — never without the ≈ and the word estimate. */
export function PriceEstimate({
  eur,
  lang,
  estimateLabel,
  className = "",
}: {
  eur: number;
  lang: Locale;
  estimateLabel: string;
  className?: string;
}) {
  const { currency, rates } = useContext(CurrencyContext);
  const value = formatMoney(eur * rates[currency], currency, lang);
  return (
    <span className={className}>
      ≈ {value} · {estimateLabel}
    </span>
  );
}
