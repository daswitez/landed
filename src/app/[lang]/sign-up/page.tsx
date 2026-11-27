import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, type Locale } from "@/i18n/config";
import { getDictionary, type Dictionary } from "@/i18n/dictionaries";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthHeading } from "@/components/auth/auth-heading";
import { SignUpForm } from "@/components/auth/auth-forms";
import { param } from "@/lib/search-param";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-up">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = (await getDictionary(lang)).auth.signUp;
  return { title: t.metaTitle, description: t.body };
}

export default async function SignUpPage({ params, searchParams }: PageProps<"/[lang]/sign-up">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.auth;
  return (
    <AuthShell lang={lang} dict={dict} image="/placeholder/hero-lisboa.webp">
      <AuthHeading title={t.signUp.title} body={t.signUp.body} />
      <Suspense fallback={<SignUpForm lang={lang} t={t} />}>
        <WithParams lang={lang} t={t} searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function WithParams({ lang, t, searchParams }: { lang: Locale; t: Dictionary["auth"]; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const type = param(sp.type);
  return <SignUpForm lang={lang} t={t} initialError={param(sp.error)} initialType={type === "owner" ? "owner" : "tenant"} />;
}
