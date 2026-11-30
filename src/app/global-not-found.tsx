import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { PATHS, SITE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: `Page not found | ${SITE.person}`,
  robots: { index: false },
  icons: { icon: "/icon.svg" },
};

/**
 * The one 404 page a static host can serve, so it speaks both languages.
 * It needs its own <html> because each language has a separate root layout.
 */
export default function GlobalNotFound() {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <div className="wrap bar">
            <a className="brand" href={PATHS.en} aria-label={SITE.person}>
              <Logo />
              <span className="brand-name">{SITE.person}</span>
            </a>
          </div>
        </header>
        <main className="not-found wrap">
          <p className="eyebrow mono">404</p>
          <h1>This page does not exist.</h1>
          <p lang="pt-BR">Esta página não existe.</p>
          <ul className="not-found-links">
            <li>
              <a href={PATHS.en}>Home</a>
            </li>
            <li>
              <a href={`${PATHS.en}#writing`}>Writing</a>
            </li>
            <li>
              <a href={PATHS.pt} lang="pt-BR" hrefLang="pt-BR">
                Início (português)
              </a>
            </li>
          </ul>
        </main>
      </body>
    </html>
  );
}
