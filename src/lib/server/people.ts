import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * People who want to rent, as one list for the staff panel: tenant accounts plus everyone
 * who wrote (leads), merged by email. Each person carries what they're looking for,
 * their requests, saved homes and a stage derived from what has happened so far.
 */
export type PersonLead = {
  id: string;
  intent: string;
  status: string;
  created_at: string;
  property_id: string | null;
  notes: string | null;
  move_in: string | null;
  months: number | null;
  budget_total: number | null;
  situation: string | null;
  home_time_zone: string | null;
  phone: string | null;
  full_name: string | null;
  email: string;
  lang: string;
};

export type Person = {
  key: string; // lowercased email
  name: string;
  email: string;
  phone: string | null;
  accountId: string | null;
  lang: string | null;
  situation: string | null;
  moveIn: string | null;
  months: number | null;
  budget: number | null;
  timezone: string | null;
  about: string | null;
  saved: string[];
  leads: PersonLead[];
  rentedPropertyIds: string[];
  lastAt: string;
  stage: "new" | "talking" | "visit" | "rented" | "closed";
};

type TenantRow = {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  preferred_lang: string | null;
  situation: string | null;
  move_in: string | null;
  stay_months: number | null;
  budget_max: number | null;
  timezone: string | null;
  about: string | null;
  created_at: string;
  saved_slugs: string[];
};

export async function loadPeople(supabase: SupabaseClient) {
  const [tenants, leads, rentals] = await Promise.all([
    supabase.rpc("staff_list_tenants"),
    supabase
      .from("assistant_leads")
      .select("id, intent, status, created_at, property_id, notes, move_in, months, budget_total, situation, home_time_zone, phone, full_name, email, lang")
      .neq("intent", "contact")
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase.from("rentals").select("property_id, tenant_id, tenant_email, status"),
  ]);

  const map = new Map<string, Person>();
  const get = (email: string) => {
    const key = email.trim().toLowerCase();
    let p = map.get(key);
    if (!p) {
      p = {
        key, name: email, email, phone: null, accountId: null, lang: null, situation: null, moveIn: null, months: null,
        budget: null, timezone: null, about: null, saved: [], leads: [], rentedPropertyIds: [], lastAt: "", stage: "new",
      };
      map.set(key, p);
    }
    return p;
  };

  for (const t of (tenants.data ?? []) as TenantRow[]) {
    const p = get(t.email);
    Object.assign(p, {
      name: t.full_name || t.email,
      phone: t.phone,
      accountId: t.id,
      lang: t.preferred_lang,
      situation: t.situation,
      moveIn: t.move_in,
      months: t.stay_months,
      budget: t.budget_max,
      timezone: t.timezone,
      about: t.about,
      saved: t.saved_slugs ?? [],
      lastAt: t.created_at,
    });
  }

  for (const l of (leads.data ?? []) as PersonLead[]) {
    const p = get(l.email);
    p.leads.push(l);
    // Fill gaps from what they told us in forms/the assistant (accounts win)
    if (p.name === p.email && l.full_name) p.name = l.full_name;
    p.phone ??= l.phone;
    p.lang ??= l.lang;
    p.situation ??= l.situation;
    p.moveIn ??= l.move_in;
    p.months ??= l.months;
    p.budget ??= l.budget_total;
    p.timezone ??= l.home_time_zone;
    if (l.created_at > p.lastAt) p.lastAt = l.created_at;
  }

  const rentalRows = (rentals.data ?? []) as { property_id: string; tenant_id: string | null; tenant_email: string | null; status: string }[];
  for (const p of map.values()) {
    p.rentedPropertyIds = rentalRows
      .filter((r) => r.status !== "cancelled" && ((p.accountId && r.tenant_id === p.accountId) || r.tenant_email?.toLowerCase() === p.key))
      .map((r) => r.property_id);
    const statuses = p.leads.map((l) => l.status);
    p.stage = p.rentedPropertyIds.length
      ? "rented"
      : statuses.includes("visit_scheduled")
        ? "visit"
        : statuses.includes("contacted")
          ? "talking"
          : statuses.length && statuses.every((s) => s === "closed")
            ? "closed"
            : "new";
  }

  return {
    people: [...map.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
    error: tenants.error?.message ?? null,
  };
}
