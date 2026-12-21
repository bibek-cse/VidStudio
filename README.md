<p align="center"><img src="icons/icon-192.png" width="96" alt=""></p>
<h1 align="center">Radhe Vani · Reels 🙏</h1>
<p align="center"><b>सुनो · समझो · अपनाओ</b><br>Premanand Ji Maharaj satsang as a swipeable reel feed, updated every hour.</p>
<p align="center"><a href="https://bibek-cse.github.io/RadheVani/"><b>Open the app</b></a> ·
<a href="https://www.youtube.com/@12bibekdas">@12bibekdas</a> · Credit: <a href="https://www.youtube.com/@BhajanMarg">@BhajanMarg</a></p>

## What you see
- **For You / Originals / Shorts / Satsang** tabs, vertical swipe, one video per screen.
- Original videos play in **YouTube's own player** (Shorts loop; long satsangs play the first 60 s).
- On top of each video the app **recreates the reel look**: a bold caption hook with one word in yellow,
  a **🎥 Credit: @BhajanMarg** tag, topic hashtags, and a Like / Share / Credit / YouTube / Follow rail.
- **♪ button** fades in Radhe Vani's own instrumental quietly under the satsang (in-app only).
- Installable as an app (PWA).

## Automation
`.github/workflows/update.yml` runs every hour:
1. `scripts/fetch_feeds.py` reads the YouTube feeds (all uploads, Shorts and long videos) of the channels in `CHANNELS`.
2. Each video gets topic tags and an **automatic caption hook** (shortened title, emphasis word, topic emoji).
3. Hand-written Hinglish hooks in `data/hooks.json` (`"videoId": "Phone ya *bachpan?"`) override the automatic ones.
4. The result is committed to `data/videos.json` and GitHub Pages redeploys.

## Files
```
index.html  style.css  app.js   reel app
sw.js  manifest.json  icons/    install + offline shell
evening.mp3                     original instrumental
data/videos.json  data/hooks.json
scripts/fetch_feeds.py  .github/workflows/update.yml
```

## Daily original Shorts (automated)
`.github/workflows/daily-short.yml` runs every morning (06:41 IST):
1. `tools/daily.py` takes the next unused script from `data/scripts.json` (headline, title, topic, 8 caption lines, shots).
2. `tools/make_short.py` renders a 26-second 720×1280 Short in the modern Jaspal-style template:
   blurred colour backdrop, rounded glowing footage card, yellow highlighter headline, word-by-word Hinglish captions on the
   lower-middle of the footage, cut every 2.4 s, progress bar, topic chip, "Follow @12bibekdas" end card, own instrumental.
3. The video is saved in `originals/`, listed in `data/originals.json`, and shown in the app's **Originals** tab and For You feed (newest 30 kept).
4. **Optional YouTube upload:** add repo secrets `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` (OAuth for @12bibekdas,
   scope `youtube.upload`). Uploads are **private** until you set the repo variable `YT_PRIVACY` to `public`.

Add more scripts to `data/scripts.json` to keep it going. In captions `|*text` starts a yellow line and `|~text` an italic line;
in headlines `*word` starts the highlighter. Run locally: `pip install pillow numpy cairocffi` (plus ffmpeg), then
`python tools/make_short.py --script phone_bachpan --still 1,8` for previews or `--all` to render everything.

`--clip clip.mp4 --head "..." --srt captions.srt` puts the same design on real footage. Use it only with footage you have the right to use.

## YouTube search discovery (optional)
Add a repo secret `YT_API_KEY` (YouTube Data API v3). Every 6 hours the feed job searches the queries in `data/search.json`
(Premanand Ji Maharaj shorts, positive-mindset shorts) for recent embeddable Shorts with 50k+ views, skips rumour/health/news titles,
and adds them to the feed as YouTube embeds **credited to their own uploader**. Edit `data/search.json` to change queries or skip channels.

## Rights
Independent fan page, not official. Videos are not downloaded or re-hosted; they stream from YouTube with credit to Bhajan Marg, who keep all rights.
