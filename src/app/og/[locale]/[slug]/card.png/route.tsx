import { ARTICLE_SLUGS, type ArticleSlug } from "@/content/writing";
import { articleOgImage } from "@/lib/og-image";
import { LOCALES, type Locale } from "@/lib/site";

export const dynamic = "force-static";
export const dynamicParams = false;

/** One share card per article and language, exported as /og/<locale>/<slug>/card.png. */
export function generateStaticParams() {
  return LOCALES.flatMap((locale) => ARTICLE_SLUGS.map((slug) => ({ locale, slug })));
}

export async function GET(_request: Request, { params }: { params: Promise<{ locale: string; slug: string }> }) {
  // dynamicParams is off, so only the pairs from generateStaticParams reach this handler.
  const { locale, slug } = await params;
  return articleOgImage(slug as ArticleSlug, locale as Locale);
}
