import type { ReactNode } from "react";
import { content } from "@/content";
import { ARTICLES, articlePath, articlePaths, type ArticleSlug } from "@/content/writing";
import { formatDate } from "@/lib/format";
import { articleOgPath } from "@/lib/og-image";
import { HTML_LANG, PATHS, SITE, type Locale } from "@/lib/site";
import { LanguageSwitch } from "./LanguageSwitch";
import { Logo } from "./Logo";

/** Header, title block and footer of an article, in the page's language. */
export function ArticleShell({ slug, locale, children }: { slug: ArticleSlug; locale: Locale; children: ReactNode }) {
  const c = content[locale];
  const article = ARTICLES[slug];
  const text = article.text[locale];
  const url = SITE.url + articlePath(slug, locale);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: text.title,
    description: text.summary,
    inLanguage: HTML_LANG[locale],
    datePublished: article.published,
    dateModified: article.updated,
    url,
    mainEntityOfPage: url,
    image: SITE.url + articleOgPath(slug, locale),
    author: { "@type": "Person", name: SITE.person, url: SITE.url, sameAs: [SITE.linkedin, SITE.github] },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="site-header">
        <div className="wrap bar">
          <a className="brand" href={PATHS[locale]} aria-label={SITE.person}>
            <Logo />
            <span className="brand-name">{SITE.person}</span>
          </a>
          <div className="bar-right">
            <a className="article-back" href={`${PATHS[locale]}#writing`} aria-label={c.nav.writing}>
              ← <span className="article-back-label">{c.nav.writing}</span>
            </a>
            <LanguageSwitch current={locale} label={c.languageSwitch.label} paths={articlePaths(slug)} />
          </div>
        </div>
      </header>
      <main className="article wrap">
        <article>
          <p className="eyebrow mono">{text.meta}</p>
          <h1 className="article-title">{text.title}</h1>
          <p className="article-byline">
            {SITE.person} · <time dateTime={article.published}>{formatDate(article.published, locale)}</time>
            {article.updated !== article.published && (
              <>
                {" "}
                · {c.article.updated} <time dateTime={article.updated}>{formatDate(article.updated, locale)}</time>
              </>
            )}
          </p>
          <div className="article-body">{children}</div>
        </article>
      </main>
      <footer className="site-footer">
        <div className="wrap footer-row">
          <span>
            © {new Date().getFullYear()} {SITE.person} · {SITE.legalName}
          </span>
          <a href={SITE.repo} target="_blank" rel="noopener noreferrer">
            {c.footer.source}
          </a>
        </div>
      </footer>
    </>
  );
}
