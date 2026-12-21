// Offline support: app files cache-first; the AI library and fonts are cached after first use.
// (Whisper model files are cached separately by transformers.js in the browser cache.)
const CACHE = "shortsstudio-v101";
const SHELL = ["./", "index.html", "style.css", "app.js", "worker.js", "translit.js", "evening.mp3", "manifest.json",
  "logo.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "fonts/Montserrat.ttf", "fonts/Inter-ExtraBold.otf", "fonts/Lora-Italic.ttf"];
const RUNTIME = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" }))))   // bypass the HTTP cache so updates land at once
  .then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== CACHE && /^shortsstudio-v[0-9]+$/.test(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const shell = SHELL.some(path => new URL(path, self.registration.scope).pathname === url.pathname) && url.origin === location.origin;
  if (!shell && !RUNTIME.includes(url.hostname)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = shell ? url.origin + url.pathname : e.request;
    const hit = await cache.match(key);
    if (!shell && hit) return hit;
    try {
      const response = await fetch(e.request);
      if (response.ok && response.status !== 206) await cache.put(key, response.clone()).catch(() => {});
      return response.status >= 500 && hit ? hit : response;
    } catch (error) {
      if (hit) return hit;
      throw error;
    }
  })());
});
