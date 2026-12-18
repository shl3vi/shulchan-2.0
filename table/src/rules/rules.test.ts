import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ORIGIN, rulesPath } from "./render.js";
import { COPIES, buildPages, readSiteText, sitemap } from "./routes.js";
import { GAMES, LANGS, type Block, type Copy } from "./types.js";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "../../public");
const site = readSiteText(publicDir);
const pages = buildPages(site);

/** What a Copy looks like with the words taken out: every language must match English. */
function shape(copy: Copy) {
  const block = (b: Block) => {
    if ("list" in b) return `list${b.list.length}`;
    if ("steps" in b) return `steps${b.steps.length}`;
    if ("table" in b) return `table${b.table.rows.length}`;
    return Object.keys(b)[0];
  };
  return GAMES.map((game) => {
    const g = copy.games[game];
    return {
      game,
      facts: g.facts.length,
      quick: g.quick.length,
      faq: g.faq.length,
      sections: g.sections.map((section) => `${section.id}:${section.blocks.map(block).join(",")}`),
    };
  });
}

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

test("every language has the same rules, section by section", () => {
  for (const lang of LANGS) {
    assert.deepEqual(shape(COPIES[lang]), shape(COPIES.en), lang);
    for (const text of strings(COPIES[lang])) assert.ok(text.trim(), `${lang}: an empty string`);
  }
});

test("the site has the words the rules pages need", () => {
  for (const lang of LANGS) {
    for (const key of ["nav.rules", "nav.breadcrumb", "footer.gameRules", "nav.how", "nav.menu", "footer.blurb"]) {
      assert.ok(site[lang][key], `${lang} ${key}`);
    }
  }
});

test("there is a page for every game in every language, and the rules hub", () => {
  assert.equal(pages.size, LANGS.length * (GAMES.length + 1));
  assert.ok(pages.has("/rules"));
  assert.ok(pages.has("/rules/backgammon"));
  assert.ok(pages.has("/he/rules/rummy-tiles"));
  assert.ok(!pages.has("/en/rules"));
});

test("each page is ready for search engines", () => {
  for (const [path, { lang, html }] of pages) {
    const at = `${path} `;
    assert.match(html, new RegExp(`<html lang="${lang}" dir="(ltr|rtl)">`), at);
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, `${at}one h1`);
    assert.ok(html.includes(`<link rel="canonical" href="${ORIGIN}${path}">`), `${at}canonical`);
    for (const other of LANGS) assert.ok(html.includes(`hreflang="${other}" href="${ORIGIN}`), `${at}hreflang ${other}`);
    assert.ok(html.includes('hreflang="x-default"'), `${at}x-default`);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? "";
    const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1] ?? "";
    assert.ok(title.length > 20 && title.length <= 75, `${at}title is ${title.length} characters`);
    assert.ok(description.length > 70 && description.length <= 180, `${at}description is ${description.length} characters`);
    assert.ok(!html.includes("**") && !html.includes("{n}") && !html.includes("{game}"), `${at}unfilled text`);
    assert.ok(!html.includes("undefined"), `${at}undefined`);
    for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(match[1]!) as { "@graph": { "@type": string }[] };
      assert.ok(data["@graph"].some((node) => node["@type"] === "BreadcrumbList"), `${at}breadcrumbs`);
    }
  }
});

test("the section ids the contents link to exist", () => {
  for (const [path, { html }] of pages) {
    for (const match of html.matchAll(/<a href="#([^"]+)">/g)) {
      if (match[1] === "content") continue;
      assert.ok(html.includes(`id="${match[1]}"`), `${path} #${match[1]}`);
    }
  }
});

test("the sitemap lists every rules page with its translations", () => {
  const xml = sitemap();
  for (const path of pages.keys()) assert.ok(xml.includes(`<loc>${ORIGIN}${path}</loc>`), path);
  assert.ok(xml.includes(`hreflang="ar" href="${ORIGIN}${rulesPath("ar", "poker")}"`));
  assert.ok(xml.includes(`<loc>${ORIGIN}/support</loc>`));
});
