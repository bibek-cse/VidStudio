// Reuse on-device models across releases without caching private media.
const CACHE = "shortsstudio-v113";
const RUNTIME = "shortsstudio-runtime-v1";
const SHELL = ["./", "index.html", "style.css", "app.js", "worker.js", "translit.js",
  "evening.mp3", "manifest.json", "logo.svg", "icons/preview.mp4", "icons/icon-192.png",
  "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
  "fonts/Montserrat.ttf", "fonts/Inter-ExtraBold.otf", "fonts/Lora-Italic.ttf"];
const files = new Set(SHELL.map(file=>new URL(file,self.registration.scope).href));
// Cache large binary assets compressed, and stream the original bytes back
// to the runtime. The user media and the export path are never compressed here.
const binary=url=>/\.(wasm|onnx)$/.test(url);
const supportsGzip=typeof CompressionStream!=="undefined"&&typeof DecompressionStream!=="undefined";
function pack(response){
  if(!supportsGzip||!response.body||response.headers.has("x-studio-gzip"))return response;
  const headers=new Headers({"content-type":response.headers.get("content-type")||"application/octet-stream","x-studio-gzip":"1"});
  return new Response(response.body.pipeThrough(new CompressionStream("gzip")),{headers})
}
function unpack(response){
  if(!response.headers.has("x-studio-gzip"))return response;
  const headers=new Headers(response.headers);headers.delete("x-studio-gzip");
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip")),{headers})
}
async function optimizeAssets(){
  const cache=await caches.open(RUNTIME);
  for(const req of await cache.keys()){
    if(req.url.includes("/@mediapipe/tasks-vision@0.10.14/")||req.url.includes("/mediapipe-models/face_detector/")){
      // Superseded detector from v11.0, no longer used.
      await cache.delete(req);continue;
    }
    if(!supportsGzip||!binary(req.url))continue;
    const hit=await cache.match(req,{ignoreVary:true});
    if(hit&&!hit.headers.has("x-studio-gzip"))await cache.put(req,pack(hit)).catch(()=>{});
  }
}
self.addEventListener("install", event => event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll([...files].map(url=>new Request(url,{cache:"reload"})));
  await self.skipWaiting();
})()));
self.addEventListener("activate", event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k!==CACHE&&/^shortsstudio-v\d+$/.test(k)).map(k=>caches.delete(k)));
  await optimizeAssets().catch(()=>{});
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const request=event.request;
  if(request.method!=="GET"||request.headers.has("range"))return;
  const url=new URL(request.url),path=url.origin+url.pathname;
  const shell=files.has(path);
  const modelPrefix=new URL("models/Xenova/",self.registration.scope).href;
  const model=path.startsWith(modelPrefix)&&/^whisper-(tiny|base|small)\//.test(path.slice(modelPrefix.length));
  const dependency=model||url.protocol==="https:"&&(
    (url.hostname==="cdn.jsdelivr.net"&&(
      /^\/npm\/(?:@huggingface\/transformers@|onnxruntime-web@|face-api\.js@0\.22\.2\/)/.test(url.pathname)||
      url.pathname.startsWith("/gh/justadudewhohacks/face-api.js@0.22.2/weights/")
    ))||
    (url.hostname==="huggingface.co"&&/^\/Xenova\/whisper-(tiny|base|small)\/resolve\//.test(url.pathname))
  );
  if(!shell&&!dependency)return;
  event.respondWith((async()=>{
    const cache=await caches.open(shell?CACHE:RUNTIME),key=shell?path:request;
    const hit=await cache.match(key,{ignoreVary:dependency});
    if(hit&&(dependency||request.mode!=="navigate"&&(!url.search||url.search==="?v=11.3")))return dependency?unpack(hit):hit;
    try{
      const response=await fetch(request);
      if(response.ok||(!shell&&response.type==="opaque"&&request.destination==="script")){
        const copy=response.clone();
        await cache.put(key,dependency&&binary(path)?pack(copy):copy).catch(()=>{});
      }
      return response.status>=500&&hit?hit:response;
    }catch(e){if(hit)return hit;throw e}
  })());
});
