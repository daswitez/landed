import Image from "next/image";
import { ShieldCheck, TrainFront } from "lucide-react";
import type { Locale } from "@/i18n/config";
import type { Apartment } from "@/lib/data/types";
import { totalMonthly } from "@/lib/data/types";
import { formatDate, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";
import { PriceEstimate } from "./currency";
import { SaveButton } from "@/components/saved/save-button";

export type CardLabels = {
  visited: string;
  studio: string;
  bedrooms: string;
  bedroomsPlural: string;
  months: string;
  perMonth: string;
  allIncluded: string;
  estimate: string;
  from: string;
  pets: string;
  save: string;
  saved: string;
};

export function bedroomsLabel(n: number, l: CardLabels) {
  if (n === 0) return l.studio;
  return tpl(n === 1 ? l.bedrooms : l.bedroomsPlural, { n });
}

export function PropertyCard({
  apartment,
  lang,
  labels,
  place,
  href,
  commute,
  sizes = "(min-width: 1280px) 420px, 33vw",
}: {
  apartment: Apartment;
  lang: Locale;
  labels: CardLabels;
  place: string;
  href: string;
  /** Optional commute badge on the photo ("12 min" / "≈ 14 min"), with a full-text label for screen readers. */
  commute?: { short: string; full: string };
  sizes?: string;
}) {
  const total = totalMonthly(apartment);
  return (
    // The heart is a sibling of the link (a button inside a link is invalid HTML)
    <div className="group relative">
      <a href={href} className="flex flex-col gap-3 text-ink no-underline">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-sunk">
          <Image
            src={apartment.image}
            alt={apartment.imageAlt[lang]}
            fill
            sizes={sizes}
            quality={90}
            className="object-cover transition-transform duration-[400ms] ease-(--ease-out) group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
          <div className="absolute left-3 right-16 top-3 flex flex-wrap gap-2">
            <span className="ld-verified ld-verified--on-photo">
              <ShieldCheck aria-hidden strokeWidth={1.75} />
              {tpl(labels.visited, {
                date: formatDate(apartment.visitedOn, lang),
              })}
            </span>
          </div>
          <span className="absolute bottom-3 left-3 rounded-full bg-glass px-3 py-1.5 backdrop-blur-md">
            <span className="place-name text-[17px] leading-none text-ink">
              {place}
            </span>
          </span>
          {commute && (
            <span className="absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-[13px] font-bold text-white shadow-card">
              <TrainFront aria-hidden size={15} strokeWidth={2} />
              <span aria-hidden>{commute.short}</span>
              <span className="sr-only">{commute.full}</span>
            </span>
          )}
        </div>
        <div className="flex flex-col gap-1.5 px-1">
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[13px] text-ink-muted">
            <span>{bedroomsLabel(apartment.bedrooms, labels)}</span>
            <span aria-hidden>·</span>
            <span>{apartment.areaM2} m²</span>
            <span aria-hidden>·</span>
            <span>
              {tpl(labels.months, {
                min: apartment.minMonths,
                max: apartment.maxMonths,
              })}
            </span>
            {apartment.petsAllowed && (
              <>
                <span aria-hidden>·</span>
                <span>{labels.pets}</span>
              </>
            )}
          </div>
          <h3 className="m-0 text-[17px] font-semibold leading-6">
            {apartment.title[lang]}
          </h3>

          <p className="m-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <strong className="text-[17px] font-bold tabular-nums">
              {formatEUR(total, lang)}
              <span className="font-normal text-ink-muted">
                {labels.perMonth}
              </span>
            </strong>
            <span className="text-[13px] text-ink-muted">
              {labels.allIncluded}
            </span>
          </p>
          <PriceEstimate
            eur={total}
            lang={lang}
            estimateLabel={labels.estimate}
            className="self-start rounded-sm bg-electrico-100 px-2 py-0.5 text-[12px] font-medium text-[var(--warning-700)]"
          />
        </div>
      </a>
      <SaveButton
        slug={apartment.slug}
        label={labels.save}
        savedLabel={labels.saved}
        className="absolute right-3 top-3 z-10"
      />
    </div>
  );
}
