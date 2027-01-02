// IPF Technical Rules mock exams | Put this file beside index.html.
// Bump CACHE_VERSION when publishing changes to the files listed below.
const CACHE_VERSION = "v2027-1";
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
const freshRequest = path => new Request(appURL(path), { cache: "reload" });

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);

    // The whole batch must succeed before this worker replaces the old one.
    await cache.addAll(CORE.map(freshRequest));

    // A missing icon or manifest should not block offline practice.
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

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name === CACHE_NAME) continue;
      if (name.startsWith(CACHE_PREFIX)) {
        await caches.delete(name);
      } else if (/^ipf-exam-cache-v\d+$/.test(name)) {
        // Only remove a legacy cache if its files belong to this app.
        const old = await caches.open(name);
        const keys = await old.keys();
        if (keys.every(key => key.url === SCOPE || FILES.has(key.url))) {
          await caches.delete(name);
        }
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;

  // Serve the same offline page for ./, index.html and launch queries.
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  const key = url.href === SCOPE ? INDEX : url.href;
  if (!FILES.has(key)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(key);
    if (cached) return cached;

    // Retry an optional asset or recover a file evicted by the browser.
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      try {
        await cache.put(key, response.clone());
      } catch (error) {
        console.warn("Could not save an offline copy of " + key, error);
      }
    }
    return response;
  })());
});
