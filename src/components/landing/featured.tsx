"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Apartment, Category } from "@/lib/data/types";
import { PropertyCard, type CardLabels } from "@/components/ui/property-card";

type Labels = { overline: string; title: string; body: string; all: string; seeAll: string; empty: string };

export function Featured({
  lang,
  labels,
  cardLabels,
  apartments,
  categories,
  places,
}: {
  lang: Locale;
  labels: Labels;
  cardLabels: CardLabels;
  apartments: Apartment[];
  categories: Category[];
  places: Record<string, string>;
}) {
  const [active, setActive] = useState<string>("all");
  // Only show categories that have at least one featured home.
  const used = categories.filter((c) => apartments.some((a) => a.categoryIds.includes(c.id)));
  const list = active === "all" ? apartments : apartments.filter((a) => a.categoryIds.includes(active));

  return (
    <section id="homes" aria-labelledby="featured-title" className="container-ld py-14 lg:py-24">
      <div className="mb-8 flex flex-col items-start gap-5 md:flex-row md:items-end md:justify-between md:gap-10 lg:mb-10">
        <div className="flex max-w-[640px] flex-col gap-3">
          <p className="overline m-0 uppercase text-telha">{labels.overline}</p>
          <h2 id="featured-title" className="display-l m-0 text-balance">
            {labels.title}
          </h2>
          <p className="body-l m-0 text-ink-muted">{labels.body}</p>
        </div>
        <Link href={`/${lang}/apartments`} className="ld-btn ld-btn--primary shrink-0">
          {labels.seeAll}
          <ArrowRight aria-hidden strokeWidth={1.75} />
        </Link>
      </div>

      <div role="group" aria-label={labels.overline} className="mb-8 flex flex-wrap gap-2">
        {[{ id: "all", name: labels.all }, ...used.map((c) => ({ id: c.id, name: c.name[lang] }))].map((c) => (
          <button
            key={c.id}
            type="button"
            className="ld-chip"
            aria-pressed={active === c.id}
            onClick={() => setActive(c.id)}
          >
            {c.name}
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="body text-ink-muted">{labels.empty}</p>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 lg:gap-y-12">
          {list.map((a) => (
            <PropertyCard
              key={a.id}
              apartment={a}
              lang={lang}
              labels={cardLabels}
              place={places[a.neighborhoodId]}
              href={`/${lang}/apartments/${a.slug}`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
