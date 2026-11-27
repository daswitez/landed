import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Clock, MapPin } from "lucide-react";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { SiteHeader } from "@/components/landing/site-header";
import { SiteFooter } from "@/components/landing/sections";
import { ContactForm } from "@/components/contact/contact-form";

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: PageProps<"/[lang]/contact">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).contact.metaTitle };
}

export default async function ContactPage({ params }: PageProps<"/[lang]/contact">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const c = dict.contact;
  return (
    <>
      <SiteHeader lang={lang} dict={dict} current="home" />
      <main id="main" className="container-ld grid grid-cols-1 gap-10 pb-20 pt-6 lg:grid-cols-12 lg:gap-12 lg:pt-10">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <p className="overline m-0 uppercase text-telha">{c.overline}</p>
          <h1 className="display-l m-0">{c.title}</h1>
          <p className="body-l m-0 text-ink-muted">{c.body}</p>
          <dl className="m-0 mt-4 flex flex-col gap-4">
            <div className="flex gap-3">
              <MapPin aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <dt className="font-semibold">{c.where}</dt>
                <dd className="m-0 text-ink-muted">{c.whereBody}</dd>
              </div>
            </div>
            <div className="flex gap-3">
              <Clock aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-brand" />
              <div>
                <dt className="font-semibold">{c.hours}</dt>
                <dd className="m-0 text-ink-muted">{c.hoursBody}</dd>
              </div>
            </div>
          </dl>
        </div>
        <div className="lg:col-span-7">
          <ContactForm lang={lang} t={dict.inquiry} c={c} />
        </div>
      </main>
      <SiteFooter lang={lang} dict={dict} />
    </>
  );
}
