export const locales = ["en", "pt", "es"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

export const hasLocale = (value: string): value is Locale =>
  (locales as readonly string[]).includes(value);

/** Locale used by Intl for dates, numbers and currencies. */
export const intlLocale: Record<Locale, string> = {
  en: "en-IE",
  pt: "pt-PT",
  es: "es-ES",
};

export const localeLabel: Record<Locale, string> = {
  en: "English",
  pt: "Português",
  es: "Español",
};
