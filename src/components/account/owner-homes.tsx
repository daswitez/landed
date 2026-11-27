import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatDate, formatEUR } from "@/lib/format";
import { tpl } from "@/lib/tpl";

export type OwnerHome = {
  id: string;
  slug: string;
  title: string;
  status: keyof Dictionary["auth"]["account"]["ownerHomes"]["statuses"];
  total: number;
  cover: string | null;
  rental: { start: string; rent: number } | null;
};

/** Owners see the homes linked to their account, their status and the current rental. */
export function OwnerHomes({ lang, t, homes }: { lang: Locale; t: Dictionary["auth"]["account"]["ownerHomes"]; homes: OwnerHome[] }) {
  return (
    <section aria-labelledby="owner-homes" className="flex flex-col gap-4">
      <h2 id="owner-homes" className="heading-l m-0">{t.title}</h2>
      {homes.length === 0 ? (
        <p className="body-l m-0 rounded-xl bg-surface-sunk p-5 text-ink-muted sm:p-8">{t.empty}</p>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {homes.map((h) => (
            <li key={h.id} className="flex flex-col overflow-hidden rounded-xl bg-surface shadow-card">
              <span className="block aspect-[4/3] bg-surface-sunk">
                {h.cover && (
                  // eslint-disable-next-line @next/next/no-img-element -- owner's own listing photo from Storage
                  <img src={h.cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </span>
              <div className="flex flex-col gap-2 p-4">
                <span className="self-start rounded-full bg-azulejo-100 px-2.5 py-1 text-[12px] font-semibold text-brand">{t.statuses[h.status]}</span>
                <strong className="text-[16px] font-semibold">{h.title}</strong>
                <span className="text-[14px] font-semibold tabular-nums">{formatEUR(h.total, lang)}</span>
                {h.rental && (
                  <span className="text-[14px] text-ink-muted">
                    {tpl(t.rentedTo, { date: formatDate(h.rental.start, lang), rent: formatEUR(h.rental.rent, lang) })}
                  </span>
                )}
                {(h.status === "published" || h.status === "reserved") && (
                  <Link href={`/${lang}/apartments/${h.slug}`} className="ld-btn ld-btn--sm ld-btn--secondary mt-1 self-start">
                    {t.view}
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
