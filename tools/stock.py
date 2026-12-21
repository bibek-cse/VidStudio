"""Free stock footage for each caption line: Pexels first, then Pixabay.

Keys (repo secrets): PEXELS_API_KEY, PIXABAY_API_KEY. Both licences allow free use in videos
without attribution; we still list sources in data/originals.json.
Every candidate clip is checked before use: too dark, too static, or too short clips are rejected.
"""
import hashlib, json, os, subprocess, urllib.parse, urllib.request
import numpy as np

CACHE = os.environ.get("STOCK_CACHE", os.path.join(os.path.dirname(os.path.abspath(__file__)), "cache"))
UA = {"User-Agent": "RadheVani/1.0 (github.com/bibek-cse/RadheVani)"}

def _get(url, headers=None):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=40) as r:
        return r.read()

def search_pexels(q, n=8):
    key = os.environ.get("PEXELS_API_KEY")
    if not key: return []
    url = "https://api.pexels.com/videos/search?" + urllib.parse.urlencode({"query": q, "per_page": n, "orientation": "landscape", "size": "medium"})
    out = []
    for v in json.loads(_get(url, {"Authorization": key})).get("videos", []):
        files = sorted([f for f in v["video_files"] if f.get("width") and 640 <= f["width"] <= 1920 and f.get("file_type") == "video/mp4"],
                       key=lambda f: abs(f["width"] - 1280))
        if files and v.get("duration", 0) >= 3:
            out.append({"src": "pexels", "id": f"px{v['id']}", "url": files[0]["link"], "page": v["url"], "by": v["user"]["name"], "dur": v["duration"]})
    return out

def search_pixabay(q, n=8):
    key = os.environ.get("PIXABAY_API_KEY")
    if not key: return []
    url = "https://pixabay.com/api/videos/?" + urllib.parse.urlencode({"key": key, "q": q, "per_page": max(3, n), "safesearch": "true"})
    out = []
    for v in json.loads(_get(url)).get("hits", []):
        f = v["videos"].get("medium") or v["videos"].get("small")
        if f and f.get("url") and v.get("duration", 0) >= 3:
            out.append({"src": "pixabay", "id": f"pb{v['id']}", "url": f["url"], "page": v["pageURL"], "by": v["user"], "dur": v["duration"]})
    return out

def download(c):
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, hashlib.md5(c["url"].encode()).hexdigest() + ".mp4")
    if not os.path.exists(path):
        data = _get(c["url"])
        with open(path + ".part", "wb") as f: f.write(data)
        os.replace(path + ".part", path)
    return path

def sample_frames(path, n=6, w=96, h=72):
    out = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps=2,scale={w}:{h}", "-frames:v", str(n),
                          "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
    k = len(out) // (w * h)
    return np.frombuffer(out[:k * w * h], np.uint8).reshape(k, h, w).astype(np.float32) if k else None

def judge(path):
    """Return (ok, reason, score). Rejects dark, washed-out, static or broken clips."""
    f = sample_frames(path)
    if f is None or len(f) < 3: return False, "unreadable", 0
    luma, contrast = f.mean(), f.std(axis=(1, 2)).mean()
    motion = np.abs(np.diff(f, axis=0)).mean()
    if luma < 35: return False, f"too dark ({luma:.0f})", 0
    if luma > 225: return False, f"washed out ({luma:.0f})", 0
    if contrast < 18: return False, f"flat ({contrast:.0f})", 0
    if motion < 0.6: return False, f"static ({motion:.2f})", 0
    if motion > 40: return False, f"too shaky ({motion:.0f})", 0
    score = min(1, contrast / 60) * 0.5 + min(1, motion / 8) * 0.5     # some movement, good contrast
    return True, "ok", round(float(score), 3)

def find_clip(query, used=(), log=print):
    """Best passing clip for one caption line, or None (caller falls back to a drawn scene)."""
    cands = []
    for fn in (search_pexels, search_pixabay):
        try: cands += fn(query)
        except Exception as exc: log(f"  {fn.__name__} failed: {exc}")
        if len(cands) >= 6: break
    best = None
    for c in cands:
        if c["id"] in used: continue
        try: path = download(c)
        except Exception as exc: log(f"  download failed {c['id']}: {exc}"); continue
        ok, why, score = judge(path)
        log(f"  {c['id']:>12} {why:<18} {score}")
        if ok and (best is None or score > best[1]["score"]):
            best = (path, {**c, "score": score, "query": query})
            if score > 0.8: break
    return best
