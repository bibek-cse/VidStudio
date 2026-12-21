"""Render Radhe Vani Shorts (look lives in design.py).

  python tools/render.py --script phone_bachpan [--still 1,8] [--pace 3 --captions word --footage drawn]
  python tools/render.py --all
  python tools/render.py --clip clip.mp4 --head "Phone ya\\n*bachpan?" --srt cap.srt [--start S --dur D --credit @x]

Script mode: per caption line a stock clip (Pexels/Pixabay) or a drawn scene, optional ElevenLabs voice
(the line lasts as long as its voice), captions in the chosen style, music ducked under the voice,
loudness -14 LUFS. qa() then checks length, black/frozen picture, loudness and caption width.
--clip is only for footage you have the right to use (your own recording or written permission).
"""
import json, os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import design as D

FPS, W, H, PW, PH = D.FPS, D.W, D.H, D.PW, D.PH
DEFAULT_CFG = {"pace": 3.0, "captions": "word", "footage": "drawn", "music": 0.12, "voice": "off", "highlight": "box"}

def load_scripts():
    with open(os.path.join(D.REPO, "data", "scripts.json"), encoding="utf-8") as f: return json.load(f)

def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout
    return float(out.strip() or 0)

# ---------------------------------------------------------------- encoding
def encoder(out, dur, audio_args, afilter):
    return subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
        *audio_args, "-filter_complex", afilter, "-map", "0:v", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k", "-t", f"{dur:.2f}", "-movflags", "+faststart", out], stdin=subprocess.PIPE)

def finish(p, tmp, out):
    p.stdin.close()
    if p.wait() == 0: os.replace(tmp, out); print("ok", out); return True
    try: os.remove(tmp)
    except FileNotFoundError: pass
    return False

class ClipReader:
    """Streams frames of a clip scaled/cropped to the card, from a lively offset; holds the last frame at the end."""
    def __init__(self, path, dur, start=None):
        total = duration(path) or dur
        if start is None: start = max(0.0, min(total - dur - 0.2, total * 0.25))
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{start:.2f}", "-i", path, "-an",
            "-vf", f"scale={PW}:{PH}:force_original_aspect_ratio=increase,crop={PW}:{PH},fps={FPS}",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        self.last = np.zeros((PH, PW, 3), np.uint8)
    def frame(self):
        raw = self.p.stdout.read(PW * PH * 3)
        if len(raw) == PW * PH * 3: self.last = np.frombuffer(raw, np.uint8).reshape(PH, PW, 3)
        return self.last
    def close(self):
        self.p.stdout.close(); self.p.kill(); self.p.wait()

def punch(panel, k):
    """Slow push-in on real footage (k: 0..1 over the shot)."""
    z = 1 + 0.07 * k
    if z <= 1.002: return panel
    w, h = int(PW / z), int(PH / z); x, y = (PW - w) // 2, (PH - h) // 2
    return np.asarray(Image.fromarray(panel[y:y + h, x:x + w]).resize((PW, PH), Image.BILINEAR))

# ---------------------------------------------------------------- script mode
def plan(sc, cfg, work, log=print):
    import stock, voice
    segs, t, used = [], 0.0, set()
    visuals = sc.get("visuals") or [None] * len(sc["cues"])
    for i, (text, vis) in enumerate(zip(sc["cues"], visuals)):
        seg = {"text": text, "scene": sc["shots"][i % len(sc["shots"])], "clip": None, "voice": None, "source": None}
        dur = cfg["pace"]
        if cfg.get("voice") == "on" and voice.available():
            try:
                vp = os.path.join(work, f"v{i}.mp3"); vd = voice.tts(text, vp)
                seg["voice"] = vp; dur = max(dur, vd + 0.45)
            except Exception as exc: log(f"voice failed line {i}: {exc}")
        if cfg.get("footage") == "stock" and vis:
            log(f"line {i}: '{vis}'")
            got = stock.find_clip(vis, used, log)
            if got:
                seg["clip"], src = got; used.add(src["id"])
                seg["source"] = {k: src[k] for k in ("src", "id", "page", "by", "query", "score")}
        seg["start"], seg["end"] = t, t + dur; t += dur
        segs.append(seg)
    return segs, t

def layers(head, topic, style="box", credit=None):
    return [D.headline_layer(head, i / 10, style) for i in range(11)], D.chip_layer(topic), D.footer_layer(credit)

def audio_graph(segs, dur, music_level):
    """Music (looped) + voice lines at their start times, loudness-normalised."""
    inputs, filters, labels = ["-stream_loop", "-1", "-i", D.MUSIC], [], []
    mvol = music_level if any(s.get("voice") for s in segs) else 0.9
    filters.append(f"[1:a]atrim=0:{dur:.2f},volume={mvol},afade=t=in:d=0.6,afade=t=out:st={dur - 1.5:.2f}:d=1.5[m]")
    for n, s in enumerate([s for s in segs if s.get("voice")], start=2):
        inputs += ["-i", s["voice"]]; d = int((s["start"] + 0.15) * 1000)
        filters.append(f"[{n}:a]adelay={d}|{d},apad[v{n}]"); labels.append(f"[v{n}]")
    mix = f"[m]{''.join(labels)}amix=inputs={len(labels) + 1}:duration=first:normalize=0," if labels else "[m]"
    filters.append(mix + "loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    return inputs, ";".join(filters)

def frame_at(sc_segs, t, body, dur, lay, cfg, state):
    segs = sc_segs
    i = next((k for k, s in enumerate(segs) if s["start"] <= t < s["end"]), len(segs) - 1)
    s = segs[i]
    if i != state.get("cur"):
        if state.get("reader"): state["reader"].close(); state["reader"] = None
        if s["clip"]: state["reader"] = ClipReader(s["clip"], s["end"] - s["start"] + D.END)
        state["cur"] = i
    k = (t - s["start"]) / (s["end"] - s["start"])
    panel = punch(state["reader"].frame(), min(1, k)) if state.get("reader") else D.scene_image(s["scene"], t - s["start"], 11 + i)
    if t - s["start"] < 0.08 and i: panel = (panel * 0.6).astype(np.uint8)           # cut accent
    cap = (s["text"], t - s["start"], s["end"] - s["start"], cfg.get("captions", "word")) if t < body else None
    return D.compose(panel, t, dur, *lay, cap)

def render(sc, cfg, out_path, work=None, log=print, still=None):
    cfg = {**DEFAULT_CFG, **(cfg or {})}
    work = work or tempfile.mkdtemp(prefix="rv_")
    segs, body = plan(sc, cfg, work, log)
    dur = body + D.END
    lay = layers(sc["head"], sc.get("topic"), cfg.get("highlight", "box"))
    state = {}
    if still:
        for s_ in still:
            state.clear(); frame_at(segs, s_, body, dur, lay, cfg, state).save(f"{out_path[:-4]}_{s_:g}.jpg", quality=90)
        return segs, dur
    inputs, afilter = audio_graph(segs, dur, cfg.get("music", 0.12))
    tmp = out_path[:-4] + ".tmp.mp4"
    p = encoder(tmp, dur, inputs, afilter)
    for f in range(int(dur * FPS)):
        p.stdin.write(frame_at(segs, f / FPS, body, dur, lay, cfg, state).tobytes())
    if state.get("reader"): state["reader"].close()
    return (segs, dur) if finish(p, tmp, out_path) else (None, None)

# ---------------------------------------------------------------- QA ("would a viewer accept this?")
def caption_fits(text):
    for st, ws in D.caption_lines(text):
        f = D.CAP_ITAL(52) if st == "i" else D.CAP_BOLD(50)
        if D.text_w(f, " ".join(ws)) > D.CW - 40: return False
    return True

def qa(path, sc, expected):
    issues = [f"caption too wide: {c}" for c in sc["cues"] if not caption_fits(c)]
    got = duration(path)
    if abs(got - expected) > 0.6: issues.append(f"length {got:.1f}s, expected {expected:.1f}s")
    if not 12 <= got <= 60: issues.append(f"length {got:.1f}s outside 12-60 s")
    an = subprocess.run(["ffmpeg", "-v", "info", "-i", path, "-vf", "blackdetect=d=0.6:pix_th=0.08,freezedetect=n=0.002:d=2.5",
                         "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    if "black_start" in an: issues.append("black section")
    if "freeze_start" in an: issues.append("frozen picture")
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", an)
    lufs = float(m[-1]) if m else -70
    if not -18 <= lufs <= -10: issues.append(f"loudness {lufs:.1f} LUFS")
    return issues, {"lufs": lufs, "seconds": round(got, 2)}

# ---------------------------------------------------------------- clip mode (footage you have the right to use)
def parse_srt(path, start, dur):
    def ts(x):
        h, m, r = x.strip().split(":"); s_, ms_ = r.replace(".", ",").split(","); return int(h) * 3600 + int(m) * 60 + int(s_) + int(ms_) / 1000
    cues = []
    for block in open(path, encoding="utf-8-sig").read().strip().split("\n\n"):
        ls = [l for l in block.strip().splitlines() if l.strip()]
        tl = next((l for l in ls if "-->" in l), None)
        if not tl: continue
        a, b = [ts(x) - start for x in tl.split("-->")]
        txt = " ".join(ls[ls.index(tl) + 1:])
        if "|" not in txt and ("*" in txt or "~" in txt):
            parts = []
            for w_ in txt.split():
                if w_[0] in "*~" or not parts: parts.append(w_)
                else: parts[-1] += " " + w_
            txt = "|".join(parts)
        if b > 0 and a < dur: cues.append((max(0, a), min(dur, b), txt))
    return cues

def render_clip(clip, head, srt, start, dur, credit, out_path, topic=None, captions="word"):
    dur = min(dur or 60, duration(clip) - start, 60)
    total = dur + D.END
    cues = parse_srt(srt, start, dur) if srt else []
    lay = layers(head, topic, "box", credit)
    inputs = ["-ss", str(start), "-t", str(dur), "-i", clip, "-stream_loop", "-1", "-i", D.MUSIC]
    afilter = (f"[2:a]atrim=0:{total},volume=0.12,afade=t=in:d=1,afade=t=out:st={total - 1.5}:d=1.5[m];"
               f"[1:a]apad[v];[v][m]amix=inputs=2:duration=longest:normalize=0,atrim=0:{total},loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    tmp = out_path[:-4] + ".tmp.mp4"; p = encoder(tmp, total, inputs, afilter)
    reader = ClipReader(clip, dur, start)
    for f in range(int(total * FPS)):
        t = f / FPS
        panel = reader.frame() if t < dur else reader.last
        cap = next(((c, t - a, b - a, captions) for a, b, c in cues if a <= t < b), None)
        p.stdin.write(D.compose(panel, t, total, *lay, cap).tobytes())
    reader.close()
    return finish(p, tmp, out_path)

if __name__ == "__main__":
    a = sys.argv[1:]; opt = lambda k, d=None: a[a.index(k) + 1] if k in a else d
    out_dir = opt("--out", os.path.join(D.TOOLS, "out")); os.makedirs(out_dir, exist_ok=True)
    if "--clip" in a:
        render_clip(opt("--clip"), opt("--head", "Radhe *Radhe").replace("\\n", "\n"), opt("--srt"), float(opt("--start", 0)),
                    float(opt("--dur")) if opt("--dur") else None, opt("--credit"), os.path.join(out_dir, opt("--name", "clip_short") + ".mp4"),
                    opt("--topic"))
        sys.exit()
    scripts = {s["id"]: s for s in load_scripts()}
    ids = list(scripts) if "--all" in a else [opt("--script", next(iter(scripts)))]
    cfg = {k: (float(opt("--" + k)) if k in ("pace", "music") else opt("--" + k)) for k in DEFAULT_CFG if opt("--" + k)}
    still = [float(x) for x in opt("--still").split(",")] if "--still" in a else None
    for i in ids: render(scripts[i], cfg, os.path.join(out_dir, i + ".mp4"), still=still)
