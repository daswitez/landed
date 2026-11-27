import "server-only";
import { offices } from "@/lib/data/catalog";
import { getApartment } from "@/lib/data/listings";
import { totalMonthly } from "@/lib/data/types";
import { commuteMinutes } from "@/lib/format";
import { isServiceRoleConfigured } from "./env";
import { sendEmail } from "./email";
import { searchAlert } from "./email-templates";
import { supabaseAdmin } from "./supabase";

/** What a saved search stores (a subset of the homes page filters). */
export type AlertFilters = {
  city: string;
  max?: number | null;
  beds?: number[];
  pets?: boolean;
  hoods?: string[];
  to?: string | null;
  mins?: number | null;
  pin?: [number, number] | null;
};

/**
 * A home was just published: email everyone whose saved search it matches.
 * Runs with the server key (alerts are private per user). Best effort.
 */
export async function notifySearchAlerts(slug: string) {
  if (!isServiceRoleConfigured()) return 0;
  const a = await getApartment(slug);
  if (!a) return 0;
  const db = supabaseAdmin();
  const { data: alerts } = await db.from("saved_searches").select("id, user_id, lang, label, filters").eq("filters->>city", a.cityId);
  let sent = 0;
  for (const s of alerts ?? []) {
    const f = s.filters as AlertFilters;
    const target = f.to === "pin" && f.pin ? f.pin : offices.find((o) => o.id === f.to)?.location;
    const ok =
      (!f.max || totalMonthly(a) <= f.max) &&
      (!f.beds?.length || f.beds.some((b) => (b >= 3 ? a.bedrooms >= 3 : a.bedrooms === b))) &&
      (!f.pets || a.petsAllowed) &&
      (!f.hoods?.length || f.hoods.includes(a.neighborhoodId)) &&
      (!target || !f.mins || commuteMinutes(a.location, target) <= f.mins);
    if (!ok) continue;
    const { data: user } = await db.auth.admin.getUserById(s.user_id);
    if (!user.user?.email) continue;
    const m = searchAlert({ lang: s.lang, label: s.label, homeTitle: a.title[s.lang as "en"] ?? a.title.en, total: totalMonthly(a), slug: a.slug, image: a.image });
    await sendEmail({ to: user.user.email, ...m, template: "search_alert", relatedId: s.id });
    await db.from("saved_searches").update({ last_notified_at: new Date().toISOString() }).eq("id", s.id);
    sent++;
  }
  return sent;
}
