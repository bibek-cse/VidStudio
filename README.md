<p align="center"><img src="logo.svg" width="120" alt="Radhe Vani logo"></p>

<h1 align="center">Radhe Vani 🙏</h1>
<p align="center"><b>सुनो · समझो · अपनाओ</b><br>Short, simple satsang clips of Pujya Shri Hit Premanand Govind Sharan Ji Maharaj — in one swipeable page.</p>

<p align="center">
  <a href="https://bibek-cse.github.io/RadheVani/"><b>🌐 Open the site</b></a> ·
  <a href="https://www.youtube.com/@12bibekdas">▶ YouTube @12bibekdas</a> ·
  <a href="https://www.youtube.com/@BhajanMarg">Official: Bhajan Marg</a>
</p>

---

### ✨ What it does
- **Auto-updating** — a GitHub Action pulls the newest videos from @12bibekdas and Bhajan Marg every 3 hours.
- **Caption cards** — bold white captions with one key word in yellow.
- **Swipe to watch** — tap any card for a full-screen, vertical reel player (YouTube's own player).
- **Topics** — नाम जप, भक्ति, मन, माता-पिता, प्रेम, युवा, क्रोध, कर्म.
- **Sort** — Latest · Popular · Oldest, and filter by channel.
- **Installable** — add it to your home screen like an app.

### 🛠 How it works
```
scripts/fetch_feeds.py   → reads YouTube RSS, tags topics, merges into data/videos.json
.github/workflows/update.yml → runs it every 3 hours and commits changes
index.html + app.js      → static page on GitHub Pages
```
To add another channel, add its channel ID to `CHANNELS` in `scripts/fetch_feeds.py`.

### 🙏 Credit
This is a **fan seva page, not an official site** of Maharaj Ji. All teachings and original recordings belong to
[Bhajan Marg](https://www.youtube.com/@BhajanMarg). Please watch and subscribe there too.

Made by [Bibek Das](https://github.com/bibek-cse) · Radhe Radhe
