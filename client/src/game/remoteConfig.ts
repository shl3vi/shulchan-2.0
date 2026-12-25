import Constants from "expo-constants";
import { getLocales } from "expo-localization";
import { Platform } from "react-native";
import { API_URL } from "@/game/api";
import { setNameExtras } from "@/game/name";
import { compareVersions } from "@/game/version";
import type { GameKind } from "@/games/registry";

export type AdsMode = "off" | "test" | "live";

/** The browser's banner, from AdSense. test: an empty box where it will be, with nothing asked of Google. */
export type WebAds = { mode: AdsMode; clientId: string; slotId: string };

/** How this phone captures and sends its camera at a table. */
export type VideoQuality = { width: number; height: number; frameRate: number; maxKbps: number };

export type RemoteConfig = {
  /** off: no banner. test: Google's sample banner. live: this app's own ad units. */
  ads: { mode: AdsMode; androidUnitId: string; iosUnitId: string; testDevices: string[]; web: WebAds };
  /** Each game's own settings, as the server sent them, plus the camera quality at its tables. The game reads its own keys. */
  games: Partial<Record<GameKind, { video: VideoQuality } & Record<string, unknown>>>;
  update: { minVersion: string; force: boolean; iosUrl: string; androidUrl: string };
  announcement: string;
  names: { embedded: string[]; words: string[] };
  /** What an admin turns on and off on the admin site. */
  flags: { iphoneWebHost: boolean };
};

function modeOf(value: unknown): AdsMode | null {
  return value === "off" || value === "test" || value === "live" ? value : null;
}

const fallback: RemoteConfig = {
  // Nothing is shown until the server answers, so a build cannot serve ads its config did not ask for.
  ads: { mode: modeOf(process.env.EXPO_PUBLIC_ADS_MODE) ?? "off", androidUnitId: "", iosUnitId: "", testDevices: [], web: { mode: "off", clientId: "", slotId: "" } },
  games: {},
  update: { minVersion: "", force: false, iosUrl: "", androidUrl: "" },
  announcement: "",
  names: { embedded: [], words: [] },
  flags: { iphoneWebHost: false },
};

let current = fallback;
/** True once the server answered or could not be reached, so a screen that waits for a flag never waits for good. */
let asked = false;

const DEFAULT_VIDEO: VideoQuality = { width: 320, height: 240, frameRate: 15, maxKbps: 150 };

/** The camera quality for a game's tables. */
export function videoFor(kind: GameKind) {
  return current.games[kind]?.video ?? DEFAULT_VIDEO;
}
const listeners = new Set<() => void>();

export function remoteConfig() {
  return current;
}

export function remoteConfigAsked() {
  return asked;
}

export function subscribeRemoteConfig(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function bool(value: unknown, fallbackValue: boolean) {
  return typeof value === "boolean" ? value : fallbackValue;
}

function object(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function int(value: unknown, min: number, max: number, fallbackValue: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallbackValue;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function videoQuality(value: unknown, fallbackValue: VideoQuality): VideoQuality {
  const body = object(value);
  return {
    width: int(body?.width, 160, 1280, fallbackValue.width),
    height: int(body?.height, 120, 720, fallbackValue.height),
    frameRate: int(body?.frameRate, 5, 30, fallbackValue.frameRate),
    maxKbps: int(body?.maxKbps, 50, 2000, fallbackValue.maxKbps),
  };
}

function httpsUrl(value: unknown) {
  const raw = text(value, 300);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function unitId(value: unknown) {
  const raw = text(value, 128);
  return /^ca-app-pub-\d+\/\d+$/.test(raw) ? raw : "";
}

function webAds(value: unknown): WebAds {
  const body = object(value);
  const client = text(body?.clientId, 40);
  const slot = text(body?.slotId, 20);
  const clientId = /^ca-pub-\d{16}$/.test(client) ? client : "";
  const slotId = /^\d{6,20}$/.test(slot) ? slot : "";
  const mode = modeOf(body?.mode) ?? "off";
  return { mode: mode === "live" && !(clientId && slotId) ? "off" : mode, clientId, slotId };
}

function testDevices(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.map((item) => text(item, 64)).filter((item) => /^[A-Za-z0-9-]{8,64}$/.test(item)).slice(0, 20);
}

/** The region in the phone's settings, such as FR. It is not where the phone is. */
export function phoneRegion() {
  try {
    const region = getLocales()[0]?.regionCode?.toUpperCase() ?? "";
    return /^[A-Z]{2}$/.test(region) ? region : "";
  } catch {
    return "";
  }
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

function apply(body: unknown): RemoteConfig {
  const record = object(body);
  if (!record) return current;
  const ads = object(record.ads);
  const update = object(record.update);
  const names = object(record.names);
  const games = object(record.games) ?? {};
  const minVersion = text(update?.minVersion, 20);
  return {
    ads: {
      mode: modeOf(ads?.mode) ?? (ads?.enabled === false ? "off" : current.ads.mode),
      androidUnitId: unitId(ads?.androidUnitId),
      iosUnitId: unitId(ads?.iosUnitId),
      testDevices: testDevices(ads?.testDevices),
      web: webAds(ads?.web),
    },
    games: Object.fromEntries(Object.entries(games).flatMap(([kind, raw]) => {
      const section = object(raw);
      return section ? [[kind, { ...section, video: videoQuality(section.video, DEFAULT_VIDEO) }]] : [];
    })),
    update: {
      minVersion: /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(minVersion) ? minVersion : "",
      force: bool(update?.force, false),
      iosUrl: httpsUrl(update?.iosUrl),
      androidUrl: httpsUrl(update?.androidUrl),
    },
    announcement: text(record.announcement, 280).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ""),
    names: { embedded: terms(names?.embedded), words: terms(names?.words) },
    flags: { iphoneWebHost: bool(object(record.flags)?.iphoneWebHost, false) },
  };
}

export async function loadRemoteConfig() {
  try {
    const region = phoneRegion();
    const response = await fetch(`${API_URL}/api/config${region ? `?region=${region}` : ""}`);
    if (!response.ok) return;
    const next = apply(await response.json());
    current = next;
    setNameExtras(next.names.embedded, next.names.words);
  } catch {
    // The values already here stay in place when the config cannot be reached.
  } finally {
    asked = true;
    listeners.forEach((listener) => listener());
  }
}

export function appVersion() {
  const version = Constants.expoConfig?.version ?? "";
  return /^\d+\.\d+\.\d+/.test(version) ? version : "";
}

/** `ask` can be dismissed. `force` blocks opening or joining a table. */
export function updateMode(): "ok" | "ask" | "force" {
  // The browser always loads the build the server has now, so there is nothing to update.
  if (Platform.OS === "web") return "ok";
  const { minVersion, force } = current.update;
  const version = appVersion();
  if (!minVersion || !version) return "ok";
  if (compareVersions(version, minVersion) >= 0) return "ok";
  return force ? "force" : "ask";
}

export function storeUrl() {
  if (Platform.OS === "ios") return current.update.iosUrl;
  if (Platform.OS === "android") return current.update.androidUrl;
  return webStoreUrl();
}

/** In a browser, the store for the phone it runs on. A computer gets Google Play, or the App Store when that is the only one set. */
export function webStoreUrl() {
  const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
  const touchMac = /Macintosh/i.test(agent) && typeof navigator !== "undefined" && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(agent) || touchMac) return current.update.iosUrl;
  if (/Android/i.test(agent)) return current.update.androidUrl || ANDROID_STORE_URL;
  return current.update.androidUrl || current.update.iosUrl || ANDROID_STORE_URL;
}

/** The Play listing is known from the package name, so it works before the config sets it. */
const ANDROID_STORE_URL = "https://play.google.com/store/apps/details?id=com.loochka";
