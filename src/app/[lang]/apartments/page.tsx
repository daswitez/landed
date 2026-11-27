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
      <div className="container-ld pb-10 pt-6">
        <div className="h-[68px] w-[420px] animate-pulse rounded-lg bg-surface-sunk" />
        <div className="mt-8 h-[110px] animate-pulse rounded-xl bg-azulejo-100" />
      </div>
      <div className="grid h-[calc(100dvh-68px)] grid-cols-[minmax(0,5fr)_minmax(0,6fr)] border-t border-line">
        <div className="grid place-items-center bg-[var(--calcario-200)] text-[14px] text-ink-muted">{label}</div>
        <div className="grid grid-cols-2 content-start gap-6 p-8">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-surface-sunk" />
          ))}
        </div>
      </div>
    </div>
  );
}
