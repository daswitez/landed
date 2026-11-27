import { ImageResponse } from "next/og";
import sharp from "sharp";
import { hasLocale } from "@/i18n/config";
import { getListings } from "@/lib/data/listings";
import { totalMonthly } from "@/lib/data/types";
import { formatEUR } from "@/lib/format";

export const alt = "Landed";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const PER_MONTH = { en: "/month, all included", pt: "/mês, tudo incluído", es: "/mes, todo incluido" };

/**
 * Share card for a listing (WhatsApp, LinkedIn, Slack…): the cover photo, the title, the area
 * and the total monthly price. The cover is WebP, which the renderer can't read, so sharp turns it into JPEG first.
 */
export default async function Image({ params }: { params: Promise<{ lang: string; slug: string }> }) {
  const { lang: raw, slug } = await params;
  const lang = hasLocale(raw) ? raw : "en";
  const { apartments, neighborhoods } = await getListings();
  const a = apartments.find((x) => x.slug === slug);

  let photo: string | null = null;
  if (a?.image.startsWith("http")) {
    try {
      const res = await fetch(a.image);
      const jpg = await sharp(Buffer.from(await res.arrayBuffer())).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
      photo = `data:image/jpeg;base64,${jpg.toString("base64")}`;
    } catch {
      photo = null;
    }
  }
  const hood = a ? (neighborhoods.find((n) => n.id === a.neighborhoodId)?.name ?? "") : "";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", background: "#1d4e9e", fontFamily: "sans-serif" }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element -- rendered by next/og, not the browser
          <img src={photo} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, objectFit: "cover" }} />
        )}
        <div style={{ position: "absolute", top: 0, left: 0, width: 1200, height: 630, backgroundImage: "linear-gradient(180deg, rgba(27,29,31,0) 25%, rgba(27,29,31,0.88) 100%)" }} />
        <div style={{ position: "absolute", top: 44, left: 56, display: "flex", padding: "10px 22px", borderRadius: 999, background: "white", fontSize: 30, fontWeight: 700, color: "#1b1d1f" }}>
          Landed
        </div>
        <div style={{ position: "absolute", left: 56, right: 56, bottom: 52, display: "flex", flexDirection: "column", color: "white" }}>
          <div style={{ fontSize: 30, opacity: 0.9 }}>{hood ? `${hood} · ${a?.cityId === "porto" ? "Porto" : "Lisboa"}` : "Lisboa · Porto"}</div>
          <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.1, marginTop: 8 }}>{a ? a.title[lang] : "Furnished homes, visited for you"}</div>
          {a && (
            <div style={{ display: "flex", alignItems: "baseline", marginTop: 18, fontSize: 40, fontWeight: 700 }}>
              {formatEUR(totalMonthly(a), lang)}
              <span style={{ fontSize: 26, fontWeight: 400, marginLeft: 10, opacity: 0.9 }}>{PER_MONTH[lang]}</span>
            </div>
          )}
        </div>
      </div>
    ),
    size,
  );
}
