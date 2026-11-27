import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeading } from "@/components/auth/auth-heading";
import { SignInForm } from "@/components/auth/auth-forms";
import { param } from "@/lib/search-param";
import { env } from "@/lib/server/env";
import { DemoLogin } from "@/components/auth/demo-login";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-in">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.signIn.metaTitle, robots: { index: false } };
}

export default async function SignInPage({ params, searchParams }: PageProps<"/[lang]/sign-in">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.auth;
  return (
    <AuthShell lang={lang} dict={dict} image="/placeholder/hood-4.webp">
      <AuthHeading title={t.signIn.title} body={t.signIn.body} />
      <Suspense fallback={<SignInForm lang={lang} t={t} />}>
        <WithParams lang={lang} t={t} searchParams={searchParams} />
      </Suspense>
      {env.demoPassword && <DemoLogin lang={lang} t={t.demo} />}
    </AuthShell>
  );
}

async function WithParams({ lang, t, searchParams }: { lang: Locale; t: Dictionary["auth"]; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  return <SignInForm lang={lang} t={t} initialError={param(sp.error)} next={param(sp.next)} />;
}
