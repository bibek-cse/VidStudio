# Radhe Vani • राधे वाणी

[Open Radhe Vani](https://bibek-cse.github.io/RadheVani/) · [@12bibekdas](https://www.youtube.com/@12bibekdas) · [Bhajan Marg](https://www.youtube.com/@BhajanMarg)

An independent fan project inspired by Shri Hit Premanand Govind Sharan Ji Maharaj.

## Originals

Four silent, 20-second readings combine original editorial writing with static AI illustrations. Select a topic, open the reader and use the language button to switch between Hinglish, Hindi, English and both. The SRT button saves the selected track for your own edit. The writing is commentary, never a transcript or a quotation from Maharaj Ji.

To add a reading, append a matching entry to hinglish and a title and five Hindi/English pairs to episodes in app.js. Each cue is four seconds. A single asterisk starts the saffron highlight and is omitted from the subtitle file.

## Satsang library

scripts/fetch_feeds.py refreshes data/videos.json from the configured YouTube feeds every three hours via GitHub Actions. Cards link to their uploader and watch page. Copy credits includes the source title, channel, watch link and curator. Only YouTube serves the playback and the source captions. The player requests Hindi CC where available. Use the original link if embedding is disabled.

The feed does not establish who owns all underlying rights. Attribution is not permission. Do not reuse third-party recordings, thumbnails, transcripts or music in an upload without appropriate rights. The app does not download, remix or repost recordings. The SRT export only applies to the original readings.

## Preview

Run python -m http.server 8000 in the repository and open http://localhost:8000. Bump the Radhe Vani cache version in sw.js when changing cached assets.

## Shorts Studio

[Open the editor](https://bibek-cse.github.io/RadheVani/studio.html) or use Select clip on any source. Preview the approximate excerpt in the official YouTube player. YouTube links supply a reference and attribution only. For in-app editing select a matching video you have permission to edit. Use the YouTube mobile Remix workflow separately where enabled.

Select 1–60 seconds, set the speaker position and zoom, and check the entire cut. The editor tries to locate the largest face on load when supported. Face detection depends on the browser. Tap the face or use sliders for manual framing. Make separate cuts for changes of speaker. The crop does not track movement.

Write short Hinglish cues with cut-relative seconds, e.g. `0-1.5 Pehle *socho`. Without an end time a phrase lasts until the next cue or end of cut. Import a full-source SRT after choosing the range. Only overlapping cues are kept and timestamps are rebased. Review and transliterate the text yourself. In Word by word mode the gold highlight advances evenly across words within a cue. It is not speech recognition.

Export runs in real time in the foreground. Download the 720 × 1280 MP4 or WebM selected by the browser. Source audio is included when supported. Check sync and attribution before publishing. The bundled sample is an original caption exercise using a static AI illustration and music. No YouTube recording is included.

### Presentation presets

The default full-screen preset places outlined captions over the picture at 66% of its height. Move them from 56% to 68% to keep the speaker visible. A dark gradient follows the caption position. The alternate headline layout calculates the position from the actual footage area so both lines stay on the picture. The hook is editorial text and stays out of the speech SRT. For captions choose Key phrase, Bold italic CAPS or Word by word. A leading asterisk selects emphasis in the first two styles. Caption height is adjustable to keep the speaker's mouth visible.

Split into phrases breaks longer cues into small groups, usually two to four words. It estimates internal timing from word counts and retains cue boundaries and gaps. Check every split against the spoken delivery before downloading. No third-party logo or recording is bundled.

## Source previews and music

The home player and library request the first 15 seconds from YouTube. The four featured topics and the other current library entries have editorial Hinglish hooks in hooks.js. They are based on titles, not transcripts. New entries fall back to a shortened source title. YouTube supplies its own audio and CC if available. Use the original link if playback is unavailable.

Studio applies the visual preset to locally supplied footage. Import an SRT matching the source or type timed Hinglish lines. Long imported cues split into short phrases automatically. Review the wording, timing and framing before export.

The default original instrumental plays at 12% gain with fades. Choose Off for voice alone or select your own licensed audio. The chosen track loops when shorter than the excerpt. Music and visual effects are mixed into local exports only. They do not alter the YouTube player.
