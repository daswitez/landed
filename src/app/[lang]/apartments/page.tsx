import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, locales, type Locale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { cities, offices } from "@/lib/data/catalog";
import { getListings } from "@/lib/data/listings";
import { parseFilters } from "@/lib/search/filters";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { HomesExplorer } from "@/components/homes/homes-explorer";

export async function generateMetadata({ params }: PageProps<"/[lang]/apartments">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const t = (await getDictionary(lang)).homes;
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}/apartments`])) },
  };
}

export default async function HomesPage({ params, searchParams }: PageProps<"/[lang]/apartments">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="homes" />
      <main>
        {/* searchParams is request data: it streams in behind the static shell */}
        <Suspense fallback={<ExplorerSkeleton label={dict.homes.loading} />}>
          <Explorer lang={lang} dict={dict} searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}

async function Explorer({
  lang,
  dict,
  searchParams,
}: {
  lang: Locale;
  dict: Awaited<ReturnType<typeof getDictionary>>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [initial, { apartments, neighborhoods, categories }] = await Promise.all([
    searchParams.then((sp) => parseFilters(sp, offices)),
    getListings(),
  ]);
  return (
    <HomesExplorer
      lang={lang}
      initial={initial}
      labels={dict.homes}
      card={dict.card}
      cities={cities}
      offices={offices}
      neighborhoods={neighborhoods}
      categories={categories}
      apartments={apartments}
    />
  );
}

function ExplorerSkeleton({ label }: { label: string }) {
  return (
    <div aria-busy="true">
      <div className="container-ld pb-6 pt-4 lg:pb-10 lg:pt-6">
        <div className="h-[48px] w-full max-w-[420px] animate-pulse rounded-lg bg-surface-sunk lg:h-[68px]" />
        <div className="mt-6 h-[110px] animate-pulse rounded-xl bg-azulejo-100 lg:mt-8" />
      </div>
      <div className="container-ld grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-1 content-start gap-6 sm:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-surface-sunk" />
          ))}
        </div>
        <div className="hidden h-[calc(100dvh-32px)] place-items-center rounded-xl bg-[var(--calcario-200)] text-[14px] text-ink-muted lg:grid">{label}</div>
      </div>
    </div>
  );
}
