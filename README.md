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
index.html style.css app.js sw.js manifest.json icons/   the reel app (PWA)
evening.mp3                                              original instrumental
data/videos.json hooks.json search.json                  satsang feed, caption overrides, search queries
data/scripts.json originals.json learning.json           Short scripts, published Shorts, learning state
scripts/fetch_feeds.py         hourly feed (+ optional search), only commits real changes
tools/design.py                the look (fonts, scenes, headline, captions, card, end card)
tools/render.py                renderer + QA + clip mode
tools/daily.py                 learn -> choose style -> render -> QA -> publish
tools/policy.py learn.py       bandit + YouTube Analytics rewards
tools/stock.py voice.py upload_youtube.py   Pexels/Pixabay, ElevenLabs, YouTube upload
```

## Daily original Shorts (automated, self-improving)
`.github/workflows/daily-short.yml` runs every morning (06:41 IST):

1. **Learn** (`tools/learn.py`) — for Shorts uploaded 3+ days ago, read YouTube Analytics (average % watched, likes/views),
   turn it into a reward and update a Thompson-sampling bandit in `data/learning.json` (a simple, data-efficient RL loop).
2. **Choose a style** (`tools/policy.py`) — pace, word-by-word vs line captions, stock vs drawn footage, music level,
   voice on/off, highlighter style. Styles that people watch longer get picked more often; 10% of days explore.
3. **Render** (`tools/render.py`, look in `tools/design.py`) — for each caption line, search **Pexels/Pixabay** with the line's English keywords
   (`visuals` in `data/scripts.json`), reject dark/flat/static/shaky clips, and play the best one in the card.
   **ElevenLabs** voices our own lines with a stock voice; each line lasts as long as its voice; music ducks underneath;
   loudness is normalised to -14 LUFS. No keys = drawn scenes and music only.
4. **QA** — checks length, black or frozen sections, loudness and caption width. On failure it re-renders with safe settings.
5. **Publish** — the MP4 goes to the GitHub Release **shorts** (downloadable, keeps git history small), listed in `data/originals.json` (with style, QA numbers and footage credits), shown in the app.
   With YouTube secrets it also uploads (private by default) with footage/voice credits in the description.

### Keys (Settings → Secrets and variables → Actions)
| Secret / variable | What it enables | Where to get it |
|---|---|---|
| `PEXELS_API_KEY` | real stock video per line | pexels.com/api (free) |
| `PIXABAY_API_KEY` | second stock source | pixabay.com/api/docs (free) |
| `ELEVENLABS_API_KEY`, var `ELEVEN_VOICE_ID` | voice-over | elevenlabs.io (free tier is non-commercial and needs credit) |
| `YT_CLIENT_ID`, `YT_CLIENT_SECRET`, `YT_REFRESH_TOKEN` | upload + learning from analytics | Google Cloud OAuth, scopes `youtube.upload` + `yt-analytics.readonly` |
| var `YT_PRIVACY` | `public` to publish without review | — |
| `YT_API_KEY` | YouTube search discovery in the feed | Google Cloud, YouTube Data API v3 |

Only voice our own writing with stock voices — never clone a real person's voice.

### Local use
`pip install -r tools/requirements.txt` plus ffmpeg. `python tools/render.py --script phone_bachpan --still 1,8` for previews,
`python tools/daily.py` for the full pipeline. In captions `|*text` starts a yellow line and `|~text` an italic line.
`tools/render.py --clip clip.mp4 --head "..." --srt captions.srt` applies the design to footage you have the right to use.

## YouTube search discovery (optional)
Add a repo secret `YT_API_KEY` (YouTube Data API v3). Every 6 hours the feed job searches the queries in `data/search.json`
(Premanand Ji Maharaj shorts, positive-mindset shorts) for recent embeddable Shorts with 50k+ views, skips rumour/health/news titles,
and adds them to the feed as YouTube embeds **credited to their own uploader**. Edit `data/search.json` to change queries or skip channels.

## Rights
Independent fan page, not official. Videos are not downloaded or re-hosted; they stream from YouTube with credit to Bhajan Marg, who keep all rights.
