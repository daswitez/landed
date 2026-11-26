import { lang } from "next/root-params";
import { defaultLocale, hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { PageLoader } from "@/components/ui/page-loader";

// Shown instantly while any route under /[lang] streams in.
export default async function Loading() {
  const current = await lang();
  const dict = await getDictionary(hasLocale(current) ? current : defaultLocale);
  return <PageLoader label={dict.loading.label} message={dict.loading.message} />;
}
