import type { MetadataRoute } from "next";
import { HTML_LANG, LOCALES, PATHS, SITE } from "@/lib/site";
import { ARTICLES, ARTICLE_SLUGS, articlePath } from "@/content/writing";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = { en: SITE.url + PATHS.en, "pt-BR": SITE.url + PATHS.pt };
  // The home pages carry no lastModified: a build-time date would claim a change on every deploy.
  const pages = LOCALES.map((locale) => ({
    url: SITE.url + PATHS[locale],
    alternates: { languages },
  }));
  const articles = ARTICLE_SLUGS.flatMap((slug) => {
    const alternates = {
      languages: Object.fromEntries(LOCALES.map((l) => [HTML_LANG[l], SITE.url + articlePath(slug, l)])),
    };
    return LOCALES.map((locale) => ({
      url: SITE.url + articlePath(slug, locale),
      lastModified: ARTICLES[slug].updated,
      alternates,
    }));
  });
  return [...pages, ...articles];
}
