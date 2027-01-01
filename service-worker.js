// IPF Technical Rules mock exams
// Put this file beside index.html.
// Bump CACHE_VERSION when publishing changes to the files below.

const CACHE_VERSION = "v10-1";
const SCOPE = self.registration.scope;
const CACHE_PREFIX = "ipf-exams:" + SCOPE + ":";
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;

// Relative paths work at the domain root and in a GitHub Pages project.
const CORE = [
  "index.html",
  "css/style.css",
  "js/app.js",
  "js/exams.js",
  "js/exam1.js",
  "js/exam2.js",
  "js/exam3.js",
  "js/exam4.js",
  "js/exam5.js",
  "js/exam6.js",
  "js/exam7.js",
  "js/exam8.js",
  "js/exam9.js",
  "js/exam10.js"
];

const OPTIONAL = [
  "manifest.json",
  "icons/icon-192.png",
  "icons/icon-512.png"
];

const appURL = path => new URL(path, SCOPE).href;
const INDEX = appURL("index.html");
const FILES = new Set([...CORE, ...OPTIONAL].map(appURL));

const freshRequest = path =>
  new Request(appURL(path), { cache: "reload" });

/*****************************************************
 * INSTALL – CACHE ALL 10 EXAMS
 *****************************************************/
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // The whole batch must succeed before this worker
    // replaces the previous version.
    await cache.addAll(CORE.map(freshRequest));

    // A missing icon or manifest should not
    // prevent offline practice.
    await Promise.all(OPTIONAL.map(async path => {
      try {
        await cache.add(freshRequest(path));
      } catch (error) {
        console.warn("Could not cache " + path, error);
      }
    }));

    await self.skipWaiting();
  })());
});

/*****************************************************
 * ACTIVATE – REMOVE OUTDATED APP CACHES
 *****************************************************/
self.addEventListener("activate", event => {
  event.waitUntil((async () => {

    for (const name of await caches.keys()) {
      if (name === CACHE_NAME) continue;

      if (name.startsWith(CACHE_PREFIX)) {
        await caches.delete(name);

      } else if (/^ipf-exam-cache-v\d+$/.test(name)) {

        // Only remove a legacy cache if its files
        // belong to this app.
        const old = await caches.open(name);
        const keys = await old.keys();

        if (keys.every(key =>
          key.url === SCOPE || FILES.has(key.url)
        )) {
          await caches.delete(name);
        }
      }
    }

    await self.clients.claim();
  })());
});

/*****************************************************
 * FETCH – OFFLINE SUPPORT
 *****************************************************/
self.addEventListener("fetch", event => {
  const request = event.request;

  if (
    request.method !== "GET" ||
    request.headers.has("range")
  ) return;

  // Support launches from the homepage, index.html
  // and URLs containing query parameters.
  const url = new URL(request.url);

  url.search = "";
  url.hash = "";

  const key = url.href === SCOPE ? INDEX : url.href;

  if (!FILES.has(key)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(key);

    // Serve the cached version when available.
    if (cached) return cached;

    // Retrieve missing resources from the network.
    const response = await fetch(request);

    if (response.ok && !response.redirected) {
      try {
        await cache.put(key, response.clone());
      } catch (error) {
        console.warn(
          "Could not save an offline copy of " + key,
          error
        );
      }
    }

    return response;
  })());
});
