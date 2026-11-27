import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ResetForm } from "@/components/auth/auth-forms";
import { param } from "@/lib/search-param";

export async function generateMetadata({ params }: PageProps<"/[lang]/reset-password">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.reset.metaTitle, robots: { index: false } };
}

export default async function ResetPage({ params, searchParams }: PageProps<"/[lang]/reset-password">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.auth;
  return (
    <AuthShell lang={lang} dict={dict} image="/placeholder/hood-3.webp">
      <AuthHeading title={t.reset.title} body={t.reset.body} />
      <Suspense fallback={<ResetForm lang={lang} t={t} />}>
        <WithParams lang={lang} t={t} searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function WithParams({ lang, t, searchParams }: { lang: Locale; t: Dictionary["auth"]; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <ResetForm lang={lang} t={t} initialError={param(sp.error)} />;
}
