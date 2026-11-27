import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fraunces, Manrope } from "next/font/google";
import { hasLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { CurrencyProvider } from "@/components/ui/currency";
import { getFxRates } from "@/lib/server/fx";
import { SavedProvider } from "@/components/saved/saved-provider";
import { AssistantChat } from "@/components/assistant/assistant-chat";
import { AssistantLauncher } from "@/components/assistant/assistant-launcher";
import { env } from "@/lib/server/env";
import "../globals.css";

const manrope = Manrope({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-manrope",
});

const fraunces = Fraunces({
  subsets: ["latin", "latin-ext"],
  weight: ["300"],
  style: ["italic"],
  variable: "--font-fraunces",
});

export async function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    // Absolute URLs for share cards (OG images) and canonical links
    metadataBase: new URL(env.siteUrl),
    openGraph: { siteName: "Landed", type: "website", locale: { en: "en_GB", pt: "pt_PT", es: "es_ES" }[lang] },
    title: dict.meta.title,
    description: dict.meta.description,
    alternates: {
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const [dict, fx] = await Promise.all([getDictionary(lang), getFxRates()]);

  return (
    // data-scroll-behavior: Next 16 only disables our CSS smooth scrolling during route
    // changes when this is set; without it, navigations animate and can stop mid-page.
    <html lang={lang} className={`${manrope.variable} ${fraunces.variable}`} data-scroll-behavior="smooth">
      {/* Browser extensions (e.g. Grammarly) inject attributes on <body>; this only silences
          attribute mismatches on this element, not in its children. */}
      <body className="min-h-screen" suppressHydrationWarning>
        <CurrencyProvider rates={fx.rates}>
          <SavedProvider lang={lang}>
            {children}
            <AssistantChat lang={lang} labels={dict.chat} docs={dict.detail.docs} />
            {/* Reads the URL (usePathname): streams in after the static shell */}
            <Suspense fallback={null}>
              <AssistantLauncher label={dict.assistant.launcher} />
            </Suspense>
          </SavedProvider>
        </CurrencyProvider>
      </body>
    </html>
  );
}
