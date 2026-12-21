"""Upload a rendered Short to @12bibekdas with the YouTube Data API.

Needs repo secrets YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN (OAuth for your own channel,
scopes https://www.googleapis.com/auth/youtube.upload and
https://www.googleapis.com/auth/yt-analytics.readonly for the learning loop). Videos go up as PRIVATE unless the
repo variable YT_PRIVACY is set to "public" or "unlisted" — review them in YouTube Studio first.
"""
import os
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

TAGS = ["shorts", "radhevani", "positivevibes", "motivation", "hindimotivation", "hinglish"]

def upload(path, sc, entry=None):
    creds = Credentials(None, refresh_token=os.environ["YT_REFRESH_TOKEN"], token_uri="https://oauth2.googleapis.com/token",
                        client_id=os.environ["YT_CLIENT_ID"], client_secret=os.environ["YT_CLIENT_SECRET"],
                        scopes=["https://www.googleapis.com/auth/youtube.upload"])
    yt = build("youtube", "v3", credentials=creds, cache_discovery=False)
    desc = (sc["head"].replace("*", "").replace("\n", " ") + "\n\nRoz ek nayi seekh — follow @12bibekdas 🙏\n"
            "Original Radhe Vani short.\n")
    entry = entry or {}
    if entry.get("sources"):
        desc += "Footage: " + ", ".join(sorted({f"{x['by']} ({x['src'].title()})" for x in entry["sources"]})) + "\n"
    if entry.get("voice"): desc += "Voice: ElevenLabs\n"
    desc += "\n#shorts #radhevani #positivevibes #motivation"
    body = {"snippet": {"title": sc["title"][:100], "description": desc, "tags": TAGS, "categoryId": "22"},
            "status": {"privacyStatus": os.environ.get("YT_PRIVACY", "private"), "selfDeclaredMadeForKids": False}}
    req = yt.videos().insert(part="snippet,status", body=body, media_body=MediaFileUpload(path, chunksize=-1, resumable=True))
    resp = None
    while resp is None:
        _, resp = req.next_chunk()
    print("uploaded", resp["id"], body["status"]["privacyStatus"])
    return resp["id"]
