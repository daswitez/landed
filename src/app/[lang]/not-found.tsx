import { lang as rootLang } from "next/root-params";
import Link from "next/link";
import { Home, MapPin, Search } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

/** Localized 404: homes that moved, mistyped links, removed listings. */
export default async function NotFound() {
  const raw = await rootLang();
  const lang = hasLocale(raw) ? raw : "en";
  const dict = await getDictionary(lang);
  const t = dict.notFound;
  return (
    <main id="main" className="ld-azulejo grid min-h-dvh place-items-center px-4 py-10">
      <div className="flex w-full max-w-[560px] flex-col items-start gap-5 rounded-xl bg-surface p-6 shadow-float sm:p-12">
        <Link href={`/${lang}`} className="text-[22px] font-semibold tracking-[-0.02em] text-ink no-underline">Landed</Link>
        <p className="overline m-0 uppercase text-telha">404</p>
        <h1 className="display-l m-0 text-balance">{t.title}</h1>
        <p className="body-l m-0 text-ink-muted">{t.body}</p>
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Link href={`/${lang}/apartments`} className="ld-btn ld-btn--primary justify-center">
            <Search aria-hidden strokeWidth={1.75} />
            {t.homes}
          </Link>
          <Link href={`/${lang}/neighborhoods`} className="ld-btn ld-btn--secondary justify-center">
            <MapPin aria-hidden strokeWidth={1.75} />
            {t.hoods}
          </Link>
          <Link href={`/${lang}`} className="ld-btn ld-btn--secondary justify-center">
            <Home aria-hidden strokeWidth={1.75} />
            {t.home}
          </Link>
        </div>
      </div>
    </main>
  );
}
