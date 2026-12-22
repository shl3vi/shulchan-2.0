import { REFUSAL } from "./errors.js";
import { createHash, createPrivateKey, createPublicKey, randomBytes, sign, timingSafeEqual, verify } from "node:crypto";
import { Router, type Request, type Response } from "express";
import { appleBody, readSchema, sessionBody } from "./schema.js";
import { deleteAppleAccountRecord, deleteHostSession, readAppleAccount, readHostSession, saveAppleAccount, saveHostSession, type Host } from "./signIns.js";
import { assertReviewAccount, deletePasswordAccount } from "./passwordSignIn.js";
import { allowSignIn } from "./signInLimit.js";
import { closeTable } from "./closeTable.js";
import { deleteHostAccount, openHostTables, redis } from "./store.js";

export const APP_SCHEME = "shulchan";
const CODE_SECONDS = 60;
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

type Pending = { back: string; challenge: string };

/** Any app can claim the link scheme and catch the code, so only the app holding the verifier can redeem it. */
function verifies(verifier: string, challenge: string) {
  const given = Buffer.from(createHash("sha256").update(verifier).digest("base64url"));
  const expected = Buffer.from(challenge);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** The only place the code may be sent is the app's own link, so no other address can catch it. */
/** Where the installed web app waits for the sign-in code, on this site and no other. */
const WEB_RETURN = "/play/auth";

/** This site's own address, known from where Google sends people back to. Empty when Google sign-in is not set up. */
function siteOrigin() {
  try {
    return new URL(redirectUri()).origin;
  } catch {
    return "";
  }
}

export function returnUrl(value: string, site = siteOrigin()) {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash) return "";
    const path = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
    if (url.protocol === `${APP_SCHEME}:` && url.hostname === "auth" && path === "") return `${APP_SCHEME}://auth`;
    if (site && url.origin === site && path === WEB_RETURN) return `${site}${WEB_RETURN}`;
    return "";
  } catch {
    return "";
  }
}

function readPending(raw: string | null): Pending | null {
  if (!raw) return null;
  try {
    const pending = JSON.parse(raw) as Partial<Pending>;
    const back = returnUrl(pending.back ?? "");
    if (!back || !CHALLENGE.test(pending.challenge ?? "")) return null;
    return { back, challenge: pending.challenge! };
  } catch {
    return null;
  }
}

function clientId() {
  return process.env.GOOGLE_OAUTH_CLIENT_ID ?? "";
}

function clientSecret() {
  return process.env.GOOGLE_OAUTH_SECRET ?? "";
}

function redirectUri() {
  return process.env.GOOGLE_OAUTH_REDIRECT_URI ?? "";
}

/** Reads the Sign in with Apple key (.p8). Railway keeps it on one line, with \n for each line break. */
function readAppleKey(env: NodeJS.ProcessEnv = process.env) {
  const teamId = env.APPLE_TEAM_ID?.trim();
  const keyId = env.APPLE_KEY_ID?.trim();
  const pem = env.APPLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
  if (!teamId || !keyId || !pem) return null;
  return { teamId, keyId, key: createPrivateKey(pem) };
}

const APPLE_KEY_NAMES = ["APPLE_TEAM_ID", "APPLE_KEY_ID", "APPLE_PRIVATE_KEY"];

/**
 * Without the Apple key, sign-in saves no refresh token and account deletion revokes nothing at Apple. The one-time
 * code Apple sends at sign-in can't be redeemed later, so production keeps Apple sign-in off until the key is set.
 * Local dev keeps it on, so it can be tried without the key.
 */
export function appleSignInOff(env: NodeJS.ProcessEnv = process.env) {
  return env.NODE_ENV === "production" && !APPLE_KEY_NAMES.every((name) => env[name]?.trim());
}

/** No key at all turns Apple sign-in off. A key that is only partly set, or can't be read, is a mistake and stops the start. */
function assertAppleKey(env: NodeJS.ProcessEnv) {
  const missing = APPLE_KEY_NAMES.filter((name) => !env[name]?.trim());
  if (missing.length === APPLE_KEY_NAMES.length) {
    console.warn("Apple sign-in is off: set APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY to turn it on");
    return;
  }
  if (missing.length) throw new Error(`${missing.join(", ")} must be set too, or Apple sign-in can't work (Sign in with Apple key)`);
  let key: ReturnType<typeof createPrivateKey>;
  try {
    key = readAppleKey(env)!.key;
  } catch {
    throw new Error("APPLE_PRIVATE_KEY is not a readable private key. Paste the whole .p8 file, with \\n for each line break");
  }
  if (key.asymmetricKeyType !== "ec" || key.asymmetricKeyDetails?.namedCurve !== "prime256v1") {
    throw new Error("APPLE_PRIVATE_KEY is not a Sign in with Apple key (expected an ES256 .p8 key)");
  }
}

/** Checked at startup, so a bad production config stops the deploy instead of failing quietly. */
export function assertSafeAuthConfig(env: NodeJS.ProcessEnv = process.env) {
  assertReviewAccount(env);
  if (env.NODE_ENV !== "production") return;
  // AUTH_UPSTREAM turns any token the upstream accepts into a signed-in host.
  if (env.AUTH_UPSTREAM) throw new Error("AUTH_UPSTREAM must not be set when NODE_ENV=production");
  assertAppleKey(env);
}

/** The Google sign-in steps run in the phone's browser, so their errors are short pages in the browser's language. */
const SIGN_IN_PAGE = {
  en: {
    notConfigured: "Google sign-in is not available right now.",
    badReturn: "This sign-in link is not valid. Start again from the app.",
    updateApp: "Update the app to sign in.",
    tooMany: "Too many sign-in attempts. Try again in a few minutes.",
    expired: "Sign-in expired. Try again.",
    refused: "Google did not confirm this sign-in.",
  },
  he: {
    notConfigured: "ההתחברות עם Google לא זמינה כרגע.",
    badReturn: "קישור ההתחברות לא תקין. התחילו שוב מהאפליקציה.",
    updateApp: "עדכנו את האפליקציה כדי להתחבר.",
    tooMany: "יותר מדי ניסיונות התחברות. נסו שוב בעוד כמה דקות.",
    expired: "פג תוקף ההתחברות. נסו שוב.",
    refused: "Google לא אישרה את ההתחברות.",
  },
  es: {
    notConfigured: "El inicio de sesión con Google no está disponible ahora.",
    badReturn: "Este enlace de inicio de sesión no es válido. Empieza de nuevo desde la app.",
    updateApp: "Actualiza la app para iniciar sesión.",
    tooMany: "Demasiados intentos de inicio de sesión. Vuelve a intentarlo en unos minutos.",
    expired: "El inicio de sesión caducó. Vuelve a intentarlo.",
    refused: "Google no confirmó este inicio de sesión.",
  },
  ru: {
    notConfigured: "Вход через Google сейчас недоступен.",
    badReturn: "Эта ссылка для входа недействительна. Начните заново в приложении.",
    updateApp: "Обновите приложение, чтобы войти.",
    tooMany: "Слишком много попыток входа. Попробуйте снова через несколько минут.",
    expired: "Время входа истекло. Попробуйте снова.",
    refused: "Google не подтвердил этот вход.",
  },
  ar: {
    notConfigured: "تسجيل الدخول عبر Google غير متاح الآن.",
    badReturn: "رابط تسجيل الدخول هذا غير صالح. ابدأ من جديد من التطبيق.",
    updateApp: "حدّث التطبيق لتسجيل الدخول.",
    tooMany: "محاولات تسجيل دخول كثيرة جدًا. حاول مرة أخرى بعد بضع دقائق.",
    expired: "انتهت صلاحية تسجيل الدخول. حاول مرة أخرى.",
    refused: "لم تؤكد Google تسجيل الدخول هذا.",
  },
} as const;

type SignInProblem = keyof (typeof SIGN_IN_PAGE)["en"];

function signInLocale(req: Request) {
  for (const part of (req.get("accept-language") ?? "").split(",")) {
    const code = part.split(";")[0]?.trim().toLowerCase().split("-")[0];
    if (code && Object.hasOwn(SIGN_IN_PAGE, code)) return code as keyof typeof SIGN_IN_PAGE;
  }
  return "en" as const;
}

function signInProblem(req: Request, res: Response, status: number, problem: SignInProblem) {
  const locale = signInLocale(req);
  const dir = locale === "he" || locale === "ar" ? "rtl" : "ltr";
  res.status(status).type("html").send(`<!doctype html>
<html lang="${locale}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>LOOCHKA</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090b16;color:#f7f7fc;font:17px/1.5 system-ui,sans-serif;padding:24px;box-sizing:border-box;text-align:center}</style>
</head><body><p>${SIGN_IN_PAGE[locale][problem]}</p></body></html>`);
}

export const authRouter = Router();

authRouter.get("/auth/google", async (req, res) => {
  if (!clientId() || !clientSecret() || !redirectUri()) {
    signInProblem(req, res, 503, "notConfigured");
    return;
  }
  const back = returnUrl(String(req.query.return ?? `${APP_SCHEME}://auth`));
  if (!back) {
    signInProblem(req, res, 400, "badReturn");
    return;
  }
  const challenge = String(req.query.challenge ?? "");
  if (!CHALLENGE.test(challenge)) {
    signInProblem(req, res, 400, "updateApp");
    return;
  }
  if (!(await allowSignIn(req.ip ?? "unknown"))) {
    signInProblem(req, res, 429, "tooMany");
    return;
  }
  const state = randomBytes(16).toString("hex");
  const pending: Pending = { back, challenge };
  await redis.set(`oauth:${state}`, JSON.stringify(pending), { EX: 600 });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId());
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");
  res.redirect(url.toString());
});

authRouter.get("/auth/callback", async (req, res) => {
  const googleCode = String(req.query.code ?? "");
  const state = String(req.query.state ?? "");
  const pending = readPending(await redis.getDel(`oauth:${state}`));
  // The web app has no window to close: whoever said no at Google goes back to the page they came from.
  if (!googleCode && pending && !pending.back.startsWith(`${APP_SCHEME}:`)) {
    res.redirect(pending.back);
    return;
  }
  if (!googleCode || !pending) {
    signInProblem(req, res, 400, "expired");
    return;
  }
  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: googleCode,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: redirectUri(),
      grant_type: "authorization_code",
    }),
  });
  const token = (await tokenResponse.json()) as { id_token?: string };
  if (!tokenResponse.ok || !token.id_token) {
    signInProblem(req, res, 401, "refused");
    return;
  }
  const infoResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(token.id_token)}`);
  const info = (await infoResponse.json()) as { aud?: string; sub?: string; email?: string; email_verified?: string; name?: string };
  if (!infoResponse.ok || info.aud !== clientId() || info.email_verified !== "true" || !info.sub || !info.email) {
    signInProblem(req, res, 401, "refused");
    return;
  }
  const name = info.name?.trim() || undefined;
  const code = randomBytes(32).toString("hex");
  await redis.set(
    `oauth-code:${code}`,
    JSON.stringify({ sub: info.sub, email: info.email, ...(name ? { name } : {}), challenge: pending.challenge }),
    { EX: CODE_SECONDS },
  );
  const done = new URL(pending.back);
  done.searchParams.set("code", code);
  res.redirect(done.toString());
});

type AppleJwk = { kid: string; kty: string; n: string; e: string; alg?: string; use?: string };

let appleKeys: { at: number; keys: AppleJwk[] } | null = null;

async function applePublicKeys() {
  if (appleKeys && Date.now() - appleKeys.at < 60 * 60 * 1000) return appleKeys.keys;
  const response = await fetch("https://appleid.apple.com/auth/keys");
  const body = (await response.json()) as { keys?: AppleJwk[] };
  if (!response.ok || !body.keys?.length) throw new Error("apple keys");
  appleKeys = { at: Date.now(), keys: body.keys };
  return body.keys;
}

function appleAudiences() {
  const extra = process.env.APPLE_CLIENT_ID ?? "";
  return [extra, "com.loochka"].filter(Boolean);
}

/** Apple only sends the email on the first sign-in, so later visits reuse the address saved for this Apple user. */
async function appleProfile(sub: string, email: string | undefined, name: string | undefined, refreshToken?: string) {
  const previous = await readAppleAccount(sub);
  const nextEmail = email || previous?.email;
  const nextName = name || previous?.name;
  const nextRefresh = refreshToken || previous?.refreshToken;
  if (!nextEmail) return null;
  await saveAppleAccount(sub, { email: nextEmail, ...(nextName ? { name: nextName } : {}), ...(nextRefresh ? { refreshToken: nextRefresh } : {}) });
  return { email: nextEmail, ...(nextName ? { name: nextName } : {}) };
}

/** The client secret Apple asks for is a short ES256 JWT signed with the Sign in with Apple key (.p8). */
function appleClientSecret() {
  const apple = readAppleKey();
  if (!apple) return null;
  const { teamId, keyId, key } = apple;
  const clientId = appleAudiences()[0];
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const input = `${encode({ alg: "ES256", kid: keyId })}.${encode({ iss: teamId, iat: now, exp: now + 300, aud: "https://appleid.apple.com", sub: clientId })}`;
  const signature = sign("sha256", Buffer.from(input), { key, dsaEncoding: "ieee-p1363" });
  return { clientId, secret: `${input}.${signature.toString("base64url")}` };
}

async function appleForm(path: string, fields: Record<string, string>) {
  const credentials = appleClientSecret();
  if (!credentials) return null;
  const response = await fetch(`https://appleid.apple.com/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: credentials.clientId, client_secret: credentials.secret, ...fields }),
  });
  return response;
}

/**
 * Trades the one-time authorization code for a refresh token, so the sign-in can be revoked later. The code can't be
 * redeemed again, so a failure here means this user can never be revoked: it is logged, but sign-in still goes ahead.
 */
async function appleRefreshToken(code: string) {
  try {
    const response = await appleForm("token", { code, grant_type: "authorization_code" });
    if (!response) {
      console.error("apple token skipped: the Sign in with Apple key is not set");
      return undefined;
    }
    if (!response.ok) {
      console.error("apple token failed", response.status, await response.text().catch(() => ""));
      return undefined;
    }
    const body = (await response.json()) as { refresh_token?: string };
    if (!body.refresh_token) console.error("apple token failed: no refresh token in the answer");
    return body.refresh_token;
  } catch (error) {
    console.error("apple token failed", error);
    return undefined;
  }
}

/** Removes everything kept for this Apple user and revokes the sign-in at Apple. */
export async function deleteAppleAccount(sub: string | undefined) {
  if (!sub?.startsWith("apple:")) return;
  const appleSub = sub.slice("apple:".length);
  const record = await readAppleAccount(appleSub);
  if (record?.refreshToken) {
    try {
      const response = await appleForm("revoke", { token: record.refreshToken, token_type_hint: "refresh_token" });
      if (!response) console.error("apple revoke skipped: the Sign in with Apple key is not set");
      else if (!response.ok) console.error("apple revoke failed", response.status);
    } catch (error) {
      console.error("apple revoke failed", error);
    }
  }
  await deleteAppleAccountRecord(appleSub);
}

authRouter.post("/auth/apple", async (req, res) => {
  if (appleSignInOff()) {
    res.status(503).json({ error: "Apple sign-in is not available yet. Sign in with Google.", code: REFUSAL.appleOff });
    return;
  }
  const body = readSchema(appleBody, req.body);
  if (!body) {
    res.status(400).json({ error: "Sign-in expired. Try again.", code: REFUSAL.signInExpired });
    return;
  }
  if (!(await allowSignIn(req.ip ?? "unknown"))) {
    res.status(429).json({ error: "Too many sign-in attempts. Try again in a few minutes.", code: REFUSAL.signInAttempts });
    return;
  }
  const parts = body.identityToken.split(".");
  if (parts.length !== 3) {
    res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
    return;
  }
  let header: { kid?: string; alg?: string };
  let claims: { iss?: string; aud?: string | string[]; exp?: number; sub?: string; email?: string; email_verified?: boolean | string; nonce?: string };
  try {
    header = JSON.parse(Buffer.from(parts[0], "base64url").toString()) as typeof header;
    claims = JSON.parse(Buffer.from(parts[1], "base64url").toString()) as typeof claims;
  } catch {
    res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
    return;
  }
  const audiences = new Set(appleAudiences());
  const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud ?? ""];
  if (header.alg !== "RS256" || claims.iss !== "https://appleid.apple.com" || !claims.sub || !aud.some((value) => audiences.has(value)) || (claims.exp ?? 0) * 1000 < Date.now()) {
    res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
    return;
  }
  // Only the phone that asked Apple knows the value behind the hash, so a token caught on the way cannot be replayed.
  const nonceHash = Buffer.from(createHash("sha256").update(body.nonce).digest("hex"));
  const claimed = Buffer.from(claims.nonce ?? "");
  if (claimed.length !== nonceHash.length || !timingSafeEqual(claimed, nonceHash)) {
    res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
    return;
  }
  const verified = claims.email_verified === true || claims.email_verified === "true" || !claims.email;
  if (!verified) {
    res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
    return;
  }
  try {
    const jwk = (await applePublicKeys()).find((key) => key.kid === header.kid);
    if (!jwk) {
      res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
      return;
    }
    const key = createPublicKey({ key: jwk, format: "jwk" });
    const signatureOk = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), key, Buffer.from(parts[2], "base64url"));
    if (!signatureOk) {
      res.status(401).json({ error: "Apple did not confirm this sign-in", code: REFUSAL.appleRefused });
      return;
    }
  } catch {
    res.status(503).json({ error: "Apple sign-in is unavailable", code: REFUSAL.appleUnavailable });
    return;
  }
  const profile = await appleProfile(claims.sub, claims.email, body.name, body.authorizationCode ? await appleRefreshToken(body.authorizationCode) : undefined);
  if (!profile) {
    res.status(401).json({ error: "Apple did not share an email. Try again and allow email.", code: REFUSAL.appleNoEmail });
    return;
  }
  const hostToken = randomBytes(32).toString("hex");
  await saveHostSession(hostToken, { sub: `apple:${claims.sub}`, email: profile.email, ...(profile.name ? { name: profile.name } : {}) });
  res.json({ token: hostToken, email: profile.email, ...(profile.name ? { name: profile.name } : {}) });
});

authRouter.post("/auth/session", async (req, res) => {
  const body = readSchema(sessionBody, req.body);
  if (!body) {
    res.status(400).json({ error: "Sign-in expired. Try again.", code: REFUSAL.signInExpired });
    return;
  }
  const code = body.code;
  const raw = await redis.getDel(`oauth-code:${code}`);
  if (!raw) {
    res.status(401).json({ error: "Sign-in expired. Try again.", code: REFUSAL.signInExpired });
    return;
  }
  const session = JSON.parse(raw) as { sub?: string; email?: string; name?: string; challenge?: string };
  if (!session.sub || !session.email || !session.challenge || !verifies(body.verifier, session.challenge)) {
    res.status(401).json({ error: "Sign-in expired. Try again.", code: REFUSAL.signInExpired });
    return;
  }
  const name = session.name?.trim() || undefined;
  const hostToken = randomBytes(32).toString("hex");
  await saveHostSession(hostToken, { sub: session.sub, email: session.email, ...(name ? { name } : {}) });
  res.json({ token: hostToken, email: session.email, ...(name ? { name } : {}) });
});

authRouter.delete("/auth/account", async (req, res) => {
  const header = req.get("authorization");
  const host = await readHost(header);
  if (!host) {
    res.status(401).json({ error: "Sign in to open a table", code: REFUSAL.signInNeeded });
    return;
  }
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  // Closed one by one first, so whoever is there is told and the video ends. "signed-in" is every local dev host.
  if (host.email !== "signed-in") {
    for (const row of await openHostTables(host.email)) await closeTable(row.id, row.record.mediaEpoch, "deleted");
  }
  await deleteAppleAccount(host.sub);
  await deleteHostAccount(host.email, token);
  await deletePasswordAccount(host.sub);
  res.json({ ok: true });
});

/** Log out: this device's sign-in stops working on the server too, not only on the phone. Always answers ok. */
authRouter.post("/auth/logout", async (req, res) => {
  const header = req.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
  if (token) await deleteHostSession(token);
  res.json({ ok: true });
});

authRouter.get("/auth/host", async (req, res) => {
  const host = await readHost(req.get("authorization"));
  if (!host) {
    res.status(401).json({ error: "Sign in to open a table", code: REFUSAL.signInNeeded });
    return;
  }
  res.json({ email: host.email, ...(host.name ? { name: host.name } : {}) });
});

export async function readHost(authorization: string | undefined): Promise<Host | null> {
  const token = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return null;
  const saved = await readHostSession(token);
  if (saved) return saved;
  // Local dev cannot reach Railway's private Redis. A token that production accepts is remembered here.
  const upstream = process.env.AUTH_UPSTREAM;
  if (!upstream) return null;
  const response = await fetch(`${upstream}/api/games`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: "{}",
  });
  if (response.status !== 400) return null;
  const host: Host = { sub: "upstream", email: "signed-in" };
  await saveHostSession(token, host);
  return host;
}
