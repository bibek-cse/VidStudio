"""Fetch the latest videos from YouTube RSS feeds and merge them into data/videos.json.

Runs in GitHub Actions on a schedule. Each run adds new videos and refreshes
titles/view counts of known ones, so the library grows over time.
"""
import json
import os
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "videos.json")
MAX_VIDEOS = 600

CHANNELS = [
    {"key": "me", "name": "Bibek Das", "handle": "@12bibekdas", "id": "UCLsFLEuXE5S1kG1tYls9X9g"},
    {"key": "bm", "name": "Bhajan Marg (Official)", "handle": "@BhajanMarg", "id": "UCEk1jBxAl6fe-_G37G7huQA"},
]

NS = {
    "a": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}

TOPICS = {
    "naam": ["नाम", "जप", "राधा", "naam", "jap", "radha", "kirtan", "कीर्तन"],
    "parents": ["माता", "पिता", "माँ", "मां", "parents", "mother", "father", "बेटा", "बेटी", "परिवार", "family"],
    "anger": ["क्रोध", "गुस्सा", "anger", "अहंकार", "ego"],
    "love": ["प्रेम", "प्यार", "love", "विवाह", "शादी", "पति", "पत्नी", "marriage", "relationship"],
    "youth": ["युवा", "student", "पढ़ाई", "career", "नौकरी", "job", "exam", "परीक्षा", "बच्च", "मोबाइल", "youth"],
    "mind": ["मन", "mind", "depression", "तनाव", "stress", "चिंता", "डर", "fear", "दुख", "दुःख", "अकेला", "निराश", "परिस्थिति"],
    "karma": ["कर्म", "पाप", "पुण्य", "karma", "भाग्य", "प्रारब्ध", "destiny", "गलती", "झूठ", "दोष"],
    "bhakti": ["भक्ति", "भगवान", "ईश्वर", "प्रभु", "कृष्ण", "krishna", "वृंदावन", "vrindavan", "god", "संत", "शरण"],
}


# ---------- automatic reel hooks ----------
HOOKS_FILE = os.path.join(ROOT, "data", "hooks.json")   # hand-written overrides (Hinglish)
EMPH = ["नाम", "जप", "राधा", "भक्ति", "भगवान", "प्रभु", "मन", "प्रेम", "सच्चा", "सच्चे", "माता", "पिता", "कर्म", "क्रोध",
        "सुख", "दुख", "दुःख", "शांति", "भाग्य", "पाप", "जीवन", "सत्य", "संत", "शरण", "बचपन", "झूठ", "अमीर", "गलती", "निराश"]
EMOJI = {"naam": "📿", "bhakti": "🙏", "mind": "🧠", "parents": "❤️", "love": "❤️", "youth": "📱", "anger": "🔥", "karma": "⚖️"}


def clean_title(title):
    t = re.sub(r"#\S+", " ", title)
    t = re.sub(r"\|?\s*Bhajan\s*Marg\s*$", " ", t, flags=re.I)
    t = re.sub(r"/?\s*Shri Hit Premanand.*$", " ", t, flags=re.I)
    return re.sub(r"\s+", " ", t).strip(" |-/")


def auto_hook(title, topics):
    t = clean_title(title) or title
    m = re.match(r"#(\d+)\b.*Ekantik", title, flags=re.I) or re.search(r"Ekantik Vartalaap\D{0,4}(\d+)", t, flags=re.I)
    if m:
        return f"Ekantik Vartalaap *{m.group(1)} 🙏"
    words = t.split()
    if len(words) > 8:  # cut at the first natural break, else keep 7 words
        cut = next((i + 1 for i, w in enumerate(words[:9]) if w[-1:] in "?!।|" or (w[-1:] == "," and i >= 5)), None)
        words = words[:cut] if cut and cut >= 3 else words[:7] + ["…"]
    bare = [re.sub(r"[^\w\u0900-\u097F]", "", w) for w in words]
    idx = next((i for i, b in enumerate(bare) if any(b.startswith(e) for e in EMPH)), None)
    if idx is None:
        idx = max(range(len(bare)), key=lambda i: len(bare[i])) if bare else 0
    words[idx] = "*" + words[idx]
    emoji = EMOJI.get(topics[0], "✨") if topics else "✨"
    hook = " ".join(words)
    return hook if re.search(r"[\U0001F300-\U0001FAFF]", hook) else f"{hook} {emoji}"


def clean_for_tags(title):
    t = re.sub(r"#\S+", " ", title)
    t = re.sub(r"bhajan\s*marg", " ", t, flags=re.I)
    return t.lower()


def tag(title):
    t = clean_for_tags(title)
    return [k for k, words in TOPICS.items() if any(w.lower() in t for w in words)]


def feed_urls(channel):
    tail = channel["id"][2:]
    base = "https://www.youtube.com/feeds/videos.xml"
    return [
        (f"{base}?channel_id={channel['id']}", None),
        (f"{base}?playlist_id=UUSH{tail}", True),   # Shorts
        (f"{base}?playlist_id=UULF{tail}", False),  # long videos
    ]


def fetch(channel):
    items = {}
    for url, is_short in feed_urls(channel):
        try:
            for v in fetch_one(channel, url, is_short):
                items[v["id"]] = v
        except Exception as exc:
            print(f"  skip {url}: {exc}", file=sys.stderr)
    if not items:
        raise RuntimeError("no feed reachable")
    return list(items.values())


def fetch_one(channel, url, is_short):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 RadheVaniBot"})
    with urllib.request.urlopen(req, timeout=30) as r:
        root = ET.fromstring(r.read())
    items = []
    for e in root.findall("a:entry", NS):
        vid = e.findtext("yt:videoId", namespaces=NS)
        title = (e.findtext("a:title", namespaces=NS) or "").strip()
        link_el = e.find("a:link[@rel='alternate']", NS)
        link = link_el.get("href") if link_el is not None else f"https://www.youtube.com/watch?v={vid}"
        stats = e.find("media:group/media:community/media:statistics", NS)
        views = int(stats.get("views", 0)) if stats is not None else 0
        items.append({
            "id": vid,
            "title": title,
            "published": e.findtext("a:published", namespaces=NS),
            "short": is_short if is_short is not None else "/shorts/" in link,
            "link": link,
            "views": views,
            "src": channel["key"],
            "topics": tag(title),
        })
    return items


# ---------- optional YouTube search discovery (needs repo secret YT_API_KEY) ----------
SEARCH_FILE = os.path.join(ROOT, "data", "search.json")
BLOCK = ["health", "hospital", "kidney", "dialysis", "death", "died", "breaking", "news", "तबीयत", "निधन", "अस्पताल",
         "मौत", "खबर", "ai voice", "deepfake", "viral video", "exposed", "fake"]


def api(path, **params):
    from urllib.parse import urlencode
    params["key"] = os.environ["YT_API_KEY"]
    with urllib.request.urlopen(f"https://www.googleapis.com/youtube/v3/{path}?{urlencode(params)}", timeout=30) as r:
        return json.loads(r.read())


def search_videos():
    """Every 6 hours: search the queries in data/search.json for recent popular Shorts.
    Results are shown as YouTube embeds credited to their own uploader."""
    if not os.environ.get("YT_API_KEY") or datetime.now(timezone.utc).hour % 6:
        return []
    cfg = json.load(open(SEARCH_FILE, encoding="utf-8"))
    since = datetime.fromtimestamp(datetime.now(timezone.utc).timestamp() - cfg.get("days", 21) * 86400, timezone.utc)
    ids, meta = [], {}
    for q in cfg["queries"]:
        res = api("search", part="snippet", q=q, type="video", videoDuration="short", order="viewCount", maxResults=15,
                  relevanceLanguage="hi", regionCode="IN", safeSearch="strict", publishedAfter=since.strftime("%Y-%m-%dT%H:%M:%SZ"))
        for it in res.get("items", []):
            vid, sn = it["id"]["videoId"], it["snippet"]
            text = (sn["title"] + " " + sn.get("description", "")).lower()
            if vid in meta or any(b in text for b in BLOCK) or sn["channelId"] in cfg.get("skip_channels", []):
                continue
            meta[vid] = sn; ids.append(vid)
    if not ids:
        return []
    stats = {}
    for i in range(0, len(ids), 50):
        for it in api("videos", part="statistics,status", id=",".join(ids[i:i + 50])).get("items", []):
            if it["status"].get("embeddable"):
                stats[it["id"]] = int(it["statistics"].get("viewCount", 0))
    out = []
    for vid in ids:
        if vid not in stats or stats[vid] < cfg.get("min_views", 50000):
            continue
        sn = meta[vid]
        out.append({"id": vid, "title": sn["title"], "published": sn["publishedAt"], "short": True,
                    "link": f"https://www.youtube.com/shorts/{vid}", "views": stats[vid], "src": "search",
                    "channel": sn["channelTitle"], "channelUrl": f"https://www.youtube.com/channel/{sn['channelId']}"})
    print(f"search: {len(out)} videos")
    return out


def _safe_fetch(ch):
    try: return fetch(ch)
    except Exception as exc:  # keep going if one feed fails
        print(f"feed failed for {ch['handle']}: {exc}", file=sys.stderr); return None


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        data = {"videos": []}
    known = {v["id"]: v for v in data.get("videos", [])}
    try:
        with open(HOOKS_FILE, encoding="utf-8") as f:
            overrides = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        overrides = {}

    from concurrent.futures import ThreadPoolExecutor
    ok = 0
    with ThreadPoolExecutor(max_workers=len(CHANNELS)) as pool:
        results = list(pool.map(lambda ch: (ch, _safe_fetch(ch)), CHANNELS))
    for ch, vids in results:
        if vids is None: continue
        ok += 1
        for v in vids:
            old = known.get(v["id"], {}); old.update(v); known[v["id"]] = old

    try:
        for v in search_videos():
            if known.get(v["id"], {}).get("src") in ("me", "bm"):
                continue          # already known from an official feed
            old = known.get(v["id"], {}); old.update(v); known[v["id"]] = old
    except Exception as exc:
        print(f"search failed: {exc}", file=sys.stderr)

    for v in known.values():
        v["topics"] = tag(v["title"])
        v["hook"] = overrides.get(v["id"]) or auto_hook(v["title"], v["topics"])
    videos = sorted(known.values(), key=lambda v: v.get("published") or "", reverse=True)[:MAX_VIDEOS]
    out = {
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "channels": {**{c["key"]: {"name": c["name"], "handle": c["handle"]} for c in CHANNELS},
                     "search": {"name": "YouTube search", "handle": ""}},
        "videos": videos,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    if videos == data.get("videos") and out["channels"] == data.get("channels"):
        print(f"{ok}/{len(CHANNELS)} feeds ok, no changes")       # don't rewrite: avoids an empty commit + site rebuild
    else:
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump(out, f, ensure_ascii=False, indent=1)
        print(f"{ok}/{len(CHANNELS)} feeds ok, {len(videos)} videos saved")
    if ok == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
