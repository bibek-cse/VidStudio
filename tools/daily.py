"""Daily Radhe Vani original (run by .github/workflows/daily-short.yml).

1. learn.py scores older Shorts with YouTube viewer data and updates the bandit (data/learning.json).
2. The bandit picks today's style; render.py renders the next unused script.
3. Automatic QA; on failure re-render with the safest settings.
4. The video is attached to the GitHub Release "shorts" (keeps git history small) and listed in
   data/originals.json for the app; with YouTube secrets it is also uploaded (private by default).
"""
import datetime, json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render as R, policy, learn, voice

REPO = R.D.REPO
OUT_DIR = os.path.join(REPO, "originals")
INDEX = os.path.join(REPO, "data", "originals.json")
KEEP = 30
GH_REPO = os.environ.get("GITHUB_REPOSITORY")       # set on GitHub Actions
RELEASE = "shorts"

def gh(*args):
    return subprocess.run(["gh", *args, "--repo", GH_REPO], capture_output=True, text=True)

def publish_file(path):
    """Upload to the release and return the URL the app plays; locally keep the file path."""
    if not GH_REPO: return os.path.relpath(path, REPO)
    if gh("release", "view", RELEASE).returncode:
        gh("release", "create", RELEASE, "--title", "Radhe Vani Shorts", "--notes", "Daily original Shorts (auto-updated).")
    r = gh("release", "upload", RELEASE, path, "--clobber")
    if r.returncode: raise RuntimeError(r.stderr)
    return f"https://github.com/{GH_REPO}/releases/download/{RELEASE}/{os.path.basename(path)}"

def unpublish(entry):
    f = entry.get("file", "")
    if f.startswith("http") and GH_REPO: gh("release", "delete-asset", RELEASE, os.path.basename(f), "--yes")
    else:
        try: os.remove(os.path.join(REPO, f))
        except FileNotFoundError: pass

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    try: learn.main()
    except Exception as exc: print("learn step failed:", exc)
    try: done = json.load(open(INDEX, encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError): done = []
    if GH_REPO:   # one-time move of videos that were committed to git into the release
        for d in done:
            local = os.path.join(REPO, d.get("file", ""))
            if not d.get("file", "").startswith("http") and os.path.isfile(local):
                d["file"] = publish_file(local); print("moved to release:", d["id"])
    scripts = R.load_scripts(); used = {d["id"] for d in done}
    want = os.environ.get("SCRIPT_ID")
    todo = [s for s in scripts if s["id"] == want] if want else [s for s in scripts if s["id"] not in used]
    if not todo:
        print("All scripts are published. Add new ones to data/scripts.json."); return
    sc = todo[0]
    allowed = {"voice": ["on", "off"] if voice.available() else ["off"],
               "footage": ["stock", "drawn"] if (os.environ.get("PEXELS_API_KEY") or os.environ.get("PIXABAY_API_KEY")) else ["drawn"]}
    cfg = policy.sample(policy.load(), allowed)
    print("style:", cfg)
    out = os.path.join(OUT_DIR, sc["id"] + ".mp4")
    segs, dur = R.render(sc, cfg, out)
    issues, metrics = R.qa(out, sc, dur) if segs else (["render failed"], {})
    if issues:
        print("QA failed:", issues, "- re-rendering with safe settings")
        cfg = {**cfg, "footage": "drawn", "voice": "off", "pace": 3.0}
        segs, dur = R.render(sc, cfg, out)
        issues, metrics = R.qa(out, sc, dur) if segs else (["render failed"], {})
        if issues: sys.exit(f"QA failed twice: {issues}")
    entry = {"id": sc["id"], "title": sc["title"], "head": sc["head"], "topic": sc.get("topic"),
             "file": publish_file(out), "date": datetime.date.today().isoformat(),
             "cfg": cfg, "qa": metrics, "sources": [s["source"] for s in segs if s.get("source")]}
    if any(s.get("voice") for s in segs): entry["voice"] = "ElevenLabs"
    if os.environ.get("YT_REFRESH_TOKEN"):
        try:
            import upload_youtube
            entry["youtube"] = upload_youtube.upload(out, sc, entry)
        except Exception as exc:
            print("YouTube upload failed:", exc)
    done = [d for d in done if d["id"] != sc["id"]] + [entry]
    for old in done[:-KEEP]: unpublish(old)
    json.dump(done[-KEEP:], open(INDEX, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("published", {k: entry[k] for k in ("id", "file", "cfg", "qa")})

if __name__ == "__main__":
    main()
