/**
 * The game rules pages on the website: /rules, /rules/<game>, and the same under /he, /es, /ru and /ar.
 * Each language is one Copy. The text may use **bold**; everything else is escaped.
 */

export const LANGS = ["en", "he", "es", "ru", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const RTL: ReadonlySet<Lang> = new Set(["he", "ar"]);

export const GAMES = ["backgammon", "poker", "yatzy", "scandinavian-yatzy", "maxi-yatzy", "rummy-tiles"] as const;
export type GameSlug = (typeof GAMES)[number];

/** The Yatzy rule sets, one page each: North American at /rules/yatzy, then Scandinavian and Maxi Yatzy. */
export const YATZY_PAGES = ["yatzy", "scandinavian-yatzy", "maxi-yatzy"] as const satisfies readonly GameSlug[];
export type YatzyPage = (typeof YATZY_PAGES)[number];

/** The links between the Yatzy pages: their label, and each rule set's short name. */
export type YatzySwitch = { label: string; names: Record<YatzyPage, string> };

/** When the rules were last checked against the engines. Shown to search engines as the page's date. */
export const RULES_CHECKED = "2026-12-18";

export type Block =
  | { p: string }
  | { list: string[] }
  | { steps: [title: string, text: string][] }
  | { tip: string }
  | { app: string }
  /** Three columns. On a phone each row stacks: the first and last cells, then the middle one under them. */
  | { table: { caption: string; head: [string, string, string]; rows: [string, string, string][] } };

export type Section = { id: string; title: string; blocks: Block[] };

export type GameCopy = {
  /** The game's name on cards and in breadcrumbs. */
  name: string;
  /** The page's H1. */
  title: string;
  /** The <title>, what a search result shows as its headline. Under about 60 characters. */
  metaTitle: string;
  /** The meta description, what a search result shows under the headline. Under about 155 characters. */
  description: string;
  lede: string;
  facts: [value: string, label: string][];
  figure: string;
  /** On the /rules card. */
  summary: string;
  players: string;
  length: string;
  /** "The rules in 30 seconds": label, then the rule. */
  quick: [label: string, text: string][];
  sections: Section[];
  faq: [question: string, answer: string][];
  cta: string;
};

export type Copy = {
  ui: {
    eyebrow: string;
    /** "{n}" is the minutes. */
    minRead: string;
    rules: string;
    home: string;
    onThisPage: string;
    quick: string;
    tip: string;
    app: string;
    faq: string;
    others: string;
    /** "{game}" is the game's name. */
    readRules: string;
    getApp: string;
    hubTitle: string;
    hubMetaTitle: string;
    hubDescription: string;
    hubLede: string;
    hubCtaTitle: string;
    hubCtaBody: string;
    checked: string;
  };
  games: Record<GameSlug, GameCopy>;
};
