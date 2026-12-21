"""Score published Shorts with real viewer data and update the bandit.

For every original uploaded to YouTube at least 72 h ago and not yet scored, read YouTube Analytics:
  averageViewPercentage (how much of the Short people watch; loops can exceed 100%) and likes/views.
reward = 0.8 * min(1, avgViewPct / 100) + 0.2 * min(1, likes/views / 0.05)
Needs the same OAuth refresh token as uploads, created with the extra scope
https://www.googleapis.com/auth/yt-analytics.readonly
"""
import datetime, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import policy

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INDEX = os.path.join(REPO, "data", "originals.json")

def reward(avg_pct, views, likes):
    return 0.8 * min(1.0, avg_pct / 100) + 0.2 * min(1.0, (likes / views) / 0.05 if views else 0)

def analytics_client():
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    creds = Credentials(None, refresh_token=os.environ["YT_REFRESH_TOKEN"], token_uri="https://oauth2.googleapis.com/token",
                        client_id=os.environ["YT_CLIENT_ID"], client_secret=os.environ["YT_CLIENT_SECRET"])
    return build("youtubeAnalytics", "v2", credentials=creds, cache_discovery=False)

def main(fetch=None):
    st = policy.load()
    try: items = json.load(open(INDEX, encoding="utf-8"))
    except FileNotFoundError: items = []
    due = [d for d in items if d.get("youtube") and d.get("cfg") and "reward" not in d
           and datetime.date.fromisoformat(d["date"]) <= datetime.date.today() - datetime.timedelta(days=3)]
    if not due:
        print("learn: nothing to score yet"); return
    if fetch is None:
        if not os.environ.get("YT_REFRESH_TOKEN"): print("learn: no YouTube credentials"); return
        yt = analytics_client()
        def fetch(d):
            r = yt.reports().query(ids="channel==MINE", startDate=d["date"], endDate=datetime.date.today().isoformat(),
                                   metrics="views,likes,averageViewPercentage", filters=f"video=={d['youtube']}").execute()
            row = (r.get("rows") or [[0, 0, 0]])[0]; return {"views": row[0], "likes": row[1], "avg_pct": row[2]}
    for d in due:
        try: m = fetch(d)
        except Exception as exc: print("learn: analytics failed", d["id"], exc); continue
        if m["views"] < 30: continue               # wait for enough viewers
        r = reward(m["avg_pct"], m["views"], m["likes"])
        policy.update(st, d["cfg"], r)
        d["reward"] = round(r, 3); d["stats"] = m
        st["history"].append({"id": d["id"], "cfg": d["cfg"], "reward": d["reward"], **m})
        print(f"learn: {d['id']} reward {r:.2f} from {m}")
    policy.save(st)
    json.dump(items, open(INDEX, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("learn: current best style", policy.best(st))

if __name__ == "__main__":
    main()
