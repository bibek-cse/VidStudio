// ShortsStudio — load a video, auto-caption it offline with Whisper, style the captions on the
// lower-middle, and export a captioned video. Everything runs in this browser; nothing is uploaded.
import { toHinglish } from "./translit.js";

const $ = s => document.querySelector(s);
const W = 720, H = 1280, Y = "#ffd400";
const canvas = $("#canvas"), ctx = canvas.getContext("2d"), video = $("#video");
const S = { cues: [], name: "video", loaded: false, exporting: false };
const val = id => $("#" + id).value;
const num = id => parseFloat($("#" + id).value);

// ---------------------------------------------------------------- loading
function loadFile(file) {
  if (!file || !file.type.startsWith("video")) return alert("Please choose a video file.");
  S.file = file; S.name = file.name.replace(/\.[^.]+$/, "").replace(/[^\w\- ]+/g, "").trim() || "video";
  video.src = URL.createObjectURL(file);
  video.onloadedmetadata = () => {
    S.loaded = true; $("#drop").hidden = true; $("#transport").hidden = false;
    $("#seek").max = video.duration; $("#trimEnd").placeholder = video.duration.toFixed(1);
    ["transcribe", "export", "srt"].forEach(id => $("#" + id).disabled = false);
    video.currentTime = 0.05;
  };
  video.onseeked = () => draw();
}
$("#file").onchange = e => loadFile(e.target.files[0]);
const drop = $("#drop");
["dragenter", "dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("dragging"); }));
["dragleave", "drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("dragging"); }));
drop.addEventListener("drop", e => loadFile(e.dataTransfer.files[0]));

$("#yt").onchange = async () => {
  const url = val("yt").trim(); if (!url) return;
  try {
    const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(url));
    const d = await r.json();
    if (!val("credit")) $("#credit").value = "Credit: " + d.author_name;
  } catch {
    const id = (url.match(/(?:shorts\/|v=|youtu\.be\/)([\w-]{11})/) || [])[1];
    if (id && !val("credit")) $("#credit").value = "Source: youtu.be/" + id;
  }
  draw();
};

// ---------------------------------------------------------------- transport
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
$("#play").onclick = () => {
  if (video.paused) { ensureAudio(); if (video.currentTime >= trimEnd() - 0.05) video.currentTime = trimStart(); video.play(); }
  else video.pause();
};
video.onplay = () => { $("#play").textContent = "❚❚"; startMusic(); loop(); };
video.onpause = () => { $("#play").textContent = "▶"; stopMusic(); draw(); };
$("#seek").oninput = e => { video.currentTime = +e.target.value; };
function loop() {
  draw();
  $("#seek").value = video.currentTime; $("#time").textContent = `${fmt(video.currentTime)} / ${fmt(video.duration || 0)}`;
  if (!video.paused && !S.exporting && video.currentTime >= trimEnd()) video.pause();
  if (!video.paused) requestAnimationFrame(loop);
}
const trimStart = () => Math.max(0, num("trimStart") || 0);
const trimEnd = () => Math.min(video.duration || 1e9, num("trimEnd") || video.duration || 1e9);
document.querySelectorAll("input,select").forEach(el => el.addEventListener("input", () => { if (video.paused) draw(); }));

// ---------------------------------------------------------------- drawing
function cover(img, iw, ih, x, y, w, h) {
  const s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
const FONT_CAP = s => `800 ${s}px "RV Bold","Noto Sans Devanagari",system-ui,sans-serif`;
const FONT_HEAD = s => `800 ${s}px "RV Head","Noto Sans Devanagari",system-ui,sans-serif`;

function wrap(words, font, maxW) {
  ctx.font = font; const lines = [[]];
  for (const w of words) {
    const test = [...lines.at(-1), w].map(x => x.replace(/^\*/, "")).join(" ");
    if (lines.at(-1).length && ctx.measureText(test).width > maxW) lines.push([w]); else lines.at(-1).push(w);
  }
  return lines;
}

function drawHeadline(text, yBottom) {
  if (!text.trim()) return;
  const font = FONT_HEAD(50); const lines = wrap(text.split(/\s+/), font, W - 90);
  let hl = false; const lh = 66; let y = yBottom - lh * lines.length;
  ctx.textBaseline = "top";
  for (const ln of lines) {
    const parts = ln.map(w => { if (w.startsWith("*")) hl = true; return { w: w.replace(/^\*/, ""), hl }; });
    const full = parts.map(p => p.w).join(" "); let x = (W - ctx.measureText(full).width) / 2;
    const first = parts.findIndex(p => p.hl);
    if (first >= 0) {
      const pre = parts.slice(0, first).map(p => p.w).join(" ") + (first ? " " : "");
      const hx = x + ctx.measureText(pre).width - 12, hw = ctx.measureText(parts.slice(first).map(p => p.w).join(" ")).width + 24;
      ctx.fillStyle = Y; roundRect(hx, y - 4, hw, 62, 12); ctx.fill();
    }
    for (const p of parts) {
      if (!p.hl) { ctx.lineWidth = 6; ctx.strokeStyle = "#000"; ctx.lineJoin = "round"; ctx.strokeText(p.w, x, y); }
      ctx.fillStyle = p.hl ? "#000" : "#fff"; ctx.fillText(p.w, x, y);
      x += ctx.measureText(p.w + " ").width;
    }
    y += lh;
  }
}

function drawCaption(cue, t, box) {
  const size = num("size"), font = FONT_CAP(size), mode = val("style");
  const words = cue.text.split(/\s+/).filter(Boolean);
  const lines = wrap(words, font, (box ? box.w : W) - 70), lh = size * 1.22;
  const dur = cue.end - cue.start, ct = t - cue.start, n = words.length;
  const per = mode === "word" ? Math.max(0.001, dur / Math.max(1,n)) : 0;
  const onset = i => cue.words?.length === n ? Math.max(0,cue.words[i].start-cue.start) : i*per;
  const active = mode === "word" ? Math.max(0,words.reduce((a,w,i)=>ct>=onset(i)?i:a,0)) : -1;
  const fadeOut = Math.min(1, (dur - ct) / 0.15);
  // lower-middle: of the full frame, or of the card in Card layout
  const yc = box ? box.y + box.h * Math.min(0.9, num("pos") / 100 + 0.1) : (num("pos") / 100) * H;
  let y = yc - (lh * lines.length) / 2, idx = 0;
  ctx.font = font; ctx.textBaseline = "top"; ctx.lineJoin = "round";
  for (const ln of lines) {
    const plain = ln.map(w => w.replace(/^\*/, ""));
    let x = (W - ctx.measureText(plain.join(" ")).width) / 2;
    ln.forEach((w, j) => {
      const i = idx + j, k = mode === "word" ? Math.min(1, (ct - onset(i)) / 0.12) : Math.min(1, ct / 0.12);
      const word = plain[j];
      if (k > 0) {
        ctx.save(); ctx.globalAlpha = k * fadeOut;
        const dy = (1 - k) * 10;
        ctx.shadowColor = "rgba(0,0,0,.7)"; ctx.shadowBlur = 14; ctx.shadowOffsetY = 3;
        ctx.lineWidth = size * 0.17; ctx.strokeStyle = "#000"; ctx.strokeText(word, x, y + dy);
        ctx.shadowColor = "transparent";
        ctx.fillStyle = (w.startsWith("*") || i === active) ? val("accent") : "#fff"; ctx.fillText(word, x, y + dy);
        ctx.restore();
      }
      x += ctx.measureText(word + " ").width;
    });
    idx += ln.length; y += lh;
  }
}

function draw() {
  const t = video.currentTime || 0;
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  if (!S.loaded) return;
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
  let box = null;
  if (val("layout") === "fill") {
    const z = 1 + (num("zoom") || 0) / 100 * (0.5 + 0.5 * Math.sin(t * 0.8));
    ctx.save(); ctx.filter = val("grade") === "warm" ? "contrast(1.08) saturate(1.12) sepia(.09)" : val("grade") === "cinema" ? "contrast(1.12) saturate(.85)" : "none";
    cover(video, vw, vh, (W-W*z)/2, (H-H*z)/2, W*z, H*z); ctx.restore();
    const g = ctx.createLinearGradient(0, H * 0.45, 0, H); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = g; ctx.fillRect(0, H * 0.45, W, H * 0.55);
    const tg = ctx.createLinearGradient(0, 0, 0, 380); tg.addColorStop(0, "rgba(0,0,0,.6)"); tg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = tg; ctx.fillRect(0, 0, W, 380);
    drawHeadline(val("headline"), 300);
  } else {
    ctx.save(); ctx.filter = "blur(28px) brightness(.45) saturate(1.2)"; cover(video, vw, vh, -60, -60, W + 120, H + 120); ctx.restore();
    const cw = 648, ch = Math.max(364, Math.min(760, cw * vh / vw)), cx = 36, cy = Math.max(340, 660 - ch / 2);
    ctx.save(); ctx.shadowColor = "rgba(0,0,0,.6)"; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14;
    roundRect(cx, cy, cw, ch, 32); ctx.fillStyle = "#000"; ctx.fill(); ctx.restore();
    ctx.save(); roundRect(cx, cy, cw, ch, 32); ctx.clip(); cover(video, vw, vh, cx, cy, cw, ch);
    const g = ctx.createLinearGradient(0, cy + ch * 0.5, 0, cy + ch); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.5)");
    ctx.fillStyle = g; ctx.fillRect(cx, cy, cw, ch); ctx.restore();
    ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 2; roundRect(cx, cy, cw, ch, 32); ctx.stroke();
    drawHeadline(val("headline"), cy - 40);
    box = { y: cy, h: ch, w: cw };
  }
  const credit = val("credit").trim();
  if (credit) {
    ctx.font = '700 22px "RV Head",system-ui'; ctx.textBaseline = "middle";
    const w = ctx.measureText(credit).width + 28;
    ctx.fillStyle = "rgba(0,0,0,.55)"; roundRect(W - w - 24, 40, w, 40, 20); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(credit, W - w - 10, 61);
  }
  const mark = val("mark").trim();
  if (mark) {
    ctx.font = '700 22px "RV Head",system-ui'; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "rgba(255,255,255,.7)";
    ctx.fillText(mark, (W - ctx.measureText(mark).width) / 2, H - 70);
  }
  const cue = S.cues.find(c => t >= c.start && t < c.end);
  if (cue) drawCaption(cue, t, box);
  markCurrent(cue);
}

// ---------------------------------------------------------------- audio (preview + export)
let AC, voiceGain, musicGain, dest, musicBuf, musicSrc;
function ensureAudio() {
  if (AC) return;
  AC = new AudioContext();
  const src = AC.createMediaElementSource(video);
  voiceGain = AC.createGain(); musicGain = AC.createGain(); dest = AC.createMediaStreamDestination();
  src.connect(voiceGain); voiceGain.connect(AC.destination); voiceGain.connect(dest);
  musicGain.connect(AC.destination); musicGain.connect(dest);
  fetch("evening.mp3").then(r => r.arrayBuffer()).then(b => AC.decodeAudioData(b)).then(b => { if (!$("#musicFile").files.length) { musicBuf = b; if (!video.paused) startMusic(); } }).catch(() => {});
}
function startMusic() {
  if (!AC) return; AC.resume(); voiceGain.gain.value = num("voiceVol");
  if (!$("#music").checked || !musicBuf || musicSrc) return;
  musicSrc = AC.createBufferSource(); musicSrc.buffer = musicBuf; musicSrc.loop = true;
  musicGain.gain.value = num("musicVol"); musicSrc.connect(musicGain); musicSrc.start();
}
$("#musicFile").onchange = async e => { const file = e.target.files[0]; if (!file) return; try { ensureAudio(); const decoded = await AC.decodeAudioData(await file.arrayBuffer()); stopMusic(); musicBuf = decoded; $("#music").checked = true; if (!video.paused) startMusic(); $("#musicStatus").textContent = file.name; } catch(err) { $("#musicStatus").textContent = "Unable to decode audio: " + err.message; } };
$("#preset").onchange = () => { const p = val("preset"); if(p==="custom") return; const settings = p==="spiritual" ? ["fill","word",3,54,69,5,"warm", "#ffd400"] : p==="documentary" ? ["card","line",5,46,65,0,"cinema","#ffd400"] : ["fill","word",3,60,66,8,"cinema","#ffd400"]; ["layout","style","wpc","size","pos","zoom","grade","accent"].forEach((id,i)=>$("#"+id).value=settings[i]); draw(); };
function stopMusic() { try { musicSrc?.stop(); } catch {} musicSrc = null; }
$("#musicVol").oninput = () => musicGain && (musicGain.gain.value = num("musicVol"));
$("#voiceVol").oninput = () => voiceGain && (voiceGain.gain.value = num("voiceVol"));

// ---------------------------------------------------------------- offline transcription
async function audio16k(file, t0, t1) {
  const buf = await file.arrayBuffer();
  const tmp = new (window.AudioContext || window.webkitAudioContext)();
  const decoded = await tmp.decodeAudioData(buf); tmp.close();
  const start = Math.floor(t0 * decoded.sampleRate), end = Math.min(decoded.length, Math.floor(t1 * decoded.sampleRate));
  const len = Math.max(1, Math.ceil((end - start) * 16000 / decoded.sampleRate));
  const off = new OfflineAudioContext(1, len, 16000);
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination);
  src.start(0, t0, (end - start) / decoded.sampleRate);
  return (await off.startRendering()).getChannelData(0);
}
let worker;
function progress(el, pct, text) { el.hidden = false; el.querySelector("i").style.width = (pct * 100).toFixed(0) + "%"; el.querySelector("span").textContent = text; }

$("#transcribe").onclick = async () => {
  const bar = $("#progress"), btn = $("#transcribe"); btn.disabled = true;
  try {
    progress(bar, 0, "Reading audio…");
    const t0 = trimStart(), t1 = trimEnd();
    const audio = await audio16k(S.file, t0, t1);
    worker = worker || new Worker("worker.js", { type: "module" });
    const script = val("script");
    const result = await new Promise((resolve, reject) => {
      const files = {};
      worker.onmessage = ({ data }) => {
        if (data.type === "progress") { files[data.file] = data.pct; const v = Object.values(files); progress(bar, v.reduce((a, b) => a + b, 0) / v.length, `Downloading model… ${(100 * Math.min(...v)).toFixed(0)}%`); }
        else if (data.type === "status") progress(bar, 1, data.text);
        else if (data.type === "done") resolve(data.out);
        else if (data.type === "error") reject(new Error(data.text));
      };
      worker.postMessage({ type: "run", model: val("model"), language: val("lang") || null,
                           task: script === "english" ? "translate" : "transcribe", audio }, [audio.buffer]);
    });
    let words = (result.chunks || []).map(c => ({ text: c.text.trim(), start: (c.timestamp[0] ?? 0) + t0, end: (c.timestamp[1] ?? c.timestamp[0] + 0.4) + t0 }))
      .filter(w => w.text);
    if (!words.length && result.text) words = [{ text: result.text.trim(), start: t0, end: t1 }];
    if (script === "hinglish") words.forEach(w => w.text = toHinglish(w.text));
    S.cues = group(words, Math.max(1, num("wpc") || 3));
    renderCues(); progress(bar, 1, `Done · ${S.cues.length} captions`); draw();
  } catch (err) {
    progress(bar, 0, "Error: " + err.message);
  } finally { btn.disabled = false; }
};

function group(words, n) {
  const cues = []; let cur = [];
  const flush = () => { if (cur.length) cues.push({ start: cur[0].start, end: cur.at(-1).end, text: cur.map(w => w.text).join(" "), words: cur.map(w=>({...w})) }); cur = []; };
  words.forEach((w, i) => {
    const gap = cur.length ? w.start - cur.at(-1).end : 0;
    if (cur.length && (cur.length >= n || gap > 0.6 || w.end - cur[0].start > 2.4)) flush();
    cur.push(w);
    if (/[.?!।,]$/.test(w.text)) flush();
  });
  flush();
  cues.forEach((c, i) => {                                         // keep each caption on screen until the next one starts (max +0.6 s)
    const next = cues[i + 1]; c.end = next ? Math.min(next.start, c.end + 0.6) : c.end + 0.6;
    if ($("#autoHi").checked && !c.text.includes("*")) {
      const ws = c.text.split(" "); let best = 0;
      ws.forEach((w, j) => { if (w.replace(/[^\p{L}]/gu, "").length > ws[best].replace(/[^\p{L}]/gu, "").length) best = j; });
      if (ws[best].replace(/[^\p{L}]/gu, "").length > 3) ws[best] = "*" + ws[best];
      c.text = ws.join(" ");
    }
  });
  return cues;
}

// ---------------------------------------------------------------- caption editor
function renderCues() {
  const box = $("#cues");
  if (!S.cues.length) { box.innerHTML = '<p class="hint">No captions yet.</p>'; return; }
  box.innerHTML = "";
  S.cues.forEach((c, i) => {
    const row = document.createElement("div"); row.className = "cue"; row.dataset.i = i;
    row.innerHTML = `<input type="number" step="0.1" value="${c.start.toFixed(1)}" aria-label="Start">
      <input type="number" step="0.1" value="${c.end.toFixed(1)}" aria-label="End"><input type="text" aria-label="Caption">
      <button aria-label="Delete">✕</button>`;
    const [a, b, t] = row.querySelectorAll("input"); t.value = c.text;
    a.oninput = () => { c.start = +a.value; delete c.words; draw(); }; b.oninput = () => { c.end = +b.value; delete c.words; draw(); };
    t.oninput = () => { c.text = t.value; delete c.words; draw(); };
    t.onfocus = () => { video.currentTime = c.start + 0.01; };
    row.querySelector("button").onclick = () => { S.cues.splice(i, 1); renderCues(); draw(); };
    box.append(row);
  });
}
let lastNow;
function markCurrent(cue) {
  const i = cue ? S.cues.indexOf(cue) : -1; if (i === lastNow) return; lastNow = i;
  document.querySelectorAll(".cue").forEach(r => r.classList.toggle("now", +r.dataset.i === i));
}
$("#addCue").onclick = () => {
  const t = video.currentTime || 0; S.cues.push({ start: t, end: t + 2, text: "naya *caption" });
  S.cues.sort((a, b) => a.start - b.start); renderCues(); draw();
};
$("#srt").onclick = () => {
  const ts = s => { const ms = Math.round(s * 1000); return new Date(ms).toISOString().slice(11, 23).replace(".", ","); };
  const text = S.cues.map((c, i) => `${i + 1}\n${ts(c.start)} --> ${ts(c.end)}\n${c.text.replace(/\*/g, "")}\n`).join("\n");
  save(new Blob([text], { type: "application/x-subrip" }), `${S.name}_captions.srt`);
};
function save(blob, name) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// ---------------------------------------------------------------- export
$("#export").onclick = async () => {
  if (S.exporting) return;
  ensureAudio(); await AC.resume();
  const mime = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"]
    .find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m));
  if (!mime) return alert("This browser cannot record video. Try Chrome, Edge or Safari 17+.");
  if (!S.loaded || trimEnd() <= trimStart()) return alert("Choose a valid video and trim range.");
  const scale = num("resolution") / 720;
  canvas.width = W * scale; canvas.height = H * scale; ctx.setTransform(scale,0,0,scale,0,0); draw();
  const stream = canvas.captureStream(30); dest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: scale > 1 ? 10_000_000 : 6_000_000, audioBitsPerSecond: 160_000 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const done = new Promise(r => rec.onstop = r);
  const t0 = trimStart(), t1 = trimEnd(), bar = $("#exportProgress");
  S.exporting = true; $("#export").disabled = true; $("#download").hidden = true;
  video.pause(); if (Math.abs(video.currentTime - t0) > 0.001) { await new Promise(r => { video.addEventListener("seeked", r, { once: true }); video.currentTime = t0; }); }
  rec.start(250); await video.play();
  await new Promise(resolve => {
    const tick = () => {
      draw(); progress(bar, (video.currentTime - t0) / (t1 - t0), `Exporting… ${fmt(video.currentTime - t0)} / ${fmt(t1 - t0)}`);
      if (video.currentTime >= t1 || video.ended) return resolve();
      requestAnimationFrame(tick);
    };
    tick();
  });
  video.pause(); rec.stop(); await done;
  S.exporting = false; $("#export").disabled = false; stream.getVideoTracks().forEach(t=>t.stop()); canvas.width=W; canvas.height=H; draw();
  const ext = mime.includes("mp4") ? "mp4" : "webm";
  const blob = new Blob(chunks, { type: mime.split(";")[0] });
  const link = $("#download"); link.href = URL.createObjectURL(blob); link.download = `${S.name}_shortsstudio.${ext}`;
  link.textContent = `⤓ Download ${ext.toUpperCase()} (${(blob.size / 1048576).toFixed(1)} MB)`; link.hidden = false;
  progress(bar, 1, "Export finished");
};

// ---------------------------------------------------------------- offline
const net = () => { const p = $("#offline"); p.textContent = navigator.onLine ? "Offline-ready" : "Offline mode"; p.classList.toggle("off", !navigator.onLine); };
addEventListener("online", net); addEventListener("offline", net); net();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
document.fonts?.load(FONT_CAP(54)).then(() => draw());
draw();

$("#reference").onchange = e => analyseReference(e.target.files[0]);
async function analyseReference(file) {
 if(!file)return;
 const status=$("#refStatus"), v=document.createElement("video"), url=URL.createObjectURL(file);
 v.muted=true; v.preload="auto"; v.src=url;
 try {
 await new Promise((resolve,reject)=>{v.onloadeddata=resolve;v.onerror=()=>reject(new Error("Unsupported video"));});
 if(!Number.isFinite(v.duration)||v.duration<=0)throw new Error("Invalid duration");
 const c=document.createElement("canvas");c.width=64;c.height=96;const x=c.getContext("2d",{willReadFrequently:true});
 let previous=null,cuts=0,brightness=0, motion=0,count=0;const step=Math.max(.5,v.duration/120);
 for(let t=0;t<v.duration;t+=step){
 if(Math.abs(v.currentTime-t)>.001)await new Promise((resolve,reject)=>{v.onseeked=resolve;v.onerror=reject;v.currentTime=t;});
 x.drawImage(v,0,0,64,96);const d=x.getImageData(0,0,64,96).data;let sum=0,delta=0;
 for(let i=0;i<d.length;i+=4){sum+=(d[i]+d[i+1]+d[i+2])/3;if(previous)delta+=(Math.abs(d[i]-previous[i])+Math.abs(d[i+1]-previous[i+1])+Math.abs(d[i+2]-previous[i+2]))/3;}
 brightness+=sum/(d.length/4);if(previous){const change=delta/(d.length/4);motion+=change;if(change>45)cuts++;}previous=d;count++;status.textContent="Analysing reference locally: "+Math.round(t/v.duration*100)+"%";
 }
 S.reference={duration:v.duration,width:v.videoWidth,height:v.videoHeight,brightness:Math.round(brightness/count),estimatedCuts:cuts,meanFrameChange:Math.round(motion/Math.max(1,count-1)),sampleInterval:step};
 status.textContent=JSON.stringify(S.reference,null,2);$("#applyReference").disabled=false;
 }catch(err){status.textContent="Analysis failed: "+err.message;}finally{v.removeAttribute("src");v.load();URL.revokeObjectURL(url);}
};
$("#applyReference").onclick=()=>{if(!S.reference)return;$("#layout").value=S.reference.height>S.reference.width?"fill":"card";$("#zoom").value=S.reference.meanFrameChange>20?3:7;$("#grade").value=S.reference.brightness<90?"none":"cinema";draw();};
$("#projectSave").onclick=()=>{const settings={};for(const id of ["layout","headline","credit","mark","style","wpc","size","pos","accent","zoom","grade","trimStart","trimEnd","musicVol","voiceVol","resolution"])settings[id]=val(id);save(new Blob([JSON.stringify({version:1,settings,cues:S.cues,reference:S.reference},null,2)],{type:"application/json"}),"shortsstudio-project.json");};

async function importVideoLink(inputId,statusId,isReference){
 const status=$("#"+statusId),button=$("#"+(isReference?"loadRefUrl":"loadSourceUrl"));
 button.disabled=true;
 try{
 const u=new URL(val(inputId).trim());if(!["https:","http:"].includes(u.protocol))throw new Error("Use an HTTP or HTTPS video URL.");
 const host=u.hostname.toLowerCase();
 if(host==="youtu.be"||host==="youtube.com"||host.endsWith(".youtube.com")){
 if(!isReference){$("#yt").value=u.href;await $("#yt").onchange();}
 const id=host==="youtu.be"?u.pathname.split("/")[1]:u.searchParams.get("v")||u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1];
 const frame=$("#"+(isReference?"refEmbed":"sourceEmbed"));
 if(id&&/^[\w-]{11}$/.test(id)){frame.src="https://www.youtube-nocookie.com/embed/"+id;frame.hidden=false;}
 status.textContent="YouTube link saved for preview"+(isReference?"":" and credit")+". To edit or analyse frames, upload an authorized video file (or direct media URL).";return;
 }
 status.textContent="Loading video from link…";
 const response=await fetch(u.href,{mode:"cors",credentials:"omit"});if(!response.ok)throw new Error("HTTP "+response.status);
 const blob=await response.blob();if(!blob.type.startsWith("video/"))throw new Error("Link must return a video file, not a webpage.");
 const file=new File([blob],u.pathname.split("/").pop()||"linked-video.mp4",{type:blob.type});
 if(isReference)await analyseReference(file);else loadFile(file);
 status.textContent="Video imported: "+file.name;
 }catch(err){status.textContent="Unable to import: "+err.message+". Try a direct video URL with CORS enabled or upload the file.";}finally{button.disabled=false;}
}
$("#loadSourceUrl").onclick=()=>importVideoLink("sourceUrl","sourceUrlStatus",false);
$("#loadRefUrl").onclick=()=>importVideoLink("refUrl","refUrlStatus",true);
