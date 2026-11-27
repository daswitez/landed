import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ArrowRight, CircleCheck, LogOut } from "lucide-react";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { isSupabaseConfigured } from "@/lib/server/env";
import { supabaseForUser } from "@/lib/server/supabase";
import { apartments, neighborhoods, requiredDocuments } from "@/lib/data/catalog";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { SavedHomes } from "@/components/account/saved-homes";
import { AccountDetails, type ProfileValues } from "@/components/account/account-details";
import { tpl } from "@/lib/tpl";
import { param } from "@/lib/search-param";

type Role = "tenant" | "owner" | "agent" | "admin";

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
  const nextHref = role === "owner" ? `/${lang}/owners#owner-form` : `/${lang}/apartments`;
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
  const places = Object.fromEntries(neighborhoods.map((n) => [n.id, n.name]));

  return (
    <div className="flex flex-col gap-14">
      {notice && (
        <p role="status" className="m-0 flex items-center gap-3 rounded-lg bg-[var(--success-100)] px-5 py-4 text-[15px] font-medium text-[var(--success-600)]">
          <CircleCheck aria-hidden size={20} strokeWidth={2} />
          {notice}
        </p>
      )}

      {/* Who you are + what to do next */}
      <div className="grid grid-cols-12 gap-6">
        <section aria-labelledby="hello" className="col-span-8 flex items-center justify-between gap-6 rounded-xl bg-azulejo-100 px-10 py-8 text-azulejo-900">
          <div className="flex items-center gap-5">
            <span aria-hidden className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-brand text-[28px] font-semibold text-white">
              {initials}
            </span>
            <div className="flex flex-col gap-2">
              <h1 id="hello" className="m-0 text-[40px] font-light leading-none tracking-[-0.025em]">
                {tpl(t.hello, { name: first })}
              </h1>
              <p className="m-0 flex flex-wrap items-center gap-2 text-[14px]">
                <span className="rounded-full bg-surface px-3 py-1 font-semibold">{t.roles[role]}</span>
                <span className="opacity-80">{user.email}</span>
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
        <section aria-labelledby="next-title" className="col-span-4 flex flex-col justify-between gap-4 rounded-xl bg-surface p-8 shadow-card">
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

      <SavedHomes lang={lang} t={t} card={dict.card} apartments={apartments} places={places} />

      <AccountDetails lang={lang} t={t} initial={initial} documents={requiredDocuments} docLabels={dict.detail.docs} />
    </div>
  );
}
