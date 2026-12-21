"""Timeline renderer: one script + one style config -> finished Short, then automatic QA.

Per caption line: a matching stock clip (Pexels/Pixabay) or a drawn scene, an optional ElevenLabs
voice line (the line lasts as long as the voice needs), captions in the chosen style, music ducked
under the voice, loudness normalised to -14 LUFS. QA rejects black/frozen video, silence, wrong
length, or caption text that runs off the card, and the caller re-renders with safer settings.
"""
import os, re, subprocess, sys, tempfile
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_short as ms, stock, voice

FPS, PW, PH = ms.FPS, ms.PW, ms.PH

class ClipReader:
    """Streams frames of a stock clip, scaled/cropped to the card, from a lively offset."""
    def __init__(self, path, dur):
        total = voice.duration(path) or dur
        start = max(0.0, min(total - dur - 0.2, total * 0.25))
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{start:.2f}", "-i", path, "-an",
            "-vf", f"scale={PW}:{PH}:force_original_aspect_ratio=increase,crop={PW}:{PH},fps={FPS},eq=saturation=1.08:contrast=1.04",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        self.last = np.zeros((PH, PW, 3), np.uint8)
    def frame(self):
        raw = self.p.stdout.read(PW * PH * 3)
        if len(raw) == PW * PH * 3: self.last = np.frombuffer(raw, np.uint8).reshape(PH, PW, 3)
        return self.last
    def close(self):
        self.p.stdout.close(); self.p.kill(); self.p.wait()

def punch(panel, k):
    """Slow push-in (Ken Burns) on real footage: k 0..1 over the shot."""
    z = 1 + 0.07 * k
    if z <= 1.001: return panel
    w, h = int(PW / z), int(PH / z); x, y = (PW - w) // 2, (PH - h) // 2
    return np.asarray(Image.fromarray(panel[y:y + h, x:x + w]).resize((PW, PH), Image.BILINEAR))

def plan(sc, cfg, work, log=print):
    """Build the timeline: [{start, end, text, clip, scene, voice}]"""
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

def render(sc, cfg, out_path, work=None, log=print):
    work = work or tempfile.mkdtemp(prefix="rv_")
    segs, body = plan(sc, cfg, work, log)
    dur = body + ms.END
    style = cfg.get("highlight", "box")
    heads = [ms.headline_layer(sc["head"], i / 10, style) for i in range(11)]
    chip, footer = ms.chip_layer(sc.get("topic")), ms.footer_layer()
    # ----- audio: voice lines at their start times, music ducked underneath, loudness-normalised
    inputs, filters, labels = ["-stream_loop", "-1", "-i", ms.MUSIC], [], []
    has_voice = any(s["voice"] for s in segs)
    mvol = cfg.get("music", 0.12) if has_voice else 0.9
    filters.append(f"[1:a]atrim=0:{dur:.2f},volume={mvol},afade=t=in:d=0.6,afade=t=out:st={dur - 1.5:.2f}:d=1.5[m]")
    n = 2
    for s in segs:
        if s["voice"]:
            inputs += ["-i", s["voice"]]
            ms_ = int((s["start"] + 0.15) * 1000)
            filters.append(f"[{n}:a]adelay={ms_}|{ms_},apad[v{n}]"); labels.append(f"[v{n}]"); n += 1
    if labels:
        filters.append(f"[m]{''.join(labels)}amix=inputs={len(labels) + 1}:duration=first:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    else:
        filters.append("[m]loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    tmp = out_path[:-4] + ".tmp.mp4"
    p = ms.encoder(tmp, dur, inputs, ";".join(filters))
    reader, cur = None, -1
    for f in range(int(dur * FPS)):
        t = f / FPS
        i = next((k for k, s in enumerate(segs) if s["start"] <= t < s["end"]), None)
        if i is None:                         # end card: hold the last shot
            i = len(segs) - 1
        s = segs[i]
        if i != cur:
            if reader: reader.close(); reader = None
            if s["clip"]: reader = ClipReader(s["clip"], s["end"] - s["start"] + ms.END)
            cur = i
        k = (t - s["start"]) / (s["end"] - s["start"])
        if reader: panel = punch(reader.frame(), min(1, k))
        else: panel = ms.scene_image(s["scene"], t - s["start"], 11 + i)
        if t - s["start"] < 0.08 and i: panel = (panel * 0.6).astype(np.uint8)          # cut accent
        cap = (s["text"], t - s["start"], s["end"] - s["start"], cfg.get("captions", "word")) if t < body else None
        p.stdin.write(ms.compose(panel, t, dur, heads, chip, footer, cap).tobytes())
    if reader: reader.close()
    ok = ms.finish(p, tmp, out_path)
    return (segs, dur) if ok else (None, None)

# ---------------------------------------------------------------- QA ("would a person accept this?")
def caption_fits(text):
    """Every caption line must fit inside the card with margin."""
    for st, ws in ms.caption_lines(text):
        f = ms.CAP_ITAL(52) if st == "i" else ms.CAP_BOLD(50)
        if ms.text_w(f, " ".join(ws)) > ms.CW - 40: return False
    return True

def qa(path, sc, expected):
    issues = []
    for c in sc["cues"]:
        if not caption_fits(c): issues.append(f"caption too wide: {c}")
    probe = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True)
    got = float(probe.stdout.strip() or 0)
    if abs(got - expected) > 0.6: issues.append(f"length {got:.1f}s, expected {expected:.1f}s")
    if not 12 <= got <= 60: issues.append(f"length {got:.1f}s outside 12–60 s")
    an = subprocess.run(["ffmpeg", "-v", "info", "-i", path, "-vf", "blackdetect=d=0.6:pix_th=0.08,freezedetect=n=0.002:d=2.5",
                         "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    if "black_start" in an: issues.append("black section")
    if "freeze_start" in an: issues.append("frozen picture")
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", an)
    lufs = float(m[-1]) if m else -70
    if not -18 <= lufs <= -10: issues.append(f"loudness {lufs:.1f} LUFS")
    return issues, {"lufs": lufs, "seconds": round(got, 2)}
