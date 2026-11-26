import { lang as rootLang } from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { PageLoader } from "@/components/ui/page-loader";

// Design preview: the loading screen held on screen so it can be reviewed (/en/preview/loading).
export default async function LoadingPreview() {
  // Root param: known at prerender time, so the shell stays instant.
  const lang = await rootLang();
  if (!hasLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  return <PageLoader label={dict.loading.label} message={dict.loading.message} />;
}
