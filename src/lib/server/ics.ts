import "server-only";

const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** A calendar invite (.ics) for a video visit. Works with Google, Outlook and Apple Calendar. */
export function visitIcs(o: { id: string; startsAt: string; minutes: number; title: string; description: string; url: string; cancelled?: boolean; sequence?: number }) {
  const end = new Date(Date.parse(o.startsAt) + o.minutes * 60000).toISOString();
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Landed//Visits//EN",
    `METHOD:${o.cancelled ? "CANCEL" : "REQUEST"}`,
    "BEGIN:VEVENT",
    `UID:visit-${o.id}@landed`,
    `SEQUENCE:${o.sequence ?? 0}`,
    `DTSTAMP:${stamp(new Date().toISOString())}`,
    `DTSTART:${stamp(o.startsAt)}`,
    `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(o.title)}`,
    `DESCRIPTION:${esc(`${o.description}\n${o.url}`)}`,
    `LOCATION:${esc(o.url)}`,
    `URL:${o.url}`,
    `STATUS:${o.cancelled ? "CANCELLED" : "CONFIRMED"}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${esc(o.title)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return { filename: "visita-landed.ics", content: Buffer.from(lines.join("\r\n")).toString("base64"), contentType: "text/calendar; method=REQUEST" };
}

/** "Add to Google Calendar" link (for people who don't open attachments). */
export function googleCalendarLink(o: { startsAt: string; minutes: number; title: string; url: string }) {
  const end = new Date(Date.parse(o.startsAt) + o.minutes * 60000).toISOString();
  const q = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates: `${stamp(o.startsAt)}/${stamp(end)}`, details: o.url, location: o.url });
  return `https://calendar.google.com/calendar/render?${q}`;
}
