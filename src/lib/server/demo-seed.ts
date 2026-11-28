// Demo data for the public portfolio demo. Used by `pnpm seed:demo` and by the nightly reset
// (/api/cron/reset-demo). No "server-only" import: the CLI script runs it too.
//
// - 3 accounts, already confirmed: demo-tenant / demo-agent / demo-admin @demo.landed.test
// - Lisboa homes → demo agent "Inês Costa", Porto homes → demo admin "Rui Almeida"
// - requests over the last 6 weeks, visits, owner requests, rentals (Ana rents one), activity,
//   simulated emails, working hours for the agents
// - the first run stores a snapshot of the demo homes; every reset restores them from it
//   (prices, texts, status, categories, photo order; photos added by visitors are removed)
import type { SupabaseClient } from "@supabase/supabase-js";
import { zonedToIso } from "../zoned";

export const DEMO_DOMAIN = "demo.landed.test";
const day = 86400000;
const iso = (ms: number) => new Date(ms).toISOString();
const dateOnly = (ms: number) => iso(ms).slice(0, 10);
const pick = <T,>(arr: T[], i: number) => arr[i % arr.length];
const slugEmail = (name: string) => `${name.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, ".")}@${DEMO_DOMAIN}`;

function must<T>(res: { data: T; error: { message: string } | null } | { data: unknown; error: { message: string } }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data as T;
}

type Home = { id: string; slug: string; city_id: string; title: Record<string, string>; rent: number; bills: number; internet: number; status: string };
const SNAPSHOT_FIELDS =
  "id, slug, status, title, description, rent, bills, internet, deposit_months, min_months, max_months, available_from, furnished, pets_allowed, featured, featured_order, visited_on, video_url, bedrooms, area_m2, neighborhood_id";

export async function seedDemo(db: SupabaseClient, password: string, log: (s: string) => void = () => {}) {
  const now = Date.now();

  // ---------- Accounts ----------
  async function findUser(email: string) {
    for (let page = 1; page < 20; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
      if (error) throw error;
      const u = data.users.find((x) => x.email === email);
      if (u) return u;
      if (data.users.length < 200) return null;
    }
    return null;
  }
  async function ensureUser(email: string, fullName: string, profile: Record<string, unknown>) {
    let user: { id: string } | null = await findUser(email);
    if (!user) {
      user = must<{ user: { id: string } }>(await db.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName, lang: "es" } }), `create ${email}`).user;
    } else {
      must(await db.auth.admin.updateUserById(user.id, { password, email_confirm: true }), `update ${email}`);
    }
    must(await db.from("profiles").update({ full_name: fullName, is_demo: true, preferred_lang: "es", ...profile }).eq("id", user!.id), `profile ${email}`);
    return user!.id;
  }

  const tenantEmail = `demo-tenant@${DEMO_DOMAIN}`;
  const tenantId = await ensureUser(tenantEmail, "Ana Souza", {
    role: "tenant", situation: "employed", move_in: dateOnly(now + 70 * day), stay_months: 12, budget_max: 1700, timezone: "America/Sao_Paulo",
    about: "Ya vivo en Alvalade con Landed. Busco un piso más grande para cuando termine mi contrato.",
  });
  const agentId = await ensureUser(`demo-agent@${DEMO_DOMAIN}`, "Inês Costa", { role: "agent", city_id: "lisboa", languages: ["PT", "EN", "ES"] });
  const adminId = await ensureUser(`demo-admin@${DEMO_DOMAIN}`, "Rui Almeida", { role: "admin", city_id: "porto", languages: ["PT", "EN", "FR"] });
  // Admin that can open everything but change nothing (see requireUser)
  await ensureUser(`demo-viewer@${DEMO_DOMAIN}`, "Visitante (solo lectura)", { role: "admin", city_id: "lisboa", languages: ["ES", "EN", "PT"] });
  // A second tenant with an account who is still looking (shows "with an account" in the panel)
  await ensureUser(slugEmail("Lucas Martin"), "Lucas Martin", {
    role: "tenant", situation: "student", move_in: dateOnly(now + 52 * day), stay_months: 9, budget_max: 950, timezone: "Europe/Paris",
    about: "Erasmus en el Técnico. Busco estudio o habitación cerca del metro.",
  });
  const staffIds = [agentId, adminId];
  log("✓ Demo accounts ready");

  // ---------- Clean previous demo data ----------
  const demoLike = `%@${DEMO_DOMAIN}`;
  await db.from("visits").delete().like("tenant_email", demoLike);
  await db.from("visits").delete().in("agent_id", staffIds); // includes visits demo staff booked for anyone
  await db.from("assistant_leads").delete().like("email", demoLike);
  await db.from("owner_requests").delete().like("email", demoLike);
  await db.from("email_log").delete().like("to_email", demoLike);
  await db.from("activity_log").delete().in("actor_id", [...staffIds, tenantId]);
  await db.from("saved_searches").delete().eq("user_id", tenantId);
  await db.from("saved_homes").delete().eq("user_id", tenantId);
  await db.from("agent_availability").delete().in("agent_id", staffIds);
  const oldDocs = must(await db.from("tenant_documents").select("storage_path").eq("user_id", tenantId), "old docs") as { storage_path: string }[];
  if (oldDocs.length) await db.storage.from("tenant-docs").remove(oldDocs.map((d) => d.storage_path));
  await db.from("tenant_documents").delete().eq("user_id", tenantId);
  // Rentals made by demo staff or for demo people: end them first (homes go back to published), then delete
  const demoRentals = must(
    await db.from("rentals").select("id").or(`tenant_email.like.${demoLike},created_by.in.(${staffIds.join(",")})`),
    "demo rentals",
  ) as { id: string }[];
  if (demoRentals.length) {
    const ids = demoRentals.map((r) => r.id);
    const files = must(await db.from("rental_documents").select("storage_path").in("rental_id", ids), "rental docs") as { storage_path: string }[];
    if (files.length) await db.storage.from("tenant-docs").remove(files.map((f) => f.storage_path));
    await db.from("rentals").update({ status: "ended", end_date: dateOnly(now + day) }).in("id", ids).eq("status", "active");
    await db.from("rentals").delete().in("id", ids);
  }

  // ---------- Homes: assign believable agents, then snapshot / restore ----------
  const all = must(await db.from("properties").select("id, slug, city_id, title, rent, bills, internet, status, agent_id").order("slug"), "properties") as (Home & { agent_id: string })[];
  const snap = must(await db.from("demo_snapshots").select("data").eq("key", "homes").maybeSingle(), "snapshot") as { data: unknown } | null;
  type Snap = { fields: Record<string, unknown>; categories: string[]; images: { id: string; sort_order: number }[] }[];
  if (!snap) {
    // First run: these homes become the demo homes
    const lisboa = all.filter((p) => p.city_id === "lisboa");
    const porto = all.filter((p) => p.city_id === "porto");
    if (lisboa.length) must(await db.from("properties").update({ agent_id: agentId }).in("id", lisboa.map((p) => p.id)), "assign lisboa");
    if (porto.length) must(await db.from("properties").update({ agent_id: adminId }).in("id", porto.map((p) => p.id)), "assign porto");
    const rows = must(await db.from("properties").select(`${SNAPSHOT_FIELDS}, property_categories(category_id), property_images(id, sort_order)`).in("agent_id", staffIds), "snapshot rows") as Record<string, unknown>[];
    const data: Snap = rows.map((r) => {
      const { property_categories, property_images, ...fields } = r as { property_categories: { category_id: string }[]; property_images: { id: string; sort_order: number }[] } & Record<string, unknown>;
      return { fields: { ...fields, status: fields.status === "rented" ? "published" : fields.status }, categories: property_categories.map((c) => c.category_id), images: property_images };
    });
    must(await db.from("demo_snapshots").insert({ key: "homes", data }), "save snapshot");
    log(`✓ Snapshot of ${data.length} demo homes saved`);
  } else {
    const data = snap.data as Snap;
    // Homes still rented by a real (non-demo) rental keep their status
    const realActive = new Set(
      (must(await db.from("rentals").select("property_id").eq("status", "active"), "active rentals") as { property_id: string }[]).map((r) => r.property_id),
    );
    for (const h of data) {
      const { id, ...fields } = h.fields as { id: string } & Record<string, unknown>;
      if (realActive.has(id)) delete fields.status;
      must(await db.from("properties").update({ ...fields, agent_id: all.find((p) => p.id === id)?.city_id === "porto" ? adminId : agentId }).eq("id", id), `restore ${fields.slug}`);
      await db.from("property_categories").delete().eq("property_id", id);
      if (h.categories.length) must(await db.from("property_categories").insert(h.categories.map((category_id) => ({ property_id: id, category_id }))), "restore categories");
      const imgs = must(await db.from("property_images").select("id, storage_path").eq("property_id", id), "images") as { id: string; storage_path: string }[];
      const keep = new Set(h.images.map((i) => i.id));
      const extra = imgs.filter((i) => !keep.has(i.id));
      if (extra.length) {
        await db.storage.from("property-photos").remove(extra.map((i) => i.storage_path));
        await db.from("property_images").delete().in("id", extra.map((i) => i.id));
      }
      for (const i of h.images) await db.from("property_images").update({ sort_order: i.sort_order }).eq("id", i.id);
    }
    log(`✓ ${data.length} demo homes restored from the snapshot`);
  }
  const props = must(await db.from("properties").select("id, slug, city_id, title, rent, bills, internet, status").in("agent_id", staffIds).order("slug"), "props") as Home[];
  const lisboa = props.filter((p) => p.city_id === "lisboa");
  const porto = props.filter((p) => p.city_id === "porto");
  const total = (p: Home) => p.rent + p.bills + p.internet;

  // ---------- Working hours (Lisbon) ----------
  const hours = [1, 2, 3, 4, 5].flatMap((weekday) => [
    { agent_id: agentId, weekday, start_time: "10:00", end_time: "13:00" },
    { agent_id: agentId, weekday, start_time: "16:00", end_time: "20:00" }, // evenings: people abroad
    { agent_id: adminId, weekday, start_time: "09:30", end_time: "12:30" },
  ]);
  hours.push({ agent_id: agentId, weekday: 6, start_time: "10:00", end_time: "12:00" });
  must(await db.from("agent_availability").insert(hours), "availability");

  // ---------- Requests over the last 6 weeks ----------
  const people: [string, string, string][] = [
    ["Tom Becker", "Europe/Berlin", "freelance"], ["Priya Nair", "Asia/Kolkata", "employed"], ["Lucas Martin", "Europe/Paris", "student"],
    ["Sofia Rossi", "Europe/Rome", "employed"], ["Mateo García", "America/Mexico_City", "employed"], ["Emma Wilson", "Europe/London", "freelance"],
    ["Kenji Sato", "Asia/Tokyo", "employed"], ["Laura Schmidt", "Europe/Berlin", "student"], ["Diego Pérez", "America/Bogota", "freelance"],
    ["Chloé Dubois", "Europe/Paris", "employed"], ["Noah Smith", "America/New_York", "employed"], ["Inés Romero", "Europe/Madrid", "student"],
  ];
  const intents = ["visit", "apply", "ask", "visit", "assistant", "visit", "apply", "ask", "visit", "contact", "visit", "apply"];
  const statuses = ["new", "new", "contacted", "visit_scheduled", "contacted", "closed", "new", "contacted", "visit_scheduled", "closed", "new", "contacted"];
  const notes: Record<string, string> = {
    visit: "¿Se puede ver en directo la cocina y el baño? Trabajo desde casa.",
    apply: "Tengo contrato indefinido y puedo entrar antes si hace falta.",
    ask: "¿El edificio tiene ascensor? ¿Hay ruido por la noche?",
    assistant: "Busca T1 cerca de Saldanha, hasta 1.300 €.",
    contact: "¿Trabajáis también con estancias de 2 meses?",
  };
  const homesPool = [...lisboa, ...porto];
  const leadRows: Record<string, unknown>[] = people.map(([name, tz, situation], i) => {
    const home = pick(homesPool, i * 3);
    const intent = intents[i];
    const ageDays = 2 + i * 3.4;
    return {
      intent, status: statuses[i], lang: pick(["en", "es", "pt"], i),
      full_name: name, email: slugEmail(name), phone: i % 3 === 0 ? "+351 912 345 678" : null,
      property_id: intent === "contact" || intent === "assistant" ? null : home.id,
      city_id: home.city_id, assigned_agent_id: home.city_id === "lisboa" ? agentId : adminId,
      notes: notes[intent], preferred_times: intent === "visit" ? "Martes o jueves por la tarde" : null,
      move_in: dateOnly(now + (40 + i * 6) * day), months: pick([6, 12, 9, 18], i), situation, home_time_zone: tz,
      budget_total: intent === "assistant" ? 1300 : null,
      documents_received: i % 4 === 0 ? ["passport"] : [],
      // Follow-ups: some due today, one overdue
      next_action_at: statuses[i] === "contacted" ? iso(now + (i % 3 === 0 ? -day : i % 3 === 1 ? 2 * 3600000 : 2 * day)) : null,
      next_action_note: statuses[i] === "contacted" ? pick(["Pedir nóminas", "Proponer horas de visita", "Confirmar fecha de entrada"], i) : null,
      last_reply_at: statuses[i] === "contacted" ? iso(now - (ageDays - 1) * day) : null,
      created_at: iso(now - ageDays * day),
    };
  });
  const anaNext = lisboa.find((p) => p.slug === "sunny-t2-estrela") ?? lisboa[1];
  leadRows.push(
    { intent: "visit", status: "visit_scheduled", lang: "es", full_name: "Ana Souza", email: tenantEmail, user_id: tenantId, property_id: anaNext.id, city_id: "lisboa", assigned_agent_id: agentId, notes: "Para cuando termine mi contrato actual. ¿Se puede ver el jardín?", preferred_times: "Lunes o miércoles a partir de las 18:00 (Lisboa)", move_in: dateOnly(now + 70 * day), months: 12, situation: "employed", home_time_zone: "America/Sao_Paulo", documents_received: ["passport"], created_at: iso(now - 3 * day) },
  );
  const leads = must(await db.from("assistant_leads").insert(leadRows).select("id, email, full_name, property_id, assigned_agent_id, status, intent, lang, home_time_zone"), "leads") as {
    id: string; email: string; full_name: string; property_id: string | null; assigned_agent_id: string; status: string; intent: string; lang: string; home_time_zone: string;
  }[];
  log(`✓ ${leads.length} requests`);

  // ---------- Video visits (no overlaps: the database refuses them) ----------
  const room = () => `https://meet.jit.si/landed-demo-${crypto.randomUUID().slice(0, 8)}`;
  const visitRow = (l: (typeof leads)[number], startsAt: number, status: string, bookedBy = "agent") => ({
    lead_id: l.id, property_id: l.property_id, agent_id: l.assigned_agent_id, tenant_name: l.full_name, tenant_email: l.email,
    tenant_time_zone: l.home_time_zone, lang: l.lang, starts_at: iso(startsAt), duration_min: 30, meeting_url: room(), status, booked_by: bookedBy,
  });
  // n-th upcoming weekday (Mon–Fri, Lisbon) at a Lisbon time: inside the agents' working hours
  const at = (nth: number, time: string) => {
    let found = 0;
    for (let d = 1; d < 30; d++) {
      const date = new Date(now + d * day).toLocaleDateString("en-CA", { timeZone: "Europe/Lisbon" });
      const wd = new Date(`${date}T12:00:00Z`).getUTCDay();
      if (wd === 0 || wd === 6) continue;
      if (++found === nth) return Date.parse(zonedToIso(date, time, "Europe/Lisbon"));
    }
    return now + nth * day;
  };
  const anaLead = leads.find((l) => l.email === tenantEmail)!;
  const scheduled = leads.filter((l) => l.status === "visit_scheduled" && l.property_id && l.email !== tenantEmail);
  const visits = [
    visitRow(anaLead, at(2, "17:00"), "scheduled", "tenant"),
    ...scheduled.map((l, i) => visitRow(l, at(1 + i * 2, `1${i % 3}:00`), "scheduled", i % 2 ? "tenant" : "agent")),
    ...leads.filter((l) => l.status === "closed" && l.property_id).map((l, i) => visitRow(l, now - (5 + i * 4) * day, i % 2 ? "no_show" : "done")),
  ];
  must(await db.from("visits").insert(visits), "visits");
  log(`✓ ${visits.length} video visits`);

  // ---------- Owners who want to rent out ----------
  must(await db.from("owner_requests").insert([
    { status: "new", full_name: "Joana Ferreira", email: `joana.ferreira@${DEMO_DOMAIN}`, phone: "+351 913 222 111", lang: "pt", city_id: "lisboa", address: "Rua de São Bento 120, Lisboa", property_type: "t1", furnished: "yes", available_from: dateOnly(now + 30 * day), expected_rent: 1150, message: "Apartamento renovado, 3.º andar sem elevador.", consent_at: iso(now - 2 * day), created_at: iso(now - 2 * day) },
    { status: "contacted", full_name: "Mark Evans", email: `mark.evans@${DEMO_DOMAIN}`, lang: "en", city_id: "porto", address: "Rua de Cedofeita 300, Porto", property_type: "t2", furnished: "partly", available_from: dateOnly(now + 45 * day), expected_rent: 1000, message: "Moving abroad for a year, would love reliable tenants.", consent_at: iso(now - 9 * day), assigned_agent_id: adminId, created_at: iso(now - 9 * day) },
    { status: "visit_scheduled", full_name: "Carla Mendes", email: `carla.mendes@${DEMO_DOMAIN}`, lang: "pt", city_id: "lisboa", address: "Avenida de Roma 50, Lisboa", property_type: "studio", furnished: "yes", expected_rent: 850, consent_at: iso(now - 15 * day), assigned_agent_id: agentId, agent_notes: "Visita marcada para quinta às 10h.", created_at: iso(now - 15 * day) },
  ]), "owner requests");

  // ---------- Rentals: Ana's current lease, one in Porto, two finished ----------
  const anaHome = lisboa.find((p) => p.slug === "t1-alvalade-remote") ?? lisboa[0];
  const portoHome = porto.find((p) => p.slug === "studio-bonfim-campanha") ?? porto[0];
  const pastHomes = lisboa.filter((p) => p.id !== anaHome.id && p.id !== anaNext.id).slice(-2);
  must(await db.from("rentals").insert(pastHomes.map((p, i) => ({
    property_id: p.id, tenant_name: pick(["Oliver Brown", "Marta Silva"], i), tenant_email: `${pick(["oliver.brown", "marta.silva"], i)}@${DEMO_DOMAIN}`,
    start_date: dateOnly(now - (200 + i * 40) * day), end_date: dateOnly(now - (20 + i * 10) * day), monthly_rent: total(p), commission_percent: 0, status: "ended", created_by: agentId, created_at: iso(now - (25 + i * 6) * day),
  }))), "past rentals");
  const anaRental = must(await db.from("rentals").insert({
    property_id: anaHome.id, tenant_id: tenantId, tenant_name: "Ana Souza", tenant_email: tenantEmail,
    start_date: dateOnly(now - 20 * day), end_date: dateOnly(now + 100 * day), monthly_rent: total(anaHome), commission_percent: 0, status: "active", created_by: agentId,
  }).select("id").single(), "Ana's lease") as { id: string };
  must(await db.from("rentals").insert({
    property_id: portoHome.id, tenant_name: "Kenji Sato", tenant_email: `kenji.sato@${DEMO_DOMAIN}`,
    start_date: dateOnly(now - 6 * day), end_date: dateOnly(now + 360 * day), monthly_rent: total(portoHome), commission_percent: 0, status: "active", created_by: adminId,
  }), "Porto rental");
  log("✓ 4 rentals (Ana rents in Alvalade)");

  // ---------- History and emails ----------
  const acts: Record<string, unknown>[] = leads.slice(0, 8).flatMap((l, i) => [
    { actor_id: l.assigned_agent_id, entity: "lead", entity_id: l.id, action: "assigned", details: {}, created_at: iso(now - (1.5 + i * 3.4) * day) },
    ...(l.status !== "new" ? [{ actor_id: l.assigned_agent_id, entity: "lead", entity_id: l.id, action: "status", details: { to: l.status }, created_at: iso(now - (1 + i * 3.4) * day) }] : []),
  ]);
  must(await db.from("activity_log").insert(acts), "activity");
  must(await db.from("email_log").insert(leads.slice(0, 6).map((l, i) => ({
    to_email: l.email, subject: ({ es: "Recibimos tu solicitud", en: "We got your request", pt: "Recebemos o teu pedido" } as Record<string, string>)[l.lang] ?? "We got your request",
    html: `<p>Demo email for ${l.full_name}.</p>`, template: "lead_received", related_id: l.id, status: "simulated", created_at: iso(now - (2 + i * 3.4) * day),
  }))), "emails");

  // ---------- Ana: saved homes, an alert, documents ----------
  must(await db.from("saved_homes").insert([anaNext, lisboa[2], lisboa[3]].filter(Boolean).map((p, i) => ({ user_id: tenantId, home_slug: p.slug, created_at: iso(now - (4 - i) * day) }))), "saved homes");
  must(await db.from("saved_searches").insert({ user_id: tenantId, lang: "es", label: "Lisboa · Hasta 1.700 € · 2 hab.", filters: { city: "lisboa", max: 1700, beds: [2] } }), "alert");
  const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
  for (const [doc_type, name] of [["passport", "pasaporte-demo.pdf"], ["contract", "contrato-trabajo-demo.pdf"]] as const) {
    const path = `${tenantId}/${crypto.randomUUID()}-${name}`;
    must(await db.storage.from("tenant-docs").upload(path, pdf, { contentType: "application/pdf" }), "upload document");
    must(await db.from("tenant_documents").insert({ user_id: tenantId, doc_type, storage_path: path, file_name: name, size_bytes: pdf.length }), "document row");
  }
  const leasePath = `rentals/${anaRental.id}/${crypto.randomUUID()}-contrato-arrendamiento-demo.pdf`;
  must(await db.storage.from("tenant-docs").upload(leasePath, pdf, { contentType: "application/pdf" }), "upload lease");
  must(await db.from("rental_documents").insert({ rental_id: anaRental.id, doc_type: "lease", storage_path: leasePath, file_name: "contrato-arrendamiento-demo.pdf", size_bytes: pdf.length, uploaded_by: agentId }), "lease row");
  log("✓ Ana: lease, 3 saved homes, 1 alert, 3 documents");
}
