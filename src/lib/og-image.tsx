import { ImageResponse } from "next/og";
import { ARTICLES, type ArticleSlug } from "@/content/writing";
import { SITE, type Locale } from "./site";

export const OG_SIZE = { width: 1200, height: 630 };

/** Where an article's share card is served. The .png extension lets a static host send the right content type. */
export function articleOgPath(slug: ArticleSlug, locale: Locale): string {
  return `/og/${locale}/${slug}/card.png`;
}

/** The share card of one article: its title on the site's colours, with the author and the domain. */
export function articleOgImage(slug: ArticleSlug, locale: Locale): ImageResponse {
  const { title, meta } = ARTICLES[slug].text[locale];
  const topic = meta.split(" · ")[0];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "80px 90px 64px",
          background: "#0b0f14",
          color: "#e9eef4",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <svg width="84" height="84" viewBox="0 0 64 64">
            <path
              d="M22 22l-11 10 11 10M42 22l11 10-11 10M36 14l-8 36"
              fill="none"
              stroke="#7ee0b8"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div style={{ display: "flex", marginTop: 36, fontSize: 30, color: "#7ee0b8" }}>{topic}</div>
          <div style={{ display: "flex", marginTop: 18, fontSize: title.length > 70 ? 52 : 60, lineHeight: 1.15 }}>
            {title}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "2px solid #212b38",
            paddingTop: 26,
            fontSize: 28,
            color: "#95a3b6",
          }}
        >
          <span>{SITE.person}</span>
          <span>{SITE.url.replace("https://", "")}</span>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
