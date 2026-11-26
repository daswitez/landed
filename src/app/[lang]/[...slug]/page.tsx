import { lang as rootLang } from "next/root-params";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

// Placeholder for routes that are designed but not built yet (/apartments, /neighborhoods, …).
export async function generateStaticParams() {
  return locales.flatMap((lang) =>
    ["apartments", "neighborhoods", "sign-in"].map((s) => ({ lang, slug: [s] })),
  );
}

export default async function ComingSoon() {
  // Root param: known at prerender time, so the shell stays instant.
  const lang = await rootLang();
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);

  return (
    <main className="ld-azulejo grid min-h-screen place-items-center p-10">
      <div className="flex max-w-[520px] flex-col items-start gap-4 rounded-xl bg-surface p-12 shadow-float">
        <span className="text-[22px] font-semibold tracking-[-0.02em]">Landed</span>
        <h1 className="display-l m-0">{dict.soon.title}</h1>
        <p className="body-l m-0 text-ink-muted">{dict.soon.body}</p>
        <Link href={`/${lang}`} className="ld-btn ld-btn--primary">
          {dict.soon.back}
        </Link>
      </div>
    </main>
  );
}
