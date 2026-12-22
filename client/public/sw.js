/*
 * The service worker of the installed web app. It lets the app open without a connection, and nothing more:
 * playing still needs the server.
 *
 * Pages come from the network first, so a deploy is never hidden behind an old copy. Script and asset files carry
 * a content hash in their names, so a kept copy is always the right one. Only files under /play are ever kept: never
 * the API, sign-in or table data. scripts/build-web.mjs writes a new VERSION on every build, which drops old copies.
 */
const VERSION = "dev";
const CACHE = `loochka-play-${VERSION}`;
const HOME = "/play/";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add(HOME)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("loochka-play-") && name !== CACHE).map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

/** Kept by path alone: an invite's table ID or a sign-in code in the address is never written down. */
async function page(request, path) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected) await cache.put(path, response.clone()).catch(() => undefined);
    return response;
  } catch (error) {
    const kept = (await cache.match(path)) ?? (await cache.match(HOME));
    if (kept) return kept;
    throw error;
  }
}

async function file(request) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(request);
  if (kept) return kept;
  const response = await fetch(request);
  if (response.status === 200) await cache.put(request, response.clone()).catch(() => undefined);
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(HOME)) return;
  if (request.mode === "navigate") event.respondWith(page(request, url.pathname));
  // A sound or video asked for in parts must go to the server: a kept copy would answer with the whole file.
  else if (/^\/play\/(_expo\/static|assets)\//.test(url.pathname) && !request.headers.has("range")) event.respondWith(file(request));
});
