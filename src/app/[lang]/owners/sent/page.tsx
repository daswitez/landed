import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/landing/site-header";

export async function generateMetadata({ params }: PageProps<"/[lang]/owners/sent">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).owners.successTitle, robots: { index: false } };
}

export default async function OwnerRequestSent({ params }: PageProps<"/[lang]/owners/sent">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.owners;

  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="owners" />
      <main id="main" className="container-ld pb-24 pt-10">
        <div className="mx-auto flex max-w-[680px] flex-col items-start gap-6 rounded-xl bg-surface p-6 shadow-card sm:p-14" role="status">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-[var(--success-100)] text-[var(--success-600)]">
            <Check aria-hidden size={26} strokeWidth={2} />
          </span>
          <h1 className="display-l m-0 text-balance">{t.successTitle}</h1>
          <p className="body-l m-0 text-ink-muted">{t.successBody}</p>
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {t.next.map((n, i) => (
              <li key={n} className="flex gap-3 text-[15px] leading-6">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white">{i + 1}</span>
                {n}
              </li>
            ))}
          </ol>
          <Link href={`/${lang}`} className="ld-btn ld-btn--primary">
            {t.successBack}
          </Link>
        </div>
      </main>
    </>
  );
}
