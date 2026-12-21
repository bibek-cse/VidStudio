"""Daily Radhe Vani original.

1. learn.py scores older Shorts with YouTube viewer data and updates the bandit (data/learning.json).
2. The bandit picks today's style (pace, captions, footage, music, voice, highlight).
3. pipeline.py renders the next unused script with stock footage + voice where available.
4. Automatic QA; if it fails, re-render with the safest settings (drawn scenes, no voice).
5. Publish in the app (originals/ + data/originals.json) and, with YouTube secrets, upload (private by default).
"""
import datetime, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_short as ms, pipeline, policy, learn, voice

REPO = ms.REPO
OUT_DIR = os.path.join(REPO, "originals")
INDEX = os.path.join(REPO, "data", "originals.json")
KEEP = 30

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    try: learn.main()
    except Exception as exc: print("learn step failed:", exc)
    try: done = json.load(open(INDEX, encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError): done = []
    scripts = ms.load_scripts(); used = {d["id"] for d in done}
    want = os.environ.get("SCRIPT_ID")
    todo = [s for s in scripts if s["id"] == want] if want else [s for s in scripts if s["id"] not in used]
    if not todo:
        print("All scripts are published. Add new ones to data/scripts.json."); return
    sc = todo[0]
    st = policy.load()
    allowed = {"voice": ["on", "off"] if voice.available() else ["off"],
               "footage": ["stock", "drawn"] if (os.environ.get("PEXELS_API_KEY") or os.environ.get("PIXABAY_API_KEY")) else ["drawn"]}
    cfg = policy.sample(st, allowed)
    print("style:", cfg)
    out = os.path.join(OUT_DIR, sc["id"] + ".mp4")
    segs, dur = pipeline.render(sc, cfg, out)
    issues, metrics = pipeline.qa(out, sc, dur) if segs else (["render failed"], {})
    if issues:
        print("QA failed:", issues, "— re-rendering with safe settings")
        cfg = {**cfg, "footage": "drawn", "voice": "off", "pace": 3.0}
        segs, dur = pipeline.render(sc, cfg, out)
        issues, metrics = pipeline.qa(out, sc, dur) if segs else (["render failed"], {})
        if issues: sys.exit(f"QA failed twice: {issues}")
    entry = {"id": sc["id"], "title": sc["title"], "head": sc["head"], "topic": sc.get("topic"),
             "file": "originals/" + os.path.basename(out), "date": datetime.date.today().isoformat(),
             "cfg": cfg, "qa": metrics, "sources": [s["source"] for s in segs if s.get("source")]}
    if any(s.get("voice") for s in segs): entry["voice"] = "ElevenLabs"
    if os.environ.get("YT_REFRESH_TOKEN"):
        try:
            import upload_youtube
            entry["youtube"] = upload_youtube.upload(out, sc, entry)
        except Exception as exc:
            print("YouTube upload failed:", exc)
    done = [d for d in done if d["id"] != sc["id"]] + [entry]
    for old in done[:-KEEP]:
        try: os.remove(os.path.join(REPO, old["file"]))
        except FileNotFoundError: pass
    json.dump(done[-KEEP:], open(INDEX, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("published", {k: entry[k] for k in ("id", "cfg", "qa")})

if __name__ == "__main__":
    main()
