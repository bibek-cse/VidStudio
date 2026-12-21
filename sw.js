// Keep AI runtime files across editor releases. Transformers.js stores model
// weights separately. Never intercept arbitrary source links or user footage.
const CACHE = "shortsstudio-v11";
const RUNTIME = "shortsstudio-runtime-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "worker.js", "translit.js",
  "evening.mp3", "manifest.json", "logo.svg", "icons/preview.mp4", "icons/icon-192.png",
  "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
  "fonts/Montserrat.ttf", "fonts/Inter-ExtraBold.otf", "fonts/Lora-Italic.ttf"];
const files = new Set(SHELL.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener("install", event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll([...files].map(url=>new Request(url,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate", event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k!==CACHE&&/^shortsstudio-v\d+$/.test(k)).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET"||request.headers.has("range"))return;
  const url=new URL(request.url),path=url.origin+url.pathname;
  const shell=files.has(path);
  const dependency=url.protocol==="https:"&&(
    (url.hostname==="cdn.jsdelivr.net"&&/^\/npm\/(?:@huggingface\/transformers@|@mediapipe\/tasks-vision@|onnxruntime-web@)/.test(url.pathname))||
    (url.hostname==="storage.googleapis.com"&&url.pathname.startsWith("/mediapipe-models/face_detector/"))
  );
  if(!shell&&!dependency)return;
  event.respondWith((async()=>{
    const cache=await caches.open(shell?CACHE:RUNTIME),key=shell?path:request;
    const hit=await cache.match(key);
    if(hit&&(dependency||request.mode!=="navigate"&&(!url.search||url.search==="?v=11")))return hit;
    try{
      const response=await fetch(request);
      if(response.ok||(!shell&&response.type==="opaque"&&request.destination==="script")){
        await cache.put(key,response.clone()).catch(()=>{});
      }
      return response.status>=500&&hit?hit:response;
    }catch(e){if(hit)return hit;throw e}
  })());
});
