import type { MetadataRoute } from "next";
import { env } from "@/lib/server/env";

/** Public pages are crawlable; the panel, accounts, auth screens and the API are not. */
export default function robots(): MetadataRoute.Robots {
  const base = env.siteUrl.replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/*/panel", "/*/account", "/*/sign-in", "/*/sign-up", "/*/forgot-password", "/*/reset-password", "/*/preview"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
