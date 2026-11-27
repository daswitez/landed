/** Time-zone helpers that work in the browser and on the server (Intl only, no libraries). */

const offsetMinutes = (utcMs: number, timeZone: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(new Date(utcMs))
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return (asUtc - utcMs) / 60000;
};

/** "2027-03-01" + "15:30" on the clock in `timeZone` → ISO instant (UTC). */
export function zonedToIso(date: string, time: string, timeZone = "Europe/Lisbon") {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - offsetMinutes(guess, timeZone) * 60000;
  // Re-check once around DST changes
  const exact = guess - offsetMinutes(first, timeZone) * 60000;
  return new Date(exact).toISOString();
}

const LOCALES = { es: "es-ES", en: "en-GB", pt: "pt-PT" } as const;

export function formatInZone(iso: string, lang: keyof typeof LOCALES, timeZone = "Europe/Lisbon", opts: Intl.DateTimeFormatOptions = { dateStyle: "medium", timeStyle: "short" }) {
  try {
    return new Intl.DateTimeFormat(LOCALES[lang], { ...opts, timeZone }).format(new Date(iso));
  } catch {
    return new Intl.DateTimeFormat(LOCALES[lang], opts).format(new Date(iso));
  }
}

/** YYYY-MM-DD of an instant as seen in a time zone (for grouping by day). */
export const dayInZone = (iso: string, timeZone = "Europe/Lisbon") =>
  new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
