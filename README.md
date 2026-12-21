<p align="center"><img src="icons/icon-192.png" width="96" alt=""></p>
<h1 align="center">Radhe Vani · Reels 🙏</h1>
<p align="center"><b>सुनो · समझो · अपनाओ</b><br>Premanand Ji Maharaj satsang as a swipeable reel feed, updated every hour.</p>
<p align="center"><a href="https://bibek-cse.github.io/RadheVani/"><b>Open the app</b></a> ·
<a href="https://www.youtube.com/@12bibekdas">@12bibekdas</a> · Credit: <a href="https://www.youtube.com/@BhajanMarg">@BhajanMarg</a></p>

## What you see
- **For You / Shorts / Satsang** tabs, vertical swipe, one video per screen.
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

## Making Shorts (tools/make_short.py)
Jaspal-style template: black 9:16 canvas, yellow-keyword headline, kinetic Hinglish captions on the lower-middle of the video, instrumental underneath.
```
pip install pillow numpy cairocffi        # needs ffmpeg
python tools/make_short.py                # 3 original text reels -> tools/out/
python tools/make_short.py --clip clip.mp4 --head "Phone ya\n*bachpan?" --srt captions.srt --start 10 --dur 30
```
Use `--clip` only with footage you have the right to use (your own recording, or written permission).
In captions, `*word` starts a yellow line and `~word` starts an italic line.

## Rights
Independent fan page, not official. Videos are not downloaded or re-hosted; they stream from YouTube with credit to Bhajan Marg, who keep all rights.
