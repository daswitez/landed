"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import type { Apartment } from "@/lib/data/types";
import { tpl } from "@/lib/tpl";
import { PropertyCard } from "@/components/ui/property-card";
import { useSaved } from "@/components/saved/saved-provider";

/** The homes this person saved, newest first. Tapping the heart again removes one. */
export function SavedHomes({
  lang,
  t,
  card,
  apartments,
  places,
}: {
  lang: Locale;
  t: Dictionary["auth"]["account"];
  card: Dictionary["card"];
  apartments: Apartment[];
  places: Record<string, string>;
}) {
  const { signedIn, slugs } = useSaved();
  const homes = slugs.map((s) => apartments.find((a) => a.slug === s)).filter((a): a is Apartment => Boolean(a));

  return (
    <section aria-labelledby="saved-title" className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <h2 id="saved-title" className="m-0 flex items-center gap-3 text-[30px] font-semibold tracking-[-0.015em]">
          <Heart aria-hidden size={26} strokeWidth={2} className="fill-current text-telha" />
          {t.savedTitle}
        </h2>
        {homes.length > 0 && <span className="text-[14px] font-semibold text-ink-muted">{tpl(t.savedCount, { n: homes.length })}</span>}
      </div>

      {signedIn === null ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-surface-sunk" />
          ))}
        </div>
      ) : homes.length === 0 ? (
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-dashed border-[var(--pedra-400)] p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-8">
          <p className="body-l m-0 max-w-[560px] text-ink-muted">{t.savedEmpty}</p>
          <Link href={`/${lang}/apartments`} className="ld-btn ld-btn--primary shrink-0">
            {t.savedEmptyCta}
          </Link>
        </div>
      ) : (
        <ul className="m-0 grid list-none grid-cols-1 gap-x-6 gap-y-10 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {homes.map((a) => (
            <li key={a.id}>
              <PropertyCard
                apartment={a}
                lang={lang}
                labels={card}
                place={places[a.neighborhoodId] ?? ""}
                href={`/${lang}/apartments/${a.slug}`}
                sizes="(min-width: 1440px) 420px, 30vw"
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
