import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MailCheck } from "lucide-react";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { AuthShell } from "@/components/auth/auth-shell";
import { CheckEmailBody } from "@/components/auth/check-email";

export async function generateMetadata({ params }: PageProps<"/[lang]/sign-up/check-email">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  return { title: (await getDictionary(lang)).auth.check.metaTitle, robots: { index: false } };
}

export default async function CheckEmailPage({ params }: PageProps<"/[lang]/sign-up/check-email">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const t = dict.auth.check;
  return (
    <AuthShell lang={lang} dict={dict} image="/placeholder/hero-lisboa.webp">
      <div className="flex flex-col gap-6" role="status">
        <span className="grid h-16 w-16 place-items-center rounded-full bg-azulejo-100 text-brand">
          <MailCheck aria-hidden size={30} strokeWidth={1.75} />
        </span>
        <h1 id="auth-title" className="m-0 text-[clamp(2rem,1.5rem+2vw,2.75rem)] font-light leading-[1.05] tracking-[-0.025em]">
          {t.title}
        </h1>
        <CheckEmailBody withEmail={t.bodyWithEmail} without={t.body} />
        <ul className="m-0 flex list-none flex-col gap-3 rounded-xl bg-surface-sunk p-5">
          {t.tips.map((tip, i) => (
            <li key={tip} className="flex gap-3 text-[14px] leading-[21px]">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink text-[12px] font-semibold text-white">{i + 1}</span>
              {tip}
            </li>
          ))}
        </ul>
        <Link href={`/${lang}/apartments`} className="ld-btn ld-btn--secondary self-start">
          {t.cta}
        </Link>
      </div>
    </AuthShell>
  );
}
