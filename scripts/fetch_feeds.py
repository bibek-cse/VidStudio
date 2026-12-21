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


def main():
    try:
        with open(OUT, encoding="utf-8") as f:
            data = json.load(f)
    except (FileNotFoundError, json.JSONDecodeError):
        data = {"videos": []}
    known = {v["id"]: v for v in data.get("videos", [])}

    ok = 0
    for ch in CHANNELS:
        try:
            for v in fetch(ch):
                old = known.get(v["id"], {})
                old.update(v)
                known[v["id"]] = old
            ok += 1
        except Exception as exc:  # keep going if one feed fails
            print(f"feed failed for {ch['handle']}: {exc}", file=sys.stderr)

    videos = sorted(known.values(), key=lambda v: v.get("published") or "", reverse=True)[:MAX_VIDEOS]
    out = {
        "updated": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "channels": {c["key"]: {"name": c["name"], "handle": c["handle"]} for c in CHANNELS},
        "videos": videos,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"{ok}/{len(CHANNELS)} feeds ok, {len(videos)} videos saved")
    if ok == 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
