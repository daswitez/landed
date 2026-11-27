import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeading } from "@/components/auth/auth-heading";
import { ForgotForm } from "@/components/auth/auth-forms";
import { param } from "@/lib/search-param";

export async function generateMetadata({ params }: PageProps<"/[lang]/forgot-password">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.forgot.metaTitle, robots: { index: false } };
}

export default async function ForgotPage({ params, searchParams }: PageProps<"/[lang]/forgot-password">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.auth;
  return (
    <AuthShell lang={lang} dict={dict} image="/placeholder/hood-2.webp">
      <AuthHeading title={t.forgot.title} body={t.forgot.body} />
      <Suspense fallback={<ForgotForm lang={lang} t={t} />}>
        <WithParams lang={lang} t={t} searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function WithParams({ lang, t, searchParams }: { lang: Locale; t: Dictionary["auth"]; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <ForgotForm lang={lang} t={t} initialError={param(sp.error)} sent={param(sp.sent) === "1"} />;
}
