import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/landing/site-header";
import { CtaBand, Faq, SiteFooter } from "@/components/landing/sections";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/faq">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).faqPage.metaTitle };
}

export default async function FaqPage({ params }: PageProps<"/[lang]/faq">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="home" />
      <main id="main" className="pt-6 lg:pt-10">
        <Faq lang={lang} dict={dict} asPage />
        <CtaBand lang={lang} dict={dict} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
