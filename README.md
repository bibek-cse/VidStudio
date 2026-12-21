# Radhe Vani • राधे वाणी

[Open Radhe Vani](https://bibek-cse.github.io/RadheVani/) · [@12bibekdas](https://www.youtube.com/@12bibekdas) · [Bhajan Marg](https://www.youtube.com/@BhajanMarg)

An independent fan project inspired by Shri Hit Premanand Govind Sharan Ji Maharaj.

## Originals

Four silent, 20-second readings combine original editorial writing with static AI illustrations. Select a topic, open the reader and use the language button to switch between Hindi, English and both. The SRT button saves the selected track for your own edit. The writing is commentary, never a transcript or a quotation from Maharaj Ji.

To add a reading, append a title and five Hindi/English pairs to episodes in app.js. Each cue is four seconds. A single asterisk starts the saffron highlight and is omitted from the subtitle file.

## Satsang library

scripts/fetch_feeds.py refreshes data/videos.json from the configured YouTube feeds every three hours via GitHub Actions. Cards link to their uploader and watch page. Copy credits includes the source title, channel, watch link and curator. Only YouTube serves the playback and the source captions. The player requests Hindi CC where available. Use the original link if embedding is disabled.

The feed does not establish who owns all underlying rights. Attribution is not permission. Do not reuse third-party recordings, thumbnails, transcripts or music in an upload without appropriate rights. The app does not download, remix or repost recordings. The SRT export only applies to the original readings.

## Preview

Run python -m http.server 8000 in the repository and open http://localhost:8000. Bump the Radhe Vani cache version in sw.js when changing cached assets.
