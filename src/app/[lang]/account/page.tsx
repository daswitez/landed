import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, CircleCheck, LogOut } from "lucide-react";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";
import { requiredDocuments } from "@/lib/data/catalog";
import { getListings } from "@/lib/data/listings";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { SavedHomes } from "@/components/account/saved-homes";
import { OwnerHomes, type OwnerHome } from "@/components/account/owner-homes";
import { MyLease, type Lease } from "@/components/account/my-lease";
import { MyRequests, type MyRequest, type MyVisit } from "@/components/account/my-requests";
import type { MyDocument } from "@/components/account/my-documents";
import { MyAlerts, type MyAlert } from "@/components/account/my-alerts";
import { photoUrl } from "@/lib/data/listings";
import { AccountDetails, type ProfileValues } from "@/components/account/account-details";
import { tpl } from "@/lib/tpl";
import { param } from "@/lib/search-param";

type Role = "tenant" | "owner" | "agent" | "admin";

// Request-time render (cookies): read the clock outside of render helpers
const requestTime = () => Date.now();

export async function generateMetadata({ params }: PageProps<"/[lang]/account">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.account.metaTitle, robots: { index: false } };
}

export default async function AccountPage({ params, searchParams }: PageProps<"/[lang]/account">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="account" />
      <main id="main" className="container-ld pb-24 pt-6">
        {/* The session lives in cookies (request data), so it streams in behind the static shell */}
        <Suspense fallback={<div className="h-[520px] animate-pulse rounded-xl bg-surface-sunk" />}>
          <Account lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}

async function Account({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Dictionary;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = dict.auth.account;
  const sp = await searchParams;
  if (!isSupabaseConfigured()) redirect(`/${lang}/sign-in`);
  const supabase = await supabaseForUser();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/${lang}/sign-in?next=${encodeURIComponent(`/${lang}/account`)}`);

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, phone, preferred_lang, situation, move_in, stay_months, budget_max, timezone, about")
    .eq("id", user.id)
    .single();
  const role = (profile?.role ?? "tenant") as Role;
  const name = profile?.full_name || user.email || "";
  const first = name.split(/\s+/)[0];
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase())
    .join("");
  const next = t.next[role];
  const nextHref =
    role === "agent" || role === "admin" ? `/${lang}/panel` : role === "owner" ? `/${lang}/owners#owner-form` : `/${lang}/apartments`;
  const notice = param(sp.welcome) ? t.welcome : param(sp.password) ? t.passwordSaved : param(sp.saved) ? t.savedNotice : null;

  const initial: ProfileValues = {
    fullName: profile?.full_name ?? "",
    phone: profile?.phone ?? null,
    preferredLang: (profile?.preferred_lang as Locale) ?? lang,
    situation: profile?.situation ?? null,
    moveIn: profile?.move_in ?? null,
    stayMonths: profile?.stay_months ?? null,
    budgetMax: profile?.budget_max ?? null,
    timezone: profile?.timezone ?? null,
    about: profile?.about ?? null,
  };
  const { apartments, neighborhoods, agents } = await getListings();

  // People who rent: their requests, next visits and documents (RLS returns only their own rows)
  let myRequests: MyRequest[] = [];
  let myVisits: MyVisit[] = [];
  let myDocs: MyDocument[] = [];
  let myAlerts: MyAlert[] = [];
  {
    // Staff can read everyone's rows (RLS), so always filter to this person explicitly
    const email = (user.email ?? "").toLowerCase().replace(/"/g, "");
    const since = new Date(requestTime() - 2 * 3600 * 1000).toISOString();
    const [reqs, visits, docs, alerts] = await Promise.all([
      supabase.from("assistant_leads").select("id, intent, status, created_at, property_id").or(`user_id.eq.${user.id},email.eq."${email}"`).order("created_at", { ascending: false }).limit(50),
      supabase.from("visits").select("id, starts_at, duration_min, meeting_url, status, property_id, agent_id").eq("status", "scheduled").eq("tenant_email", email).gte("starts_at", since).order("starts_at"),
      supabase.from("tenant_documents").select("id, doc_type, file_name, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
      supabase.from("saved_searches").select("id, label, last_notified_at").eq("user_id", user.id).order("created_at", { ascending: false }),
    ]);
    // People can't read the properties table (RLS): name homes and agents from the public listings
    const homeById = (id: string | null) => (id ? apartments.find((a) => a.id === id) : undefined);
    myRequests = (reqs.data ?? []).map((r) => {
      const home = homeById(r.property_id);
      return { id: r.id, intent: r.intent, status: r.status, created_at: r.created_at, home: home ? { slug: home.slug, title: home.title[lang] } : null };
    });
    myVisits = (visits.data ?? []).map((v) => ({
      id: v.id,
      starts_at: v.starts_at,
      duration_min: v.duration_min,
      meeting_url: v.meeting_url,
      home: homeById(v.property_id)?.title[lang] ?? null,
      agent: agents.find((g) => g.id === v.agent_id)?.name.split(" ")[0] ?? null,
    }));
    myDocs = (docs.data ?? []) as MyDocument[];
    myAlerts = (alerts.data ?? []) as MyAlert[];
  }

  // Owners: the homes linked to their account (RLS lets an owner read their own properties)
  let ownerHomes: OwnerHome[] = [];
  if (role === "owner") {
    const { data } = await supabase
      .from("properties")
      .select("id, slug, title, status, total_monthly, property_images(storage_path, sort_order), rentals(start_date, monthly_rent, status)")
      .eq("owner_id", user.id)
      .order("created_at", { ascending: false });
    ownerHomes = (data ?? []).map((h) => {
      const img = [...((h.property_images as { storage_path: string; sort_order: number }[]) ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
      const active = ((h.rentals as { start_date: string; monthly_rent: number; status: string }[]) ?? []).find((r) => r.status === "active");
      return {
        id: h.id,
        slug: h.slug,
        title: (h.title as Record<string, string>)[lang] ?? (h.title as Record<string, string>).en,
        status: h.status,
        total: h.total_monthly,
        cover: img ? photoUrl(img.storage_path) : null,
        rental: active ? { start: active.start_date, rent: active.monthly_rent } : null,
      };
    });
  }
  const places = Object.fromEntries(neighborhoods.map((n) => [n.id, n.name]));
  const isStaff = role === "agent" || role === "admin";

  // Renting (or rented) through Landed: the lease, its home and its papers
  let leases: Lease[] = [];
  if (role === "tenant") {
    const { data: rows } = await supabase.rpc("my_leases");
    const list = (rows ?? []) as { id: string; status: Lease["status"]; start_date: string; end_date: string | null; monthly_rent: number; title: Record<string, string>; address: string; city_id: string; neighborhood_id: string | null; deposit_months: number; cover: string | null; agent_name: string | null }[];
    const { data: docs } = list.length
      ? await supabase.from("rental_documents").select("id, rental_id, doc_type, file_name").in("rental_id", list.map((l) => l.id)).order("created_at")
      : { data: [] };
    leases = list.map((l) => ({
      ...l,
      neighborhood: neighborhoods.find((n) => n.id === l.neighborhood_id)?.name ?? null,
      city: l.city_id === "porto" ? "Porto" : "Lisboa",
      cover: l.cover ? photoUrl(l.cover) : null,
      docs: (docs ?? []).filter((d) => d.rental_id === l.id),
    }));
  }

  return (
    <div className="flex flex-col gap-10 lg:gap-14">
      {notice && (
        <p role="status" className="m-0 flex items-center gap-3 rounded-lg bg-[var(--success-100)] px-5 py-4 text-[15px] font-medium text-[var(--success-600)]">
          <CircleCheck aria-hidden size={20} strokeWidth={2} />
          {notice}
        </p>
      )}

      {/* Who you are + what to do next */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        <section aria-labelledby="hello" className="flex min-w-0 flex-col items-start justify-between gap-5 rounded-xl bg-azulejo-100 p-5 text-azulejo-900 sm:flex-row sm:items-center sm:px-10 sm:py-8 lg:col-span-8">
          <div className="flex min-w-0 items-center gap-4 sm:gap-5">
            <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand text-[20px] font-semibold text-white sm:h-20 sm:w-20 sm:text-[28px]">
              {initials}
            </span>
            <div className="flex min-w-0 flex-col gap-2">
              <h1 id="hello" className="m-0 text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] font-light leading-none tracking-[-0.025em]">
                {tpl(t.hello, { name: first })}
              </h1>
              <p className="m-0 flex flex-wrap items-center gap-2 text-[14px]">
                <span className="rounded-full bg-surface px-3 py-1 font-semibold">{t.roles[role]}</span>
                <span className="min-w-0 break-all opacity-80">{user.email}</span>
              </p>
            </div>
          </div>
          <form action="/api/auth/sign-out" method="post">
            <input type="hidden" name="lang" value={lang} />
            <button type="submit" className="ld-btn ld-btn--sm ld-btn--secondary">
              <LogOut aria-hidden strokeWidth={1.75} />
              {t.signOut}
            </button>
          </form>
        </section>
        <section aria-labelledby="next-title" className="flex flex-col justify-between gap-4 rounded-xl bg-surface p-5 shadow-card sm:p-8 lg:col-span-4">
          <div className="flex flex-col gap-2">
            <h2 id="next-title" className="m-0 text-[20px] font-semibold leading-tight">
              {next.title}
            </h2>
            <p className="body-s m-0 text-ink-muted">{next.body}</p>
          </div>
          <Link href={nextHref} className="ld-btn ld-btn--sm ld-btn--primary self-start">
            {next.cta}
            <ArrowRight aria-hidden strokeWidth={1.75} />
          </Link>
        </section>
      </div>

      {isStaff && (
        <nav aria-label={t.panelLinks.title} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(["inbox", "agenda", "homes", "rentals"] as const).map((k) => (
            <Link key={k} href={`/${lang}/panel${{ inbox: "", agenda: "/agenda", homes: "/properties", rentals: "/rentals" }[k]}`} className="ld-press flex flex-col gap-1 rounded-lg bg-surface p-4 text-ink no-underline shadow-card">
              <span className="text-[15px] font-semibold">{t.panelLinks[k]}</span>
              <span className="text-[13px] text-ink-muted">{t.panelLinks[`${k}Hint`]}</span>
            </Link>
          ))}
        </nav>
      )}

      {role === "owner" && <OwnerHomes lang={lang} t={t.ownerHomes} homes={ownerHomes} />}

      {role === "tenant" && <MyLease lang={lang} t={t.lease} leases={leases} docLabels={dict.detail.docs} today={new Date(requestTime()).toISOString().slice(0, 10)} />}

      {role === "tenant" && <MyRequests lang={lang} t={t.requests} requests={myRequests} visits={myVisits} timeZone={profile?.timezone ?? null} />}

      {role === "tenant" && <MyAlerts lang={lang} t={t.alerts} alerts={myAlerts} />}

      {!isStaff && <SavedHomes lang={lang} t={t} card={dict.card} apartments={apartments} places={places} />}

      <AccountDetails lang={lang} t={t} initial={initial} documents={requiredDocuments} docLabels={dict.detail.docs} uploaded={isStaff ? undefined : myDocs} docsT={isStaff ? undefined : t.documents} staff={isStaff} />
    </div>
  );
}
