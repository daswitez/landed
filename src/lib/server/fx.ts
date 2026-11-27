import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fxRates, type FxCurrency } from "@/lib/format";

export type FxSnapshot = { rates: Record<FxCurrency, number>; date: string | null; source: "ecb" | "fallback" };

/**
 * Daily EUR exchange rates from the European Central Bank (via Frankfurter: free, no key,
 * no user data sent). Cached for a day; if the service is down we fall back to fixed rates.
 * The UI always shows the result as "≈ … · estimate".
 */
export async function getFxRates(): Promise<FxSnapshot> {
  "use cache";
  cacheLife("days");
  cacheTag("fx");
  const symbols = Object.keys(fxRates).join(",");
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/latest?base=EUR&symbols=${symbols}`, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(String(res.status));
    const d = (await res.json()) as { date: string; rates: Partial<Record<FxCurrency, number>> };
    const rates = { ...fxRates } as Record<FxCurrency, number>;
    for (const k of Object.keys(fxRates) as FxCurrency[]) {
      const v = d.rates[k];
      if (typeof v === "number" && v > 0) rates[k] = v;
    }
    return { rates, date: d.date, source: "ecb" };
  } catch {
    return { rates: { ...fxRates }, date: null, source: "fallback" };
  }
}
