// Radhe Vani — fan seva page. Data comes from data/videos.json (updated by GitHub Actions).
const TOPICS = {
  naam:    "🪷 नाम जप",
  bhakti:  "🙏 भक्ति",
  mind:    "🧠 मन",
  parents: "👨‍👩‍👦 माता-पिता",
  love:    "❤️ प्रेम",
  youth:   "🎓 युवा",
  anger:   "🔥 क्रोध",
  karma:   "⚖️ कर्म",
};
// Words worth highlighting in yellow (Learn-with-Jaspal style captions)
const EMPH = ["नाम","जप","राधा","भक्ति","भगवान","प्रभु","मन","प्रेम","सच्चा","सच्ची","असली","माता","पिता","माँ","कर्म",
  "क्रोध","सुख","दुख","दुःख","शांति","भाग्य","पाप","जीवन","सत्य","true","real","love","life","god","peace","mind"];

const state = { all: [], tab: "all", sort: "latest", src: "all", topic: null, channels: {} };
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const WM = `<svg class="wm" viewBox="0 0 512 512" aria-hidden="true"><g fill="none" stroke="#FFD60A" stroke-width="14" stroke-linecap="round">
<path d="M90 380 L420 150"/><ellipse cx="300" cy="180" rx="60" ry="88" transform="rotate(-28 300 180)"/>
<ellipse cx="300" cy="182" rx="22" ry="32" transform="rotate(-28 300 182)"/></g></svg>`;

function highlight(title) {
  const clean = title.replace(/#\S+/g, "").replace(/\|\s*Bhajan Marg\s*$/i, "").replace(/\s+/g, " ").trim();
  const words = clean.split(" ");
  const strip = w => w.replace(/[^\p{L}\p{M}\p{N}]/gu, "").toLowerCase();
  let idx = words.findIndex(w => EMPH.some(e => strip(w) === e.toLowerCase() || strip(w).startsWith(e.toLowerCase())));
  if (idx < 0) {
    let best = -1, len = 0;
    words.forEach((w, i) => { const l = strip(w).length; if (l > len) { len = l; best = i; } });
    idx = len > 3 ? best : -1;
  }
  return words.map((w, i) => i === idx ? `<mark>${esc(w)}</mark>` : esc(w)).join(" ");
}

function fmtViews(n) {
  if (!n) return "";
  if (n >= 1e7) return (n / 1e7).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, "") + " crore views";
  if (n >= 1e5) return (n / 1e5).toFixed(1).replace(/\.0$/, "") + " lakh views";
  if (n >= 1e3) return Math.round(n / 1e3) + "K views";
  return n + " views";
}
const srcName = s => s === "me" ? "@12bibekdas" : "Bhajan Marg";

function filtered() {
  let v = state.all.slice();
  if (state.tab === "shorts") v = v.filter(x => x.short);
  if (state.tab === "videos") v = v.filter(x => !x.short);
  if (state.src !== "all") v = v.filter(x => x.src === state.src);
  if (state.topic) v = v.filter(x => (x.topics || []).includes(state.topic));
  if (state.sort === "popular") v.sort((a, b) => (b.views || 0) - (a.views || 0));
  else if (state.sort === "oldest") v.sort((a, b) => (a.published || "").localeCompare(b.published || ""));
  else v.sort((a, b) => (b.published || "").localeCompare(a.published || ""));
  return v;
}

function render() {
  const list = filtered();
  const grid = $("#grid");
  grid.innerHTML = list.map((v, i) => `
    <article class="card${v.short ? "" : " wide"}" data-i="${i}" tabindex="0" aria-label="${esc(v.title)}">
      ${WM}
      <h4 class="cap">${highlight(v.title)}</h4>
      <span class="play">▶</span>
      <div class="foot"><span class="badge ${v.src}">${srcName(v.src)}</span><span>${fmtViews(v.views)}</span></div>
    </article>`).join("");
  const empty = $("#empty");
  empty.hidden = list.length > 0;
  if (!list.length) empty.textContent = state.all.length
    ? "इस फ़िल्टर में अभी कोई वीडियो नहीं — दूसरा विषय चुनें 🙏"
    : "वीडियो लोड हो रहे हैं… पहली बार अपडेट होने में कुछ मिनट लगते हैं 🙏";
  grid.querySelectorAll(".card").forEach(c => {
    const open = () => openViewer(list, +c.dataset.i);
    c.addEventListener("click", open);
    c.addEventListener("keydown", e => { if (e.key === "Enter") open(); });
  });
}

function renderTopics() {
  const counts = {};
  state.all.forEach(v => (v.topics || []).forEach(t => counts[t] = (counts[t] || 0) + 1));
  $("#topicChips").innerHTML = Object.entries(TOPICS)
    .map(([k, label]) => `<button class="chip${state.topic === k ? " active" : ""}" data-topic="${k}">${label}${counts[k] ? ` · ${counts[k]}` : ""}</button>`).join("");
  $("#topicChips").querySelectorAll(".chip").forEach(b => b.onclick = () => {
    state.topic = state.topic === b.dataset.topic ? null : b.dataset.topic;
    renderTopics(); render();
  });
}

/* ---------- Reel viewer (NewsInShorts-style vertical swipe) ---------- */
let observer;
function embedUrl(id) {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
}
function openViewer(list, start) {
  const reels = $("#reels");
  reels.innerHTML = list.map((v, i) => `
    <section class="reel" data-id="${esc(v.id)}" data-i="${i}">
      <div class="frame${v.short ? "" : " wide"}"><div class="ph">${WM}<h4 class="cap">${highlight(v.title)}</h4></div></div>
      <p class="t">${highlight(v.title)}</p>
      <div class="row">
        <a class="yt" href="${esc(v.link)}" target="_blank" rel="noopener">▶ YouTube पर देखें</a>
        <button data-share="${i}">Share</button>
        <span style="align-self:center;color:#888;font-size:12px">${srcName(v.src)} ${fmtViews(v.views) ? "· " + fmtViews(v.views) : ""}</span>
      </div>
    </section>`).join("") + `<p class="hint">ऊपर स्वाइप करें ↑</p>`;
  $("#viewer").hidden = false;
  document.body.style.overflow = "hidden";
  history.pushState({ viewer: true }, "");

  reels.querySelectorAll("[data-share]").forEach(b => b.onclick = async () => {
    const v = list[+b.dataset.share];
    const data = { title: v.title, text: v.title + " — Radhe Vani 🙏", url: v.link };
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(v.link); b.textContent = "Copied ✓"; } } catch (_) {}
  });

  observer?.disconnect();
  observer = new IntersectionObserver(entries => entries.forEach(e => {
    const frame = e.target.querySelector(".frame");
    const has = frame.querySelector("iframe");
    if (e.isIntersecting && e.intersectionRatio > 0.6 && !has) {
      const f = document.createElement("iframe");
      f.src = embedUrl(e.target.dataset.id);
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      f.allowFullscreen = true;
      f.title = "YouTube video";
      frame.appendChild(f);
    } else if (!e.isIntersecting && has) {
      has.remove();
    }
  }), { root: reels, threshold: [0, 0.6] });
  reels.querySelectorAll(".reel").forEach(r => observer.observe(r));
  requestAnimationFrame(() => reels.children[start]?.scrollIntoView({ behavior: "instant" }));
}
function closeViewer(fromPop) {
  if ($("#viewer").hidden) return;
  observer?.disconnect();
  $("#reels").innerHTML = "";
  $("#viewer").hidden = true;
  document.body.style.overflow = "";
  if (!fromPop && history.state?.viewer) history.back();
}
$("#closeViewer").onclick = () => closeViewer(false);
window.addEventListener("popstate", () => closeViewer(true));
document.addEventListener("keydown", e => { if (e.key === "Escape") closeViewer(false); });

/* ---------- Tabs & chips ---------- */
document.querySelectorAll(".tab").forEach(t => t.onclick = () => {
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("active", x === t));
  state.tab = t.dataset.tab;
  const about = state.tab === "about";
  $("#about").hidden = !about; $("#library").hidden = about;
  if (!about) render();
});
document.querySelectorAll("[data-sort]").forEach(c => c.onclick = () => {
  document.querySelectorAll("[data-sort]").forEach(x => x.classList.toggle("active", x === c));
  state.sort = c.dataset.sort; render();
});
document.querySelectorAll("[data-src]").forEach(c => c.onclick = () => {
  document.querySelectorAll("[data-src]").forEach(x => x.classList.toggle("active", x === c));
  state.src = c.dataset.src; render();
});
document.querySelector('[data-src="all"]').classList.add("active");

/* ---------- Install (PWA) ---------- */
let deferred;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; $("#installBtn").hidden = false; });
$("#installBtn").onclick = async () => { if (!deferred) return; deferred.prompt(); await deferred.userChoice; deferred = null; $("#installBtn").hidden = true; };
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

/* ---------- Load ---------- */
async function load() {
  try {
    const r = await fetch("data/videos.json?t=" + Date.now(), { cache: "no-store" });
    const d = await r.json();
    state.all = d.videos || [];
    state.channels = d.channels || {};
    $("#count").textContent = state.all.length;
    if (d.updated) $("#updated").textContent = " Last updated: " + new Date(d.updated).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) + ".";
  } catch (e) { state.all = []; }
  renderTopics(); render();
}
load();
