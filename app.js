// Radhe Vani — reel-only feed. data/videos.json is refreshed by GitHub Actions
// (scripts/fetch_feeds.py), which also writes an automatic hook caption per video.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const TOPICS = {naam:"नाम जप", bhakti:"भक्ति", mind:"मन", parents:"माता-पिता", love:"प्रेम", youth:"युवा", anger:"क्रोध", karma:"कर्म"};
const reels = $("#reels");
let all = [], channels = {}, feed = [], observer;
let liked = new Set();
try { liked = new Set(JSON.parse(localStorage.getItem("rv-liked") || "[]")); } catch {}

const watch = v => "https://www.youtube.com/watch?v=" + v.id;
const clean = v => v.title.replace(/#\S+/g, "").replace(/\s*\|?\s*Bhajan Marg\s*$/i, "").replace(/\s+/g, " ").trim() || v.title;
const hookHTML = v => (v.hook || clean(v)).split(" ")
  .map(w => w.startsWith("*") ? `<mark>${esc(w.slice(1))}</mark>` : esc(w)).join(" ");
const views = v => v.views > 0 ? new Intl.NumberFormat("en-IN", {notation: "compact"}).format(v.views) + " views" : "";
const handle = v => channels[v.src]?.handle || "@BhajanMarg";
const byDate = (a, b) => String(b.published).localeCompare(String(a.published));

function buildFeed(name) {
  const shorts = all.filter(v => v.short).sort(byDate);
  const long = all.filter(v => !v.short).sort(byDate);
  if (name === "shorts") return shorts;
  if (name === "satsang") return long;
  // For You: newest Shorts, one popular long satsang after every four
  const pop = [...long].sort((a, b) => b.views - a.views), out = [];
  shorts.forEach((v, i) => { out.push(v); if (i % 4 === 3 && pop.length) out.push(pop.shift()); });
  return out.concat(pop);
}

function embed(v) {
  const base = `https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&playsinline=1&rel=0&modestbranding=1&cc_load_policy=1&cc_lang_pref=hi`;
  return v.short ? `${base}&loop=1&playlist=${v.id}` : `${base}&start=0&end=60`;
}

function reelHTML(v, i) {
  const tags = (v.topics || []).map(t => "#" + (TOPICS[t] || t)).join(" ");
  return `<section class="reel" data-i="${i}">
  <div class="stage ${v.short ? "short" : "wide"}">
    <div class="frame"></div>
    <div class="cap">${hookHTML(v)}</div>
    <a class="credit" target="_blank" rel="noopener" href="https://www.youtube.com/@BhajanMarg">🎥 Credit: @BhajanMarg</a>
  </div>
  <div class="meta"><b>${esc(handle(v))}</b><p>${esc(clean(v))}</p>
    <div class="tags">${esc(tags)}</div><small>♪ Radhe Vani · original instrumental${views(v) ? " · " + views(v) : ""}</small></div>
  <div class="rail">
    <button data-act="like" class="${liked.has(v.id) ? "liked" : ""}"><i>❤</i><span>Like</span></button>
    <button data-act="share"><i>↗</i><span>Share</span></button>
    <button data-act="credit"><i>©</i><span>Credit</span></button>
    <a target="_blank" rel="noopener" href="${watch(v)}"><i>▶</i><span>YouTube</span></a>
    <a target="_blank" rel="noopener" href="https://www.youtube.com/@12bibekdas?sub_confirmation=1"><i>＋</i><span>Follow</span></a>
  </div></section>`;
}

function play(section, autoplay = true) {
  const frame = section.querySelector(".frame");
  if (frame.childElementCount) return;
  const v = feed[+section.dataset.i], f = document.createElement("iframe");
  f.src = autoplay ? embed(v) : embed(v).replace("autoplay=1", "autoplay=0"); f.title = v.title;
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true;
  frame.append(f);
}

function show(name) {
  document.querySelectorAll("[data-feed]").forEach(b => b.classList.toggle("on", b.dataset.feed === name));
  feed = buildFeed(name);
  reels.innerHTML = feed.length ? feed.map(reelHTML).join("") : `<p class="msg">अभी कोई वीडियो नहीं 🙏</p>`;
  reels.scrollTop = 0;
  observer?.disconnect();
  let first = true;
  observer = new IntersectionObserver(entries => entries.forEach(e => {
    const frame = e.target.querySelector(".frame");
    if (e.intersectionRatio < 0.6) { if (frame.childElementCount) frame.replaceChildren(); return; }
    play(e.target, !first);  // first reel waits for a tap: browsers block sound before one
    first = false;
  }), {root: reels, threshold: [0, 0.6]});
  reels.querySelectorAll(".reel").forEach(r => observer.observe(r));
}

reels.addEventListener("click", async e => {
  const b = e.target.closest("[data-act]"); if (!b) return;
  const v = feed[+b.closest(".reel").dataset.i];
  if (b.dataset.act === "like") {
    liked.has(v.id) ? liked.delete(v.id) : liked.add(v.id);
    b.classList.toggle("liked", liked.has(v.id));
    try { localStorage.setItem("rv-liked", JSON.stringify([...liked])); } catch {}
    return;
  }
  const credit = `${clean(v)}\nCredit: @BhajanMarg — https://www.youtube.com/@BhajanMarg\n${watch(v)}\nShared via Radhe Vani (@12bibekdas)`;
  try {
    if (b.dataset.act === "share" && navigator.share) return await navigator.share({title: clean(v), text: clean(v) + " — Credit: @BhajanMarg", url: watch(v)});
    await navigator.clipboard.writeText(b.dataset.act === "credit" ? credit : watch(v));
    b.querySelector("span").textContent = "Copied ✓";
  } catch (err) { if (err.name !== "AbortError") prompt("Copy", credit); }
});
document.querySelectorAll("[data-feed]").forEach(b => b.onclick = () => show(b.dataset.feed));
document.addEventListener("keydown", e => {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  e.preventDefault();
  reels.scrollBy({top: (e.key === "ArrowDown" ? 1 : -1) * reels.clientHeight, behavior: "smooth"});
});

// Background music: Radhe Vani's own instrumental, faded in quietly under the satsang voice
const bgm = $("#bgm"); bgm.volume = 0; let fade;
function music(on) {
  clearInterval(fade); $("#music").setAttribute("aria-pressed", on);
  if (on) bgm.play().catch(() => {});
  fade = setInterval(() => {
    const target = on ? 0.12 : 0;
    bgm.volume = Math.min(1, Math.max(0, bgm.volume + (target > bgm.volume ? 0.01 : -0.01)));
    if (Math.abs(bgm.volume - target) < 0.011) { bgm.volume = target; clearInterval(fade); if (!on) bgm.pause(); }
  }, 60);
}
$("#music").onclick = () => music($("#music").getAttribute("aria-pressed") !== "true");

// About + install
$("#infoBtn").onclick = () => $("#info").showModal();
let deferred;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
$("#installBtn").onclick = async () => { if (deferred) { await deferred.prompt(); deferred = null; $("#installBtn").hidden = true; } };
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

(async function load() {
  try {
    const r = await fetch("data/videos.json", {cache: "no-store"});
    if (!r.ok) throw Error(r.status);
    const d = await r.json();
    channels = d.channels || {};
    all = (d.videos || []).filter(v => /^[\w-]{11}$/.test(v.id));
    if (d.updated) $("#updated").textContent = "Feed updated " + new Date(d.updated).toLocaleString("en-IN");
    const want = new URLSearchParams(location.search).get("feed");
    show(["shorts", "satsang"].includes(want) ? want : "foryou");
  } catch { reels.innerHTML = `<p class="msg">वीडियो लोड नहीं हुए। कृपया फिर खोलें।</p>`; }
})();
