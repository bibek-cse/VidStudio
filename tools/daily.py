"""Daily Radhe Vani original: render the next unused script from data/scripts.json,
publish it in the app (originals/ + data/originals.json) and, if YouTube secrets are
set, upload it to the channel (private by default, for review).

Run by .github/workflows/daily-short.yml. Add new scripts to data/scripts.json to keep it going.
"""
import json, os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_short as ms

REPO = ms.REPO
OUT_DIR = os.path.join(REPO, "originals")
INDEX = os.path.join(REPO, "data", "originals.json")
KEEP = 30  # keep the newest 30 videos in the repo

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    try:
        done = json.load(open(INDEX, encoding="utf-8"))
    except (FileNotFoundError, json.JSONDecodeError):
        done = []
    used = {d["id"] for d in done}
    todo = [s for s in ms.load_scripts() if s["id"] not in used]
    want = os.environ.get("SCRIPT_ID")
    if want: todo = [s for s in ms.load_scripts() if s["id"] == want]
    if not todo:
        print("All scripts are published. Add new ones to data/scripts.json."); return
    sc = todo[0]
    path = ms.render_script(sc, OUT_DIR)
    if not path: sys.exit("render failed")
    entry = {"id": sc["id"], "title": sc["title"], "head": sc["head"], "topic": sc.get("topic"),
             "file": "originals/" + os.path.basename(path), "date": datetime.date.today().isoformat()}
    if os.environ.get("YT_REFRESH_TOKEN"):
        try:
            import upload_youtube
            entry["youtube"] = upload_youtube.upload(path, sc)
        except Exception as exc:  # keep the app update even if upload fails
            print("YouTube upload failed:", exc)
    done = [d for d in done if d["id"] != sc["id"]] + [entry]
    for old in done[:-KEEP]:
        try: os.remove(os.path.join(REPO, old["file"]))
        except FileNotFoundError: pass
    done = done[-KEEP:]
    json.dump(done, open(INDEX, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("published", entry)

if __name__ == "__main__":
    main()
