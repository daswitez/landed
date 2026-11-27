import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { agentById, cities, offices } from "@/lib/data/catalog";
import { featuredOf, getListings } from "@/lib/data/listings";
import { Hero } from "@/components/landing/hero";
import { Featured } from "@/components/landing/featured";
import { CommuteTeaser } from "@/components/landing/commute-teaser";
import {
  Assistant,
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

  const listings = await getListings();
  const { apartments, neighborhoods, categories } = listings;
  const featured = featuredOf(listings);
  const places = Object.fromEntries(neighborhoods.map((n) => [n.id, n.name]));
  const showcase = featured[2];
  const agent = listings.agents.find((g) => g.id === showcase.agentId) ?? agentById("ines")!;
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
        <CommuteTeaser
          lang={lang}
          dict={dict}
          cities={cities}
          offices={offices}
          apartments={apartments}
          neighborhoods={neighborhoods}
        />
        <Neighborhoods lang={lang} dict={dict} items={lisbonHoods} />
        <Trust lang={lang} dict={dict} apartment={showcase} agent={agent} />
        <Steps dict={dict} />
        <Assistant dict={dict} agent={agentById("ines")!} />
        <OwnersBand lang={lang} dict={dict} />
        <Faq lang={lang} dict={dict} />
        <CtaBand lang={lang} dict={dict} />
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
