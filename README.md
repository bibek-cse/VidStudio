<p align="center"><img src="logo.svg" width="96" alt="ShortsStudio logo"></p>
<h1 align="center">ShortsStudio</h1>
<p align="center"><b>AI video editing and offline captions for your Shorts — right in the browser.</b><br>
Load a video → Whisper turns speech into Hindi / Hinglish / English captions → style them on the lower-middle → download.</p>
<p align="center"><a href="https://bibek-cse.github.io/VidStudio/"><b>Open ShortsStudio</b></a> · <a href="https://www.youtube.com/@12bibekdas">@12bibekdas</a></p>

## Features
- **Editing presets**: spiritual / motivational, news / documentary, and cinematic Shorts.
- **Cinematic controls**: smooth zoom and warm or cinematic colour grading in full-screen layout.
- **Custom styling**: selectable caption highlight colour and adjustable caption position.
- **Custom music**: upload licensed audio and mix with original speech.
- **External tools**: Runway and vidIQ links for optional editing and reference research. These are links, not connected APIs.
- **Offline speech-to-text**: Whisper (tiny 40 MB / base 80 MB / small 250 MB) runs on your device via transformers.js.
  The model downloads once, then works without internet. Your video never leaves your device.
- **Hinglish captions**: Hindi speech can be written in Roman script (`naam jap mat chhodo`), Devanagari, or translated to English.
- **Word-level timing**: captions pop word by word with the spoken word in yellow, or as whole lines; 1–6 words per caption.
- **Editable**: change start/end/text of every caption; `*word` makes a word yellow; add captions at the playhead.
- **Layouts**: full-screen 9:16, or a Jaspal-style card with blurred backdrop and yellow-highlighter headline.
- **Credit and watermark** lines (paste a YouTube link to fill the credit with the channel name).
- **Music**: optional soft instrumental (ShortsStudio's own) under the voice, with levels.
- **Export**: 720×1280 MP4 (or WebM where MP4 recording isn't supported) + SRT download.
- **Installable** PWA; works offline after the first visit.

## Files
```
index.html style.css app.js   editor UI, canvas renderer, export
worker.js                     Whisper speech-to-text (transformers.js, runs in a Web Worker)
translit.js                   Hindi (Devanagari) -> Hinglish
sw.js manifest.json logo.svg icons/   offline + install
fonts/ evening.mp3            Montserrat, Inter, Lora (OFL) and the instrumental
```

## Rights
Use footage you have the right to edit and post (your own recordings, or with the owner's permission).
A credit line is good practice but isn't permission.

ShortsStudio (formerly VidStudio) grew out of the Radhe Vani project; the earlier reel-feed app and automation are kept on the `v1-reels` branch,
and earlier rendered Shorts remain in the `shorts` release.
