import { intlLocale, type Locale } from "@/i18n/config";

export const formatEUR = (amount: number, lang: Locale) =>
  new Intl.NumberFormat(intlLocale[lang], {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(amount);

export const formatMoney = (amount: number, currency: string, lang: Locale) =>
  new Intl.NumberFormat(intlLocale[lang], {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  }).format(amount);

export const formatDate = (iso: string, lang: Locale, opts?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(intlLocale[lang], {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Lisbon",
    ...opts,
  }).format(new Date(`${iso}T12:00:00Z`));

/**
 * Fallback exchange rates (EUR → X), used only if the daily ECB rates (lib/server/fx.ts)
 * can't be fetched. The UI always labels the result as an estimate.
 */
export const fxRates = {
  USD: 1.08,
  GBP: 0.85,
  BRL: 6.1,
  MXN: 21.4,
  INR: 92,
  CAD: 1.49,
} as const;
export type FxCurrency = keyof typeof fxRates;

/** Rough public-transport commute estimate from straight-line distance. */
export function commuteMinutes(from: [number, number], to: [number, number]) {
  const R = 6371;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(to[1] - from[1]);
  const dLng = rad(to[0] - from[0]);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from[1])) * Math.cos(rad(to[1])) * Math.sin(dLng / 2) ** 2;
  const km = 2 * R * Math.asin(Math.sqrt(h));
  return Math.round(6 + km * 3.4);
}
