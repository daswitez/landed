import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { isDemoEmail } from "@/lib/server/demo";
import { requestTime } from "@/lib/server/clock";
import { env } from "@/lib/server/env";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { LeadsBoard, type Lead } from "@/components/panel/leads-board";
import { leadUrgency } from "@/lib/lead-urgency";
import type { ActivityEntry } from "@/components/panel/activity-list";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelLeadsPage({ params }: PageProps<"/[lang]/panel">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="leads">
      <Leads lang={lang} />
    </PanelShell>
  );
}

async function Leads({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase, profile, show } = await getStaff(lang, `/${lang}/panel`);
  const [leads, requests, pending, rentals, staff, tdocs, tenants] = await Promise.all([
    supabase.from("assistant_leads").select("*, properties(slug, title)").order("created_at", { ascending: false }).limit(200),
    supabase.from("owner_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("properties").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
    supabase.from("rentals").select("id", { count: "exact", head: true }).eq("status", "active"),
    supabase.from("profiles").select("id, full_name").in("role", ["agent", "admin"]),
    supabase.from("tenant_documents").select("id, user_id, doc_type, file_name"),
    supabase.rpc("staff_list_tenants"),
  ]);
  const rows = (leads.data ?? []) as Lead[];
  const now = requestTime();
  const { data: acts } = rows.length
    ? await supabase.from("activity_log").select("id, entity_id, action, details, actor_id, created_at").eq("entity", "lead").in("entity_id", rows.map((r) => r.id)).order("created_at", { ascending: false }).limit(1000)
    : { data: [] };
  // Files people uploaded from their account, by email (to show next to each request)
  const agents = Object.fromEntries((staff.data ?? []).map((s) => [s.id, s.full_name ?? "—"]));
  const activity: Record<string, ActivityEntry[]> = {};
  for (const x of acts ?? []) (activity[x.entity_id] ??= []).push({ id: x.id, action: x.action, details: x.details ?? {}, actor: agents[x.actor_id] ?? "—", created_at: x.created_at });
  const emailOf = Object.fromEntries(((tenants.data ?? []) as { id: string; email: string }[]).map((t) => [t.id, t.email.toLowerCase()]));
  const files: Record<string, { id: string; doc_type: string; file_name: string }[]> = {};
  for (const d of (tdocs.data ?? []) as { id: string; user_id: string; doc_type: string; file_name: string }[]) {
    const email = emailOf[d.user_id];
    if (email) (files[email] ??= []).push(d);
  }
  const stats = [
    { label: p.summary.newLeads, value: rows.filter((l) => l.status === "new").length, tone: "bg-telha-100 text-telha", href: "#leads" },
    { label: p.leads.follow.todayStat, value: rows.filter((l) => leadUrgency(l, now) && (l.assigned_agent_id === profile.id || !l.assigned_agent_id)).length, tone: "bg-telha-100 text-telha", href: "#leads" },
    { label: p.summary.newRequests, value: requests.count ?? 0, tone: "bg-azulejo-100 text-brand", href: `/${lang}/panel/requests` },
    { label: p.summary.pending, value: pending.count ?? 0, tone: "bg-electrico-100 text-[var(--warning-700)]", href: `/${lang}/panel/properties` },
    { label: p.summary.active, value: rentals.count ?? 0, tone: "bg-success-100 text-success", href: `/${lang}/panel/rentals` },
  ];
  return (
    <>
      <PanelHeading title={p.leads.title} body={p.leads.body} />
      <ul className="m-0 mb-8 grid list-none grid-cols-2 gap-3 p-0 lg:grid-cols-5">
        {stats.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className={`ld-press flex flex-col gap-1 rounded-lg p-4 no-underline ${s.tone}`}>
              <span className="text-[13px] font-semibold">{s.label}</span>
              <span className="text-[30px] font-light leading-9 tabular-nums">{s.value}</span>
            </Link>
          </li>
        ))}
      </ul>
      <div id="leads" style={{ scrollMarginTop: 16 }} />
      <LeadsBoard lang={lang} now={now} siteUrl={env.siteUrl} leads={show(rows)} me={profile.id} isAdmin={profile.role === "admin"} agents={agents} files={profile.isDemo ? Object.fromEntries(Object.entries(files).filter(([email]) => isDemoEmail(email))) : files} activity={activity} p={p} />
    </>
  );
}
