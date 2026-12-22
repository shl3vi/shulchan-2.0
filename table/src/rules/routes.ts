import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Router } from "express";
import { ar } from "./ar.js";
import { en } from "./en.js";
import { es } from "./es.js";
import { he } from "./he.js";
import { ORIGIN, gamePage, hubPage, rulesPath, type SiteText } from "./render.js";
import { ru } from "./ru.js";
import { GAMES, LANGS, RULES_CHECKED, type Copy, type Lang } from "./types.js";

export const COPIES: Record<Lang, Copy> = { en, he, es, ru, ar };

/** The site's own translations, the catalogs in public/assets/i18n.js, read the way its tests read them. */
export function readSiteText(publicDir: string): SiteText {
  const src = readFileSync(join(publicDir, "assets/i18n.js"), "utf8");
  const prefix = "const catalogs = ";
  const start = src.indexOf(prefix) + prefix.length;
  const end = src.indexOf("/* catalogs:end */");
  const expr = src.slice(start, end).trim().replace(/;\s*$/, "");
  return Function(`"use strict"; return (${expr});`)() as SiteText;
}

/** Every rules page, by path. */
export function buildPages(site: SiteText) {
  const pages = new Map<string, { lang: Lang; html: string }>();
  for (const lang of LANGS) {
    pages.set(rulesPath(lang), { lang, html: hubPage(lang, COPIES[lang], site) });
    for (const game of GAMES) pages.set(rulesPath(lang, game), { lang, html: gamePage(lang, game, COPIES[lang], site) });
  }
  return pages;
}

/** The site's pages for search engines: one address per language for each rules page, with its translations linked. */
export function sitemap() {
  const plain = ["/", "/support", "/terms", "/privacy", "/account"].map((path) => `  <url><loc>${ORIGIN}${path}</loc></url>`);
  const rules = [undefined, ...GAMES].flatMap((game) =>
    LANGS.map((lang) => {
      const links = LANGS.map((other) => `<xhtml:link rel="alternate" hreflang="${other}" href="${ORIGIN}${rulesPath(other, game)}"/>`).join("");
      const fallback = `<xhtml:link rel="alternate" hreflang="x-default" href="${ORIGIN}${rulesPath("en", game)}"/>`;
      return `  <url><loc>${ORIGIN}${rulesPath(lang, game)}</loc><lastmod>${RULES_CHECKED}</lastmod>${links}${fallback}</url>`;
    }),
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${[...plain, ...rules].join("\n")}
</urlset>
`;
}

export const ROBOTS = `User-agent: *
Allow: /
Disallow: /api/
Disallow: /auth/
Disallow: /dev/
Disallow: /join
Disallow: /play

# Google's ad crawler ignores the group above. It may read the web game, where the ads are.
User-agent: Mediapartners-Google
Allow: /
Disallow: /api/
Disallow: /auth/
Disallow: /dev/
Disallow: /join

Sitemap: ${ORIGIN}/sitemap.xml
`;

export function rulesRouter(publicDir: string) {
  const pages = buildPages(readSiteText(publicDir));
  const map = sitemap();
  const router = Router();
  router.get("/robots.txt", (_req, res) => {
    res.type("text/plain").set("Cache-Control", "public, max-age=3600").send(ROBOTS);
  });
  router.get("/sitemap.xml", (_req, res) => {
    res.type("application/xml").set("Cache-Control", "public, max-age=3600").send(map);
  });
  router.get(/^\/(?:[a-z]{2}\/)?rules(?:\/.*)?$/, (req, res, next) => {
    const query = req.originalUrl.slice(req.path.length);
    // One address per page: no trailing slash, and English without /en.
    const canonical = req.path.replace(/\/+$/, "").replace(/^\/en(?=\/rules)/, "");
    if (canonical !== req.path) {
      if (!pages.has(canonical)) return next();
      return res.redirect(301, `${canonical}${query}`);
    }
    const page = pages.get(req.path);
    if (!page) return next();
    res
      .type("html")
      .set("Content-Language", page.lang)
      .set("Cache-Control", "public, max-age=600")
      .send(page.html);
  });
  return router;
}
