const DAY = 86400000;

type LeadLike = { status: string; created_at: string; next_action_at: string | null };

/** What needs attention: new and unanswered for over a day, or a follow-up that is due. */
export function leadUrgency(l: LeadLike, now: number) {
  if (l.status === "closed") return null;
  if (l.next_action_at && Date.parse(l.next_action_at) <= now) return { kind: "due" as const, days: Math.floor((now - Date.parse(l.next_action_at)) / DAY) };
  if (l.status === "new" && now - Date.parse(l.created_at) > DAY) return { kind: "waiting" as const, days: Math.floor((now - Date.parse(l.created_at)) / DAY) };
  return null;
}
