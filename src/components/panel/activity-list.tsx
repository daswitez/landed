import type { Locale } from "@/i18n/config";
import type { PanelCopy } from "@/lib/panel-copy";
import { formatInZone } from "@/lib/zoned";

export type ActivityEntry = { id: string; action: string; details: Record<string, unknown>; actor: string; created_at: string };

/** Compact "who did what, when" list for a request or a home. */
export function ActivityList({ entries, lang, p, collapsible = true }: { entries: ActivityEntry[]; lang: Locale; p: PanelCopy; collapsible?: boolean }) {
  const a = p.activity;
  const label = (e: ActivityEntry) => {
    const verb = a.actions[e.action as keyof typeof a.actions] ?? e.action;
    const to = typeof e.details.to === "string" ? e.details.to : null;
    const status = to ? (p.leads.statuses[to as keyof typeof p.leads.statuses] ?? p.requests.statuses[to as keyof typeof p.requests.statuses] ?? p.roles[to as keyof typeof p.roles] ?? to) : null;
    return status ? `${verb}: ${status}` : verb;
  };
  const list = entries.length ? (
    <ol className="m-0 mt-2 flex list-none flex-col gap-1.5 border-l-2 border-line p-0 pl-3 text-[13px]">
      {entries.map((e) => (
        <li key={e.id}>
          <span className="font-semibold">{e.actor}</span> {label(e)}
          <span className="text-ink-muted"> · {formatInZone(e.created_at, lang, "Europe/Lisbon", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
        </li>
      ))}
    </ol>
  ) : (
    <p className="m-0 mt-2 text-[13px] text-ink-muted">{a.empty}</p>
  );
  if (!collapsible) return list;
  return (
    <details className="text-[14px]">
      <summary className="cursor-pointer font-semibold text-ink-muted">
        {a.title} ({entries.length})
      </summary>
      {list}
    </details>
  );
}
