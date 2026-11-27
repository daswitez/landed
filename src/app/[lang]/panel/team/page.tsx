import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { cities } from "@/lib/data/catalog";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { TeamBoard, type Account } from "@/components/panel/team-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelTeamPage({ params }: PageProps<"/[lang]/panel/team">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="team">
      <Team lang={lang} />
    </PanelShell>
  );
}

async function Team({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase, profile, show } = await getStaff(lang, `/${lang}/panel/team`, true);
  const [users, settings] = await Promise.all([
    supabase.rpc("admin_list_users"),
    supabase.from("settings").select("commission_percent").single(),
  ]);
  return (
    <>
      <PanelHeading title={p.team.title} body={p.team.body} />
      {users.error && (
        <p role="alert" className="m-0 mb-4 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {p.common.error} ({users.error.message})
        </p>
      )}
      <TeamBoard
        lang={lang}
        accounts={show((users.data ?? []) as Account[])}
        me={profile.id}
        cities={cities.map((c) => ({ id: c.id, name: c.name }))}
        commission={Number(settings.data?.commission_percent ?? 0)}
        p={p}
      />
    </>
  );
}
