import { allGames, type GameKind } from "./games/index.js";

export type AdsMode = "off" | "test" | "live";

/**
 * The browser's banner comes from AdSense, not AdMob, so it has its own switch.
 * off: no banner. test: an empty box where it will be, with nothing asked of Google. live: the AdSense unit.
 */
export type WebAds = { mode: AdsMode; clientId: string; slotId: string };

/** How one phone captures and sends its camera. A seat tile is small, so this stays low. */
export type VideoQuality = { width: number; height: number; frameRate: number; maxKbps: number };

export type PublicConfig = {
  /** off: no banner. test: Google's sample banner. live: this app's own ad units. */
  ads: { mode: AdsMode; androidUnitId: string; iosUnitId: string; testDevices: string[]; web: WebAds };
  /** Each game's own settings, plus the camera quality at its tables. */
  games: Record<GameKind, { video: VideoQuality } & Record<string, unknown>>;
  update: { minVersion: string; force: boolean; iosUrl: string; androidUrl: string };
  announcement: string;
  names: { embedded: string[]; words: string[] };
};

/** The config for phones whose region has no entry of its own, and one entry per region code. */
export type PublicConfigSet = {
  default: PublicConfig;
  regions: Record<string, PublicConfig>;
};

const DEFAULT_VIDEO: VideoQuality = { width: 320, height: 240, frameRate: 15, maxKbps: 150 };

/** What the phone gets from GET /api/config when PUBLIC_CONFIG leaves a field out. */
export function defaultPublicConfig(): PublicConfig {
  return readOneConfig({});
}

const REGION = /^[A-Z]{2}$/;
// "poker" and "video" are the shape from before each game had its own section. Both are still read.
const CONFIG_KEYS = ["ads", "games", "poker", "video", "update", "announcement", "names"];

function object(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function bool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

/** A whole number inside the range, or the fallback for anything else. */
function int(value: unknown, min: number, max: number, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function videoQuality(value: unknown, fallback: VideoQuality): VideoQuality {
  const body = object(value);
  return {
    width: int(body?.width, 160, 1280, fallback.width),
    height: int(body?.height, 120, 720, fallback.height),
    frameRate: int(body?.frameRate, 5, 30, fallback.frameRate),
    maxKbps: int(body?.maxKbps, 50, 2000, fallback.maxKbps),
  };
}

function httpsUrl(value: unknown) {
  const raw = text(value, 300);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}

function version(value: unknown) {
  const raw = text(value, 20);
  return /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(raw) ? raw : "";
}

function unitId(value: unknown) {
  const raw = text(value, 128);
  return /^ca-app-pub-\d+\/\d+$/.test(raw) ? raw : "";
}

function adsMode(ads: Record<string, unknown> | null): AdsMode {
  const mode = ads?.mode;
  if (mode === "off" || mode === "test" || mode === "live") return mode;
  // The older shape only had an on/off switch.
  if (ads?.enabled === false) return "off";
  return "test";
}

/** Off unless the config says otherwise, and never live without both of AdSense's IDs. */
function webAds(value: unknown): WebAds {
  const body = object(value);
  const client = text(body?.clientId, 40);
  const slot = text(body?.slotId, 20);
  const clientId = /^ca-pub-\d{16}$/.test(client) ? client : "";
  const slotId = /^\d{6,20}$/.test(slot) ? slot : "";
  const live = body?.mode === "live" && clientId && slotId;
  return { mode: live ? "live" : body?.mode === "test" ? "test" : "off", clientId, slotId };
}

function testDevices(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => text(item, 64))
    .filter((item) => /^[A-Za-z0-9-]{8,64}$/.test(item))
    .slice(0, 20);
}

function announcement(value: unknown) {
  return text(value, 280).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

function terms(value: unknown) {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const term = item.trim().slice(0, 40);
    if (term.length < 2) continue;
    out.push(term);
    if (out.length >= 200) break;
  }
  return out;
}

/** One complete config. A field it leaves out takes the built-in value, never another region's. */
export function readOneConfig(value: unknown): PublicConfig {
  const body = object(value) ?? {};
  const ads = object(body.ads);
  const update = object(body.update);
  const names = object(body.names);
  const sections = object(body.games);
  const legacyVideo = object(body.video);
  return {
    ads: {
      mode: adsMode(ads),
      androidUnitId: unitId(ads?.androidUnitId),
      iosUnitId: unitId(ads?.iosUnitId),
      testDevices: testDevices(ads?.testDevices),
      web: webAds(ads?.web),
    },
    games: Object.fromEntries(allGames().map(([kind, game]) => {
      // `games.<kind>`, or the older top-level `<kind>` section and `video.<kind>`.
      const raw = object(sections?.[kind]) ?? object(body[kind]);
      const video = sections && object(sections[kind]) ? raw?.video : legacyVideo?.[kind];
      return [kind, { ...(game.config?.(raw) ?? {}), video: videoQuality(video, DEFAULT_VIDEO) }];
    })) as PublicConfig["games"],
    update: {
      minVersion: version(update?.minVersion),
      force: bool(update?.force, false),
      iosUrl: httpsUrl(update?.iosUrl),
      androidUrl: httpsUrl(update?.androidUrl),
    },
    announcement: announcement(body.announcement),
    names: {
      embedded: terms(names?.embedded),
      words: terms(names?.words),
    },
  };
}

/**
 * PUBLIC_CONFIG is `{ "default": {...}, "FR": {...}, "IL": {...} }`, each a whole config.
 * A body with config fields at the top is the older single-config shape and becomes the default.
 */
export function readPublicConfig(raw: string | undefined): PublicConfigSet {
  const empty: PublicConfigSet = { default: defaultPublicConfig(), regions: {} };
  if (!raw?.trim()) return empty;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    console.error("PUBLIC_CONFIG is not valid JSON. The app keeps the built-in config.");
    return empty;
  }
  const body = object(parsed);
  if (!body) return empty;
  if (!("default" in body) && CONFIG_KEYS.some((key) => key in body)) {
    return { default: readOneConfig(body), regions: {} };
  }
  const regions: Record<string, PublicConfig> = {};
  for (const [key, value] of Object.entries(body)) {
    const region = key.toUpperCase();
    if (!REGION.test(region)) continue;
    regions[region] = readOneConfig(value);
  }
  return { default: readOneConfig(body.default), regions };
}

/** A two-letter region from the phone's settings, or "" for anything else. */
export function regionOf(value: unknown) {
  const region = typeof value === "string" ? value.trim().toUpperCase() : "";
  return REGION.test(region) ? region : "";
}

let cached: PublicConfigSet | undefined;

export function publicConfigSet() {
  cached ??= readPublicConfig(process.env.PUBLIC_CONFIG);
  return cached;
}

export function publicConfigFor(region: string) {
  const set = publicConfigSet();
  const matched = region && set.regions[region] ? region : "";
  const config = matched ? set.regions[matched]! : set.default;
  return {
    ...config,
    // Builds before the ads mode read these two fields. They keep showing Google's sample banner.
    ads: { ...config.ads, enabled: config.ads.mode !== "off", bannerUnitId: "" },
    region: matched || "default",
  };
}

/** Name filtering runs on the server for every table, so it uses the terms of every region together. */
export function allNameTerms() {
  const set = publicConfigSet();
  const configs = [set.default, ...Object.values(set.regions)];
  return {
    embedded: [...new Set(configs.flatMap((config) => config.names.embedded))],
    words: [...new Set(configs.flatMap((config) => config.names.words))],
  };
}
