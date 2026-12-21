// App shell cache-first; videos.json network-first so the feed stays fresh.
const CACHE = "radhe-vani-reels-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "evening.mp3", "manifest.json", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  if (url.pathname.endsWith("videos.json")) {
    e.respondWith(fetch(e.request).then(r => {
      if (!r.ok) throw Error(r.status);
      const copy = r.clone(); caches.open(CACHE).then(c => c.put("data/videos.json", copy)); return r;
    }).catch(() => caches.match("data/videos.json")));
    return;
  }
  e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(hit => hit || fetch(e.request)));
});
