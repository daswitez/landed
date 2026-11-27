import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export type Entity = "lead" | "owner_request" | "property" | "visit" | "rental" | "user";

/**
 * Records who did what (activity_log). Runs as the signed-in staff member, so RLS checks
 * that actor_id is really them. Best effort: never breaks the action being logged.
 */
export async function logActivity(
  supabase: SupabaseClient,
  actorId: string,
  entity: Entity,
  entityId: string,
  action: string,
  details: Record<string, unknown> = {},
) {
  const { error } = await supabase.from("activity_log").insert({ actor_id: actorId, entity, entity_id: entityId, action, details });
  if (error) console.error("[activity]", error.message);
}
