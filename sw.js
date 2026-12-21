// Offline support: app files cache-first; the AI library and fonts are cached after first use.
// (Whisper model files are cached separately by transformers.js in the browser cache.)
const CACHE = "shortsstudio-v9";
const SHELL = ["./", "index.html", "style.css", "app.js", "worker.js", "translit.js", "evening.mp3", "manifest.json",
  "logo.svg", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png", "fonts/Montserrat.ttf", "fonts/Inter-ExtraBold.otf", "fonts/Lora-Italic.ttf"];
const RUNTIME = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(SHELL.map(u => new Request(u, { cache: "reload" }))))   // bypass the HTTP cache so updates land at once
  .then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k !== CACHE && !k.startsWith("transformers")).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  const shell = url.origin === location.origin, lib = RUNTIME.includes(url.hostname);
  if (!shell && !lib) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: shell }).then(hit => {
    if (hit && lib) return hit;                       // versioned library + fonts: cache is enough
    const net = fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    });
    if (hit && !shell) { net.catch(() => {}); return hit; }     // app files: instant from cache, refreshed in background
    return net;
  }));
});
