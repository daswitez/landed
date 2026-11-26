import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import {
  agentById,
  apartments,
  categories,
  cities,
  getFeatured,
  neighborhoods,
  offices,
} from "@/lib/data/catalog";
import { Hero } from "@/components/landing/hero";
import { Featured } from "@/components/landing/featured";
import { MapSearch } from "@/components/landing/map-search";
import {
  Assistant,
  AssistantLauncher,
  CtaBand,
  Faq,
  Neighborhoods,
  OwnersBand,
  SiteFooter,
  Stats,
  Steps,
  Trust,
} from "@/components/landing/sections";

export default async function LandingPage({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  const featured = getFeatured();
  const places = Object.fromEntries(neighborhoods.map((n) => [n.id, n.name]));
  const showcase = featured[2];
  const agent = agentById(showcase.agentId)!;
  const lisbonHoods = neighborhoods.filter((n) => n.cityId === "lisboa").slice(0, 4);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-surface focus:px-4 focus:py-2">
        {dict.nav.skip}
      </a>
      <Hero lang={lang} dict={dict} />
      <main id="main">
        <Stats dict={dict} />
        <Featured
          lang={lang}
          labels={dict.featured}
          cardLabels={dict.card}
          apartments={featured}
          categories={[...categories].sort((a, b) => a.sortOrder - b.sortOrder)}
          places={places}
        />
        <MapSearch
          lang={lang}
          labels={dict.map}
          perMonth={dict.card.perMonth}
          apartments={apartments}
          neighborhoods={neighborhoods}
          offices={offices}
          cities={cities}
        />
        <Neighborhoods lang={lang} dict={dict} items={lisbonHoods} />
        <Trust lang={lang} dict={dict} apartment={showcase} agent={agent} />
        <Steps dict={dict} />
        <Assistant dict={dict} agent={agentById("ines")!} />
        <OwnersBand lang={lang} dict={dict} />
        <Faq dict={dict} />
        <CtaBand lang={lang} dict={dict} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
      <AssistantLauncher dict={dict} />
    </>
  );
}
