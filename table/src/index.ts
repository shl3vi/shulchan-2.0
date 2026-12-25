import express, { type Request, type Response } from "express";
import helmet from "helmet";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import { APP_SCHEME, assertSafeAuthConfig, authRouter } from "./auth.js";
import { ensureReviewAccount, passwordSignInRouter } from "./passwordSignIn.js";
import { debugConfigs, debugRouter, ensureDebugTable } from "./debug.js";
import { pool } from "./db.js";
import { engineToken } from "./engines.js";
import { allGames } from "./games/index.js";
import { allowedOrigins, cors, rateLimit } from "./http.js";
import { healthLimit, sharedCheck } from "./health.js";
import { router } from "./routes.js";
import { ensureFlags, readFlags } from "./flags.js";
import { moderationRouter } from "./moderation.js";
import { attachCluster } from "./cluster.js";
import { startIdleWatch, stopIdleWatch } from "./idleWatch.js";
import { closeTablesThrough } from "./closeTable.js";
import { attachSockets } from "./sockets.js";
import { supportRouter } from "./support.js";
import { installCrashHandlers } from "./events/crash.js";
import { installAnalytics, startAnalytics, stopAnalytics } from "./events/install.js";
import { setNameExtras } from "./name.js";
import { allNameTerms, publicConfigFor, regionOf } from "./publicConfig.js";
import { catchUpServer, downGames, enginesDown, startAliveNotes } from "./outage.js";
import { connectRedis, flushTables, redis, startExpiry, stopStore, subscriber, whenExpiring } from "./store.js";
import { rulesRouter } from "./rules/routes.js";

try {
  engineToken();
  assertSafeAuthConfig();
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

const nameTerms = allNameTerms();
setNameExtras(nameTerms.embedded, nameTerms.words);

installAnalytics();
installCrashHandlers();
await connectRedis();
await ensureReviewAccount();
await ensureFlags();
// Before the first expiry pass: time the server or an engine was down is given back to tables first.
await startAliveNotes();
whenExpiring(async () => ((await catchUpServer()) ? downGames() : null));
if (await catchUpServer()) await enginesDown();
await startExpiry();

const app = express();
app.set("trust proxy", 1);
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));
const publicDir = join(dirname(fileURLToPath(import.meta.url)), "../public");
// Ahead of rateLimit: one page load fetches a dozen images, and they would spend the same budget as the app's API calls.
app.use("/assets", express.static(join(publicDir, "assets"), { maxAge: "1d", fallthrough: false }));
const icons = new Set([
  "apple-touch-icon.png",
  "favicon-96x96.png",
  "favicon.ico",
  "site.webmanifest",
  "web-app-manifest-192x192.png",
  "web-app-manifest-512x512.png",
]);
app.get([...icons].map((name) => `/${name}`), (req, res, next) => {
  res.sendFile(join(publicDir, req.path.slice(1)), { maxAge: "7d" }, (err) => {
    if (err) next(err);
  });
});
// Google's crawlers check this site for who may sell its ads: AdMob reads app-ads.txt for the app, AdSense reads
// ads.txt for the website. Both are the same Google account, so they say the same thing unless one is overridden.
const googleSeller = "google.com, pub-1060524753529308, DIRECT, f08c47fec0942fa0";
for (const [path, override] of [["/app-ads.txt", process.env.APP_ADS_TXT], ["/ads.txt", process.env.ADS_TXT]] as const) {
  const body = (override || googleSeller).replace(/\n?$/, "\n");
  app.get(path, (_req, res) => {
    res.type("text/plain; charset=utf-8").set("Cache-Control", "public, max-age=3600").send(body);
  });
}
/**
 * Apple reads this file when the iPhone app is installed, and from then on a tapped share link opens the app itself.
 * Only /join is listed: every other page stays in the browser. The other half is associatedDomains in client/app.json.
 */
app.get("/.well-known/apple-app-site-association", (_req, res) => {
  const teamId = process.env.APPLE_TEAM_ID?.trim();
  if (!teamId) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.set("Cache-Control", "public, max-age=3600").json({
    applinks: { details: [{ appIDs: [`${teamId}.com.loochka`], components: [{ "/": "/join" }] }] },
  });
});
// Ahead of rateLimit, like /assets: one page load fetches a dozen script files.
// The web build of the app, for guests who open a table link without the app. It is not in git: `npm run web`
// in client/ writes it to public/play. File names under _expo/static carry a content hash, so they can be cached.
const playDir = join(publicDir, "play");
const webBuild = existsSync(join(playDir, "index.html"));
if (webBuild) {
  app.use("/play/_expo/static", express.static(join(playDir, "_expo/static"), { maxAge: "365d", immutable: true, fallthrough: false }));
  app.use("/play", express.static(playDir, { extensions: ["html"], maxAge: 0, index: "index.html" }));
  app.get(/^\/play(\/.*)?$/, (_req, res) => {
    res.sendFile(join(playDir, "index.html"), { maxAge: 0 });
  });
}
app.use(cors);
app.use(rateLimit);
app.use(express.json({ limit: "8kb" }));
app.use(authRouter);
app.use(passwordSignInRouter);
async function answers(run: () => Promise<unknown>) {
  try {
    await Promise.race([
      run(),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 1500)),
    ]);
    return true;
  } catch {
    return false;
  }
}

function page(file: string) {
  return (_req: Request, res: Response) => {
    res.sendFile(join(publicDir, file));
  };
}
app.use(rulesRouter(publicDir));
app.get("/", page("index.html"));
app.get("/privacy", page("privacy.html"));
app.get("/terms", page("terms.html"));
app.get("/account", page("account.html"));
app.get("/support", page("support.html"));
/** Each game's engine, by game. */
async function enginesReady() {
  const entries = await Promise.all(allGames().map(async ([kind, game]) => [kind, await game.health()] as const));
  return Object.fromEntries(entries) as Record<string, boolean>;
}

const checkHealth = sharedCheck(() => Promise.all([
  answers(() => redis.ping()),
  answers(() => pool.query("SELECT 1")),
  enginesReady(),
]));

app.get("/health", healthLimit(), async (_req, res) => {
  const [redisOk, postgresOk, engines] = await checkHealth();
  // One game's engine being down does not take the tables of the other games down with it.
  const ok = redisOk && postgresOk;
  res.status(ok ? 200 : 503).json({ ok, redis: redisOk, postgres: postgresOk, ...engines });
});
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char: string) => {
    const escaped: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" };
    return escaped[char] ?? char;
  });
}

const JOIN_COPY = {
  en: { title: "Join the table", opening: "Opening the table…", sit: "Sit down", browser: "Play in the browser" },
  he: { title: "הצטרפות לשולחן", opening: "פותחים את השולחן…", sit: "לשבת", browser: "לשחק בדפדפן" },
  es: { title: "Unirse a la mesa", opening: "Abriendo la mesa…", sit: "Sentarse", browser: "Jugar en el navegador" },
  ru: { title: "Сесть за стол", opening: "Открываем стол…", sit: "Сесть", browser: "Играть в браузере" },
  ar: { title: "الانضمام إلى طاولة", opening: "جارٍ فتح الطاولة…", sit: "اجلس", browser: "العب في المتصفح" },
};

function joinLocale(req: Request) {
  const header = req.get("accept-language") ?? "";
  for (const part of header.split(",")) {
    const code = part.split(";")[0]?.trim().toLowerCase().split("-")[0];
    if (code && Object.hasOwn(JOIN_COPY, code)) return code as keyof typeof JOIN_COPY;
  }
  return "en" as const;
}

/**
 * The share link is /join?game=ABC123#password=123456. The password sits after the "#", which a browser
 * never sends to a server, so it stays out of every request log. This page reads it in the browser and
 * hands it to the app, or to the browser version.
 */
app.get("/join", (req, res) => {
  const game = /^[A-Za-z0-9-]{1,64}$/.test(String(req.query.game ?? "")) ? String(req.query.game) : "";
  // A link from before the password moved behind the "#". Moved there once, so the next copy of it is clean.
  if (typeof req.query.password === "string" && req.query.password) {
    res.redirect(302, `/join?${new URLSearchParams({ game })}#${new URLSearchParams({ password: req.query.password })}`);
    return;
  }
  const appUrl = `${APP_SCHEME}://join?${new URLSearchParams({ game })}`;
  // The web build serves guests who do not have the app. Without it, the link only tries the app.
  const webBase = webBuild ? "/play/join" : "";
  const lang = joinLocale(req);
  const copy = JOIN_COPY[lang];
  const dir = lang === "he" || lang === "ar" ? "rtl" : "ltr";
  const href = escapeHtml(appUrl);
  res.type("html").send(`<!doctype html>
<html lang="${lang}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escapeHtml(copy.title)}</title>
<link rel="icon" type="image/png" href="/assets/favicon-96x96.png" sizes="96x96">
<link rel="shortcut icon" href="/assets/favicon.ico">
<link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon-kit.png">
<style>
  body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; align-content: center; gap: 0.4rem; padding: max(1.5rem, env(safe-area-inset-top)) max(1.25rem, env(safe-area-inset-right)) max(1.5rem, env(safe-area-inset-bottom)) max(1.25rem, env(safe-area-inset-left)); background: #090b16; color: #f7f7fc; font-family: -apple-system, "Segoe UI", sans-serif; text-align: center; }
  p { margin: 0; font-size: 1.15rem; line-height: 1.4; }
  a { display: inline-flex; align-items: center; justify-content: center; min-height: 3rem; min-width: 8rem; margin-top: 0.8rem; background: #f3a66f; color: #2a130a; text-decoration: none; font-weight: 800; padding: 0.8rem 1.4rem; border-radius: 999px; }
  a.web { background: transparent; color: #c8ceff; border: 1px solid rgba(198, 203, 255, 0.35); margin-top: 0.2rem; }
</style>
</head>
<body>
<p>${escapeHtml(copy.opening)}</p>
<p><a id="open" href="${href}">${escapeHtml(copy.sit)}</a></p>
${webBase ? `<p><a id="web" class="web" href="${escapeHtml(`${webBase}?${new URLSearchParams({ game })}`)}">${escapeHtml(copy.browser)}</a></p>` : ""}
<script>
  var game = ${JSON.stringify(game)};
  var scheme = ${JSON.stringify(APP_SCHEME)};
  var webBase = ${JSON.stringify(webBase)};
  var password = new URLSearchParams(location.hash.slice(1)).get("password") || "";
  var query = "game=" + encodeURIComponent(game) + (password ? "&password=" + encodeURIComponent(password) : "");
  var app = scheme + "://join?" + query;
  var web = webBase ? webBase + "?game=" + encodeURIComponent(game) + (password ? "#password=" + encodeURIComponent(password) : "") : "";
  // Chrome on Android opens the fallback itself when the app is not installed.
  var fallback = web ? "S.browser_fallback_url=" + encodeURIComponent(location.origin + web) + ";" : "";
  var intent = "intent://join?" + query + "#Intent;scheme=" + scheme + ";package=com.loochka;" + fallback + "end";
  var webLink = document.getElementById("web");
  if (webLink) webLink.href = web;
  var ua = navigator.userAgent;
  var android = /Android/i.test(ua);
  var ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  var open = document.getElementById("open");
  open.href = android ? intent : app;
  if (android) {
    location.replace(intent);
  } else if (ios) {
    // When the app opens, this page goes to the background. If it is still in front, there is no app.
    var timer = web ? setTimeout(function () { if (!document.hidden) location.replace(web); }, 1600) : 0;
    document.addEventListener("visibilitychange", function () { if (document.hidden) clearTimeout(timer); });
    location.replace(app);
  } else if (web) {
    // A computer has no app to open.
    location.replace(web);
  } else {
    location.replace(app);
  }
</script>
</body>
</html>`);
});
app.get("/api/config", async (req, res) => {
  res.json({ ...publicConfigFor(regionOf(req.query.region)), flags: await readFlags() });
});
app.use("/api/games", router);
app.use(supportRouter);
// For the admin site only, with MODERATION_TOKEN. See moderation.ts.
app.use("/moderation", moderationRouter());

for (const debug of debugConfigs()) {
  app.use(`/dev/${debug.debug.path}`, debugRouter(debug));
  await ensureDebugTable(debug);
}

const httpServer = createServer(app);
const origins = allowedOrigins();
const io = new Server(httpServer, {
  cors: { origin: origins.length > 0 ? origins : false },
  // A second replica has no sticky sessions. The app opens a WebSocket and stays on it.
  transports: ["websocket"],
});
const closeCluster = await attachCluster(io);
closeTablesThrough(io);
attachSockets(io);
startIdleWatch(io);

const port = Number(process.env.PORT ?? 4000);
httpServer.listen(port, "0.0.0.0", () => {
  console.log(`Table service listening on http://localhost:${port}`);
  startAnalytics();
});

let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  const closed = new Promise((resolve) => httpServer.close(() => resolve(undefined)));
  io.close();
  await Promise.race([closed, new Promise((resolve) => setTimeout(resolve, 8000))]);
  await closeCluster();
  stopIdleWatch();
  stopStore();
  await flushTables();
  await stopAnalytics();
  await redis.quit().catch(() => undefined);
  await subscriber.quit().catch(() => undefined);
  await pool.end().catch(() => undefined);
  process.exit(0);
}

process.once("SIGTERM", () => void shutdown());
process.once("SIGINT", () => void shutdown());
