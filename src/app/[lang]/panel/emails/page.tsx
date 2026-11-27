import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { panelCopy } from "@/lib/panel-copy";
import { getStaff } from "@/lib/server/staff";
import { PanelHeading, PanelShell } from "@/components/panel/panel-shell";
import { EmailsBoard, type EmailRow } from "@/components/panel/emails-board";

export const metadata: Metadata = { title: "Panel · Landed", robots: { index: false } };

export default async function PanelEmailsPage({ params }: PageProps<"/[lang]/panel/emails">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  return (
    <PanelShell lang={lang} dict={await getDictionary(lang)} section="emails">
      <Emails lang={lang} />
    </PanelShell>
  );
}

async function Emails({ lang }: { lang: Locale }) {
  const p = panelCopy[lang];
  const { supabase, show } = await getStaff(lang, `/${lang}/panel/emails`);
  const { data, error } = await supabase.from("email_log").select("*").order("created_at", { ascending: false }).limit(200);
  return (
    <>
      <PanelHeading title={p.emails.title} body={p.emails.body} />
      {error && (
        <p role="alert" className="m-0 mb-4 rounded-md bg-telha-100 px-4 py-3 text-[14px]">
          {p.common.error} ({error.message})
        </p>
      )}
      <EmailsBoard lang={lang} emails={show((data ?? []) as EmailRow[])} p={p} />
    </>
  );
}
