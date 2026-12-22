import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { ServerError } from "@/game/errors";
import { loadPersonKey } from "@/game/personKey";
import type { GameKind } from "@/games/registry";

/** The web build is served by the table service itself, so in a browser the API is the page's own origin. */
function defaultApiUrl() {
  if (Platform.OS === "web" && typeof location !== "undefined") return location.origin;
  return "https://loochka.com";
}

export const API_URL = process.env.EXPO_PUBLIC_API_URL || defaultApiUrl();

/** True in the browser build, both in a browser tab and installed. `useCanHost` in src/pwa/install.ts tells the two apart. */
export const isWeb = Platform.OS === "web";

async function post<T>(path: string, body: unknown, headers?: Record<string, string>): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const payload = (await response.json()) as T & { error?: string; code?: string };
  if (!response.ok) {
    throw new ServerError(payload.code ?? "failed", payload.error ?? "Request failed", payload as Record<string, unknown>);
  }
  return payload;
}

const pendingCodes = new Map<string, Promise<{ token: string; email: string; name?: string }>>();
let signInVerifier: string | null = null;

/**
 * On the web, signing in leaves the page for Google and comes back to a fresh one, so the verifier waits in the
 * browser's storage meanwhile. It is taken out on the first use, and is worthless once the server forgets the sign-in.
 */
const VERIFIER_KEY = "loochka.signIn";
const VERIFIER_MS = 15 * 60 * 1000;

function keepVerifier(verifier: string) {
  signInVerifier = verifier;
  if (isWeb) localStorage.setItem(VERIFIER_KEY, JSON.stringify({ verifier, at: Date.now() }));
}

function takeVerifier() {
  if (!isWeb) return signInVerifier;
  try {
    const kept = JSON.parse(localStorage.getItem(VERIFIER_KEY) ?? "null") as { verifier: string; at: number } | null;
    localStorage.removeItem(VERIFIER_KEY);
    return kept && Date.now() - kept.at < VERIFIER_MS ? kept.verifier : null;
  } catch {
    return null;
  }
}

/** Another app can catch the redirect, so the code only redeems together with this verifier, which never leaves the phone until then. */
export async function signInUrl(back: string) {
  const bytes = Crypto.getRandomBytes(32);
  const verifier = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const digest = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: Crypto.CryptoEncoding.BASE64,
  });
  const challenge = digest.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  keepVerifier(verifier);
  return `${API_URL}/auth/google?${new URLSearchParams({ return: back, challenge })}`;
}

/**
 * A one-time value for Apple sign-in. Apple gets its hash and writes that into the identity token; the
 * server gets the value itself and checks the two match. A token caught on the way is useless without it.
 */
export async function appleNonce() {
  const value = Array.from(Crypto.getRandomBytes(32), (byte) => byte.toString(16).padStart(2, "0")).join("");
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
  return { value, hashed };
}

export function signInWithApple(identityToken: string, nonce: string, name?: string, authorizationCode?: string) {
  return post<{ token: string; email: string; name?: string }>("/auth/apple", {
    identityToken,
    nonce,
    ...(authorizationCode ? { authorizationCode } : {}),
    ...(name ? { name } : {}),
  });
}

/** Username and password sign-in. Sent only over HTTPS; the server keeps nothing but an Argon2id hash of the password. */
export function signInWithPassword(username: string, password: string) {
  return post<{ token: string; email: string; name?: string }>("/auth/password", { username: username.trim(), password });
}

/** The redirect carries a one-time code. Two screens can redeem the same code; only one request is sent. */
export function redeemHostCode(code: string) {
  const existing = pendingCodes.get(code);
  if (existing) return existing;
  const verifier = takeVerifier();
  if (!verifier) return Promise.reject(new ServerError("sign-in-expired", "Sign-in expired. Try again."));
  const pending = post<{ token: string; email: string; name?: string }>("/auth/session", { code, verifier }).finally(() => {
    pendingCodes.delete(code);
  });
  pendingCodes.set(code, pending);
  return pending;
}

/** False when the saved host token is gone. Null when the server cannot be asked, so the phone keeps the sign-in. */
export async function hostSession(token: string): Promise<{ name?: string } | false | null> {
  try {
    const response = await fetch(`${API_URL}/auth/host`, {
      headers: { authorization: `Bearer ${token}` },
    });
    if (response.status === 401) return false;
    if (response.ok) {
      const body = (await response.json().catch(() => null)) as { name?: string } | null;
      const name = body?.name?.trim();
      return name ? { name } : {};
    }
    if (response.status !== 404) return null;
    const probe = await fetch(`${API_URL}/api/games`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: "{}",
    });
    if (probe.status === 401) return false;
    if (probe.status === 400) return {};
    return null;
  } catch {
    return null;
  }
}

/** Ends this device's sign-in on the server. The phone forgets it either way, so a failure here is ignored. */
export async function endHostSession(token: string) {
  try {
    await fetch(`${API_URL}/auth/logout`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  } catch {
    // Offline: the sign-in still runs out on its own after 30 days without use.
  }
}

export async function deleteHostAccount(token: string) {
  const response = await fetch(`${API_URL}/auth/account`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${token}` },
  });
  if (response.status === 401) return;
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string; code?: string } | null;
    throw new ServerError(payload?.code ?? "failed", payload?.error ?? "Request failed");
  }
}

/**
 * Opens a table. `settings` comes from the game's own opening form; the server checks it for that game.
 * A host has one table open at a time: `replace` names the open one the host agreed to close for this one.
 */
export function createTable(hostToken: string, kind: GameKind, settings: object, replace?: string) {
  const path = replace ? `/api/games?replace=${encodeURIComponent(replace)}` : "/api/games";
  return post<{ gameId: string; adminSecret: string; password: string }>(path, {
    ...settings,
    kind,
  }, {
    authorization: `Bearer ${hostToken}`,
  });
}

export async function joinTable(gameId: string, name: string, password: string, adminSecret?: string) {
  const personKey = await loadPersonKey();
  const platform = Platform.OS === "ios" || Platform.OS === "android" || Platform.OS === "web" ? Platform.OS : undefined;
  return post<{ id: string; secret: string }>(`/api/games/${gameId}/join`, { name, password, adminSecret, personKey, ...(platform ? { platform } : {}) });
}

export type ReportReason = "name" | "camera" | "microphone";

/** The longest note the server takes (table/src/reportNote.ts). */
export const MAX_REPORT_NOTE = 300;

export function reportPlayer(
  gameId: string,
  playerId: string,
  secret: string,
  targetId: string,
  reason: ReportReason,
  note: string,
) {
  const text = note.trim();
  return post<{ ok: true }>(`/api/games/${gameId}/report`, { playerId, secret, targetId, reason, ...(text ? { note: text } : {}) });
}

export type SupportCategory = "bug" | "suggestion" | "complaint";

/** The longest of each the server takes (table/src/support.ts). */
export const SUPPORT_LIMITS = { name: 80, email: 254, message: 2000 } as const;

export function sendSupportMessage(input: { name: string; email: string; category: SupportCategory; message: string }) {
  return post<{ ok: true }>("/api/support", {
    name: input.name.trim(),
    email: input.email.trim(),
    category: input.category,
    message: input.message.trim(),
  });
}

export function blockPlayer(gameId: string, playerId: string, secret: string, targetId: string, blocked: boolean) {
  return post<{ ok: true }>(`/api/games/${gameId}/${blocked ? "block" : "unblock"}`, { playerId, secret, targetId });
}

/** True when this seat is still at the table. A failed request leaves the seat alone. */
export async function tableExists(gameId: string, playerId: string, secret: string): Promise<boolean> {
  try {
    const response = await fetch(`${API_URL}/api/games/${encodeURIComponent(gameId)}`, {
      headers: { "x-player-id": playerId, "x-player-secret": secret },
    });
    if (response.status === 404 || response.status === 401) return false;
    return true;
  } catch {
    return true;
  }
}

export function liveKitToken(gameId: string, playerId: string, secret: string) {
  return post<{ token: string; url: string }>(`/api/games/${gameId}/livekit`, { playerId, secret });
}
