import Image from "next/image";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Check, ShieldCheck } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { cities } from "@/lib/data/catalog";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { OwnerRequestForm } from "@/components/owners/owner-request-form";

export async function generateMetadata({ params }: PageProps<"/[lang]/owners">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: `${dict.owners.overline} · Landed`, description: dict.owners.body };
}

export default async function OwnersPage({ params }: PageProps<"/[lang]/owners">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.owners;

  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="owners" />
      <main id="main">
        {/* Intro */}
        <section className="container-ld grid grid-cols-1 items-stretch gap-4 pb-12 pt-4 lg:grid-cols-12 lg:gap-6 lg:pb-16 lg:pt-6">
          <div className="flex min-w-0 flex-col justify-center gap-5 rounded-xl bg-telha-100 p-6 sm:p-10 lg:col-span-6 lg:gap-6 lg:p-14">
            <p className="overline m-0 uppercase text-telha">{t.overline}</p>
            <h1 className="m-0 text-balance text-[clamp(2.25rem,1.5rem+3vw,3.75rem)] font-light leading-[1.04] tracking-[-0.025em]">{t.title}</h1>
            <p className="body-l m-0 text-pretty text-ink-muted">{t.body}</p>
            <div>
              <a href="#owner-form" className="ld-btn ld-btn--primary">
                {t.formTitle}
              </a>
            </div>
          </div>
          <figure className="relative m-0 min-h-[260px] overflow-hidden rounded-xl sm:min-h-[380px] lg:col-span-6 lg:min-h-[520px]">
            <Image src="/placeholder/hood-2.webp" alt="" fill loading="eager" fetchPriority="high" sizes="(min-width: 1024px) 680px, 100vw" className="object-cover" />
            <figcaption className="absolute bottom-4 left-4 rounded-full bg-glass px-3 py-1 text-[12px] text-ink-muted backdrop-blur-md">
              {t.photoNote}
            </figcaption>
          </figure>
        </section>

        {/* Steps */}
        <section aria-labelledby="owner-steps" className="container-ld pb-20">
          <h2 id="owner-steps" className="display-l m-0 mb-10">
            {t.stepsTitle}
          </h2>
          <ol className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {t.steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-3 border-t-2 border-ink pt-6">
                <span className="text-[48px] font-light leading-none tracking-[-0.03em] text-[var(--pedra-400)] tabular-nums">0{i + 1}</span>
                <h3 className="heading-m m-0">{s.title}</h3>
                <p className="body m-0 text-ink-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Form + aside */}
        <section id="owner-form" aria-labelledby="owner-form-title" className="bg-surface-sunk py-20">
          <div className="container-ld grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="flex min-w-0 flex-col gap-8 rounded-xl bg-surface p-5 shadow-card sm:p-10 lg:col-span-7 lg:p-12">
              <div className="flex flex-col gap-2">
                <h2 id="owner-form-title" className="display-l m-0">
                  {t.formTitle}
                </h2>
                <p className="body m-0 text-ink-muted">{t.formIntro}</p>
              </div>
              <OwnerRequestForm lang={lang} t={t} cities={cities.map((c) => ({ id: c.id, name: c.name }))} />
            </div>

            <aside className="flex flex-col gap-6 lg:col-span-5">
              <div className="sticky top-6 flex flex-col gap-6">
                <div className="flex flex-col gap-4 rounded-lg bg-surface p-8 shadow-card">
                  <h3 className="heading-m m-0">{t.nextTitle}</h3>
                  <ol className="m-0 flex list-none flex-col gap-4 p-0">
                    {t.next.map((n, i) => (
                      <li key={n} className="flex gap-3 text-[15px] leading-6">
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white">
                          {i + 1}
                        </span>
                        {n}
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="flex flex-col gap-3 rounded-lg bg-surface p-8 shadow-card">
                  <h3 className="heading-m m-0">{t.careTitle}</h3>
                  <ul className="m-0 flex list-none flex-col gap-3 p-0">
                    {t.care.map((c) => (
                      <li key={c} className="flex items-start gap-3 text-[15px] leading-6">
                        <Check aria-hidden size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-[var(--success-600)]" />
                        {c}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-2 rounded-md bg-electrico-100 p-4">
                    <p className="label m-0">{t.feeTitle}</p>
                    <p className="body-s m-0 mt-1 text-ink">{t.feeBody}</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-lg bg-azulejo-100 p-6 text-brand">
                  <ShieldCheck aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                  <div>
                    <p className="label m-0">{t.privacyTitle}</p>
                    <p className="body-s m-0 mt-1 text-ink">{t.privacyBody}</p>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </section>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
