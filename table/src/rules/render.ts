import { figure } from "./figures.js";
import type { Block, Copy, GameCopy, GameSlug, Lang } from "./types.js";
import { GAMES, LANGS, RTL, RULES_CHECKED, YATZY_PAGES, type YatzyPage } from "./types.js";
import { YATZY_VARIANTS } from "./yatzyVariants.js";

export const ORIGIN = "https://loochka.com";

/** The site's header and footer strings, by language, from public/assets/i18n.js. */
export type SiteText = Record<Lang, Record<string, string>>;

const LANG_NAMES: Record<Lang, string> = { en: "English", he: "עברית", es: "Español", ru: "Русский", ar: "العربية" };
const OG_LOCALE: Record<Lang, string> = { en: "en_US", he: "he_IL", es: "es_ES", ru: "ru_RU", ar: "ar_AR" };
const LOCALE_FONT: Partial<Record<Lang, string>> = {
  he: "https://fonts.googleapis.com/css2?family=Rubik:wght@400;500;600;700;800&display=swap",
  ar: "https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&display=swap",
};

export function esc(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Escaped text, with **bold** turned into <b>. */
function inline(text: string) {
  return esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>");
}

const plain = (text: string) => text.replace(/\*\*/g, "");

/** The path of a rules page: /rules, /rules/poker, /he/rules, /he/rules/poker. */
export function rulesPath(lang: Lang, game?: GameSlug) {
  return `${lang === "en" ? "" : `/${lang}`}/rules${game ? `/${game}` : ""}`;
}

/** A link to one of the site's other pages, keeping this page's language. */
function sitePath(lang: Lang, path: string, hash = "") {
  return `${path}${lang === "en" ? "" : `?lang=${lang}`}${hash}`;
}

function minutes(game: GameCopy) {
  const words = [game.lede, ...game.sections.flatMap((section) => section.blocks.map(blockText)), ...game.faq.flat()]
    .join(" ")
    .split(/\s+/).length;
  return Math.max(3, Math.round(words / 200));
}

function blockText(block: Block): string {
  if ("p" in block) return block.p;
  if ("list" in block) return block.list.join(" ");
  if ("steps" in block) return block.steps.flat().join(" ");
  if ("tip" in block) return block.tip;
  if ("app" in block) return block.app;
  return block.table.rows.flat().join(" ");
}

function renderBlock(block: Block, copy: Copy): string {
  if ("p" in block) return `<p>${inline(block.p)}</p>`;
  if ("list" in block) return `<ul class="rules-list">${block.list.map((item) => `<li>${inline(item)}</li>`).join("")}</ul>`;
  if ("steps" in block) {
    return `<ol class="rules-steps">${block.steps
      .map(([title, text]) => `<li><h3>${inline(title)}</h3><p>${inline(text)}</p></li>`)
      .join("")}</ol>`;
  }
  if ("tip" in block) return `<aside class="rules-note tip"><p class="rules-note-label">${esc(copy.ui.tip)}</p><p>${inline(block.tip)}</p></aside>`;
  if ("app" in block) return `<aside class="rules-note app"><p class="rules-note-label">${esc(copy.ui.app)}</p><p>${inline(block.app)}</p></aside>`;
  const { caption, head, rows } = block.table;
  return `<div class="rules-table"><table><caption>${esc(caption)}</caption><thead><tr>${head
    .map((cell, i) => `<th scope="col"${i === 2 ? ' class="end"' : ""}>${esc(cell)}</th>`)
    .join("")}</tr></thead><tbody>${rows
    .map(([name, middle, end]) => `<tr><th scope="row">${inline(name)}</th><td class="mid">${inline(middle)}</td><td class="end">${inline(end)}</td></tr>`)
    .join("")}</tbody></table></div>`;
}

function jsonLd(data: unknown) {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

const ORG = { "@type": "Organization", "@id": `${ORIGIN}/#org`, name: "LOOCHKA", url: `${ORIGIN}/`, logo: `${ORIGIN}/assets/apple-touch-icon-kit.png` };

type Head = { lang: Lang; title: string; description: string; game?: GameSlug; type: "article" | "website"; ld: unknown };

function head({ lang, title, description, game, type, ld }: Head) {
  const url = `${ORIGIN}${rulesPath(lang, game)}`;
  const alternates = LANGS.map((other) => `<link rel="alternate" hreflang="${other}" href="${ORIGIN}${rulesPath(other, game)}">`).join("\n  ");
  const font = LOCALE_FONT[lang];
  return `<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${url}">
  ${alternates}
  <link rel="alternate" hreflang="x-default" href="${ORIGIN}${rulesPath("en", game)}">
  <meta name="theme-color" content="#070912">
  <meta property="og:type" content="${type}">
  <meta property="og:site_name" content="LOOCHKA">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${ORIGIN}/assets/og.png">
  <meta property="og:locale" content="${OG_LOCALE[lang]}">
  ${LANGS.filter((other) => other !== lang).map((other) => `<meta property="og:locale:alternate" content="${OG_LOCALE[other]}">`).join("\n  ")}
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/png" href="/assets/favicon-96x96.png" sizes="96x96">
  <link rel="shortcut icon" href="/assets/favicon.ico">
  <link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon-kit.png">
  <meta name="apple-mobile-web-app-title" content="LOOCHKA">
  <link rel="manifest" href="/assets/site.webmanifest">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@1,9..144,560&amp;family=Manrope:wght@400;500;600;700;800&amp;family=Syne:wght@700;800&amp;display=swap" rel="stylesheet">
  ${font ? `<link href="${font}" rel="stylesheet">` : ""}
  <link rel="stylesheet" href="/assets/site.css?v=7">
  <link rel="stylesheet" href="/assets/rules.css?v=2">
  <script src="/assets/site.js?v=3" defer></script>
  ${jsonLd(ld)}
</head>`;
}

function header(lang: Lang, site: SiteText, game?: GameSlug) {
  const s = site[lang];
  const nav = [
    [sitePath(lang, "/", "#how"), s["nav.how"], false],
    [sitePath(lang, "/", "#games"), s["nav.games"], false],
    [rulesPath(lang), s["nav.rules"], true],
    [sitePath(lang, "/support"), s["nav.support"], false],
  ] as const;
  const languages = LANGS.map((other) => {
    const dir = RTL.has(other) ? ' dir="rtl"' : "";
    const current = other === lang ? ' aria-current="true"' : "";
    return `<li><a href="${rulesPath(other, game)}" hreflang="${other}" lang="${other}"${dir}${current}>${LANG_NAMES[other]}</a></li>`;
  }).join("");
  return `<a class="skip" href="#content">${esc(s["skip"]!)}</a>
  <header class="nav">
    <div class="wrap nav-row">
      <a class="brand" href="${sitePath(lang, "/")}" aria-label="${esc(s["nav.home"]!)}">
        <img class="brand-mark" src="/assets/apple-touch-icon-kit.png" alt="" width="34" height="34">
        <span>LOOCHKA</span>
      </a>
      <nav class="nav-links" id="nav-links" aria-label="${esc(s["nav.main"]!)}">
        ${nav.map(([href, label, on]) => `<a href="${href}"${on ? ' aria-current="page"' : ""}>${esc(label!)}</a>`).join("\n        ")}
        <a class="btn nav-cta" href="${sitePath(lang, "/", "#get")}">${esc(s["nav.get"]!)}</a>
      </nav>
      <div class="lang">
        <button class="lang-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-controls="lang-menu" aria-label="${esc(s["lang.choose"]!)}">
          <span>${lang.toUpperCase()}</span>
        </button>
        <ul class="lang-menu" id="lang-menu" hidden>${languages}</ul>
      </div>
      <a class="btn btn-sm" href="${sitePath(lang, "/", "#get")}">${esc(s["nav.get"]!)}</a>
      <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="nav-links" aria-label="${esc(s["nav.menu"]!)}"><span></span><span></span></button>
    </div>
  </header>`;
}

function footer(lang: Lang, site: SiteText) {
  const s = site[lang];
  const col = (title: string, links: [string, string][]) =>
    `<div><h2>${esc(title)}</h2><ul>${links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join("")}</ul></div>`;
  return `<footer class="site-footer">
    <div class="wrap">
      <div class="footer-top">
        <div class="footer-brand">
          <a class="brand" href="${sitePath(lang, "/")}" aria-label="${esc(s["nav.home"]!)}">
            <img class="brand-mark" src="/assets/apple-touch-icon-kit.png" alt="" width="34" height="34">
            <span>LOOCHKA</span>
          </a>
          <p>${esc(s["footer.blurb"]!)}</p>
        </div>
        <nav class="footer-cols" aria-label="${esc(s["footer.label"]!)}">
          ${col(s["footer.product"]!, [
            [sitePath(lang, "/", "#how"), s["footer.how"]!],
            [sitePath(lang, "/", "#games"), s["footer.games"]!],
            [rulesPath(lang), s["footer.gameRules"]!],
            [sitePath(lang, "/", "#get"), s["footer.get"]!],
          ])}
          ${col(s["footer.help"]!, [
            [sitePath(lang, "/support"), s["footer.support"]!],
            [sitePath(lang, "/support", "#report"), s["footer.report"]!],
            ["mailto:support@loochka.com", s["footer.contact"]!],
          ])}
          ${col(s["footer.legal"]!, [
            [sitePath(lang, "/privacy", "#privacy"), s["footer.privacy"]!],
            [sitePath(lang, "/terms"), s["footer.terms"]!],
            [sitePath(lang, "/privacy", "#playing"), s["footer.rules"]!],
          ])}
        </nav>
      </div>
      <div class="footer-bottom">
        <p>© 2026 LOOCHKA</p>
        <p>${esc(s["footer.chips"]!)}</p>
      </div>
    </div>
  </footer>`;
}

function crumbs(copy: Copy, lang: Lang, site: SiteText, game?: GameCopy) {
  const home = `<li><a href="${sitePath(lang, "/")}">${esc(copy.ui.home)}</a></li>`;
  const rules = game ? `<li><a href="${rulesPath(lang)}">${esc(copy.ui.rules)}</a></li>` : `<li aria-current="page">${esc(copy.ui.rules)}</li>`;
  const last = game ? `<li aria-current="page">${esc(game.name)}</li>` : "";
  return `<nav class="rules-crumbs" aria-label="${esc(site[lang]["nav.breadcrumb"]!)}"><ol>${home}${rules}${last}</ol></nav>`;
}

/** On a Yatzy page: links to the same page under the other rule sets. */
function yatzySwitch(lang: Lang, slug: GameSlug) {
  if (!(YATZY_PAGES as readonly string[]).includes(slug)) return "";
  const { label, names } = YATZY_VARIANTS[lang].switch;
  const links = YATZY_PAGES.map((page: YatzyPage) =>
    page === slug
      ? `<a href="${rulesPath(lang, page)}" aria-current="page">${esc(names[page])}</a>`
      : `<a href="${rulesPath(lang, page)}">${esc(names[page])}</a>`,
  ).join("");
  return `<nav class="rules-switch" aria-label="${esc(label)}"><p>${esc(label)}</p><div>${links}</div></nav>`;
}

function breadcrumbLd(copy: Copy, lang: Lang, game?: GameSlug) {
  const items = [
    { name: copy.ui.home, item: `${ORIGIN}/` },
    { name: copy.ui.rules, item: `${ORIGIN}${rulesPath(lang)}` },
    ...(game ? [{ name: copy.games[game].name, item: `${ORIGIN}${rulesPath(lang, game)}` }] : []),
  ];
  return { "@type": "BreadcrumbList", itemListElement: items.map((entry, i) => ({ "@type": "ListItem", position: i + 1, ...entry })) };
}

/** Keeps the page's sections open on wide screens, folds them on a phone, and marks the section in view in the contents. */
const SCRIPT = `<script>
(function () {
  var narrow = window.matchMedia("(max-width: 760px)");
  var sections = Array.prototype.slice.call(document.querySelectorAll(".rules-sec"));
  function fit() {
    var target = decodeURIComponent(location.hash.slice(1));
    sections.forEach(function (s) { s.open = !narrow.matches || s.id === target; });
  }
  fit();
  narrow.addEventListener("change", fit);
  window.addEventListener("hashchange", function () {
    var s = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (s && s.tagName === "DETAILS") s.open = true;
  });
  sections.forEach(function (s) {
    s.querySelector("summary").addEventListener("click", function (event) { if (!narrow.matches) event.preventDefault(); });
  });
  var links = document.querySelectorAll(".rules-toc a[href^='#']");
  if (!("IntersectionObserver" in window) || !links.length) return;
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      links.forEach(function (link) {
        if (link.getAttribute("href") === "#" + entry.target.id) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
    });
  }, { rootMargin: "-20% 0px -70% 0px" });
  document.querySelectorAll(".rules-sec, #faq").forEach(function (s) { observer.observe(s); });
})();
</script>`;

function page(lang: Lang, headHtml: string, site: SiteText, main: string, game?: GameSlug) {
  return `<!doctype html>
<html lang="${lang}" dir="${RTL.has(lang) ? "rtl" : "ltr"}">
${headHtml}
<body class="rules-page">
  ${header(lang, site, game)}
  <main id="content">
${main}
  </main>
  ${footer(lang, site)}
${game ? SCRIPT : ""}
</body>
</html>
`;
}

export function gamePage(lang: Lang, slug: GameSlug, copy: Copy, site: SiteText) {
  const game = copy.games[slug];
  const url = `${ORIGIN}${rulesPath(lang, slug)}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      ORG,
      {
        "@type": "Article",
        "@id": `${url}#article`,
        headline: game.title,
        description: game.description,
        inLanguage: lang,
        image: `${ORIGIN}/assets/og.png`,
        datePublished: RULES_CHECKED,
        dateModified: RULES_CHECKED,
        author: { "@id": ORG["@id"] },
        publisher: { "@id": ORG["@id"] },
        mainEntityOfPage: url,
        about: { "@type": "Game", name: game.name },
      },
      breadcrumbLd(copy, lang, slug),
      {
        "@type": "FAQPage",
        "@id": `${url}#faq`,
        inLanguage: lang,
        mainEntity: game.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: plain(a) } })),
      },
    ],
  };
  const toc = [...game.sections.map((section) => [section.id, section.title]), ["faq", copy.ui.faq]] as const;
  const getApp = sitePath(lang, "/", "#get");
  const main = `    <div class="wrap rules">
      ${crumbs(copy, lang, site, game)}
      ${yatzySwitch(lang, slug)}
      <header class="rules-hero">
        <div class="rules-hero-text">
          <p class="eyebrow">${esc(copy.ui.eyebrow)} · ${esc(copy.ui.minRead.replace("{n}", String(minutes(game))))}</p>
          <h1>${esc(game.title)}</h1>
          <p class="rules-lede">${esc(game.lede)}</p>
          <ul class="rules-facts">${game.facts.map(([value, label]) => `<li><b>${esc(value)}</b><span>${esc(label)}</span></li>`).join("")}</ul>
        </div>
        <figure class="rules-figure">
          <div class="rules-figure-frame">${figure(slug)}</div>
          <figcaption>${esc(game.figure)}</figcaption>
        </figure>
      </header>
      <div class="rules-body">
        <nav class="rules-toc" aria-labelledby="toc-title">
          <p id="toc-title">${esc(copy.ui.onThisPage)}</p>
          <ol>${toc.map(([id, title]) => `<li><a href="#${id}">${esc(title)}</a></li>`).join("")}</ol>
          <a class="btn rules-toc-cta" href="${getApp}">${esc(game.cta)}</a>
        </nav>
        <article class="rules-article">
          <section class="rules-quick" aria-labelledby="quick-title">
            <h2 id="quick-title">${esc(copy.ui.quick)}</h2>
            <dl>${game.quick.map(([label, text]) => `<div><dt>${esc(label)}</dt><dd>${inline(text)}</dd></div>`).join("")}</dl>
          </section>
${game.sections
  .map(
    (section) => `          <details class="rules-sec" id="${section.id}" open>
            <summary><h2>${esc(section.title)}</h2><span class="rules-chev" aria-hidden="true"></span></summary>
            <div class="rules-sec-body">${section.blocks.map((block) => renderBlock(block, copy)).join("")}</div>
          </details>`,
  )
  .join("\n")}
          <section class="rules-faq faq" id="faq" aria-labelledby="faq-title">
            <h2 id="faq-title">${esc(copy.ui.faq)}</h2>
            ${game.faq.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><div><p>${inline(a)}</p></div></details>`).join("\n            ")}
          </section>
          <a class="btn rules-cta" href="${getApp}">${esc(game.cta)}</a>
          <p class="rules-checked">${esc(copy.ui.checked)}</p>
        </article>
      </div>
      <section class="rules-more" aria-labelledby="more-title">
        <h2 id="more-title">${esc(copy.ui.others)}</h2>
        <div class="rules-more-grid">${GAMES.filter((other) => other !== slug)
          .map((other) => `<a class="rules-more-card" href="${rulesPath(lang, other)}"><span class="rules-more-name">${esc(copy.games[other].name)}</span><span>${esc(copy.games[other].summary)}</span></a>`)
          .join("")}</div>
      </section>
    </div>`;
  return page(lang, head({ lang, title: game.metaTitle, description: game.description, game: slug, type: "article", ld }), site, main, slug);
}

const ICONS: Record<GameSlug, string> = {
  backgammon: `<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M6 6h8l-4 18zM18 6h8l-4 18zM30 6h8l-4 18z" fill="#f3a66f"/><circle cx="12" cy="34" r="5" fill="#f7f2e8"/><circle cx="24" cy="34" r="5" fill="#a8b2ff"/></svg>`,
  poker: `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="6" y="8" width="20" height="28" rx="3" fill="#f7f2e8" transform="rotate(-10 16 22)"/><rect x="18" y="8" width="20" height="28" rx="3" fill="#fffaf0" stroke="#f3a66f" stroke-width="2"/><path d="M28 17c-3-4-8 0-4 4l4 4 4-4c4-4-1-8-4-4z" fill="#e4574d"/></svg>`,
  yatzy: `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="7" y="7" width="30" height="30" rx="8" fill="#f3a66f"/><circle cx="15" cy="15" r="2.6" fill="#1c120c"/><circle cx="22" cy="22" r="2.6" fill="#1c120c"/><circle cx="29" cy="29" r="2.6" fill="#1c120c"/></svg>`,
  "scandinavian-yatzy": `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="4" y="11" width="22" height="22" rx="6" fill="#f3a66f"/><rect x="18" y="11" width="22" height="22" rx="6" fill="#f7f2e8" stroke="#15193a" stroke-width="2"/><circle cx="23.5" cy="16.5" r="2" fill="#1c120c"/><circle cx="29" cy="22" r="2" fill="#1c120c"/><circle cx="34.5" cy="27.5" r="2" fill="#1c120c"/></svg>`,
  "maxi-yatzy": `<svg viewBox="0 0 44 44" aria-hidden="true"><rect x="7" y="7" width="30" height="30" rx="8" fill="#a8b2ff"/>${[15, 22, 29]
    .flatMap((y) => [15, 29].map((x) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#15193a"/>`))
    .join("")}</svg>`,
  "rummy-tiles": `<svg viewBox="0 0 44 44" aria-hidden="true">${[0, 1, 2, 3]
    .map((i) => `<rect x="${4 + i * 10}" y="12" width="9" height="20" rx="2" fill="#fffaf0"/><text x="${8.5 + i * 10}" y="26" text-anchor="middle" font-family="Manrope,sans-serif" font-size="9" font-weight="800" fill="#2f6fd6">${4 + i}</text>`)
    .join("")}</svg>`,
};

export function hubPage(lang: Lang, copy: Copy, site: SiteText) {
  const url = `${ORIGIN}${rulesPath(lang)}`;
  const ld = {
    "@context": "https://schema.org",
    "@graph": [
      ORG,
      { "@type": "CollectionPage", "@id": url, url, name: copy.ui.hubTitle, description: copy.ui.hubDescription, inLanguage: lang, publisher: { "@id": ORG["@id"] } },
      breadcrumbLd(copy, lang),
      {
        "@type": "ItemList",
        itemListElement: GAMES.map((game, i) => ({ "@type": "ListItem", position: i + 1, url: `${ORIGIN}${rulesPath(lang, game)}`, name: copy.games[game].title })),
      },
    ],
  };
  const main = `    <div class="wrap rules">
      ${crumbs(copy, lang, site)}
      <header class="rules-hub-hero">
        <h1>${esc(copy.ui.hubTitle)}</h1>
        <p class="rules-lede">${esc(copy.ui.hubLede)}</p>
      </header>
      <div class="rules-cards">${GAMES.map((slug) => {
        const game = copy.games[slug];
        return `<article class="rules-card">
          <span class="rules-card-icon">${ICONS[slug]}</span>
          <h2><a href="${rulesPath(lang, slug)}">${esc(game.name)}</a></h2>
          <p>${esc(game.summary)}</p>
          <ul class="rules-chips"><li>${esc(game.players)}</li><li>${esc(game.length)}</li></ul>
          <span class="rules-card-go" aria-hidden="true">${esc(copy.ui.readRules.replace("{game}", game.name))}</span>
        </article>`;
      }).join("")}</div>
      <section class="rules-band" aria-labelledby="band-title">
        <div><h2 id="band-title">${esc(copy.ui.hubCtaTitle)}</h2><p>${esc(copy.ui.hubCtaBody)}</p></div>
        <a class="btn" href="${sitePath(lang, "/", "#get")}">${esc(copy.ui.getApp)}</a>
      </section>
    </div>`;
  return page(lang, head({ lang, title: copy.ui.hubMetaTitle, description: copy.ui.hubDescription, type: "website", ld }), site, main);
}
