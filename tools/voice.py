"""Voice-over for each caption line with ElevenLabs (repo secret ELEVENLABS_API_KEY).

Only our own original lines are voiced, with a stock ElevenLabs voice (repo variable ELEVEN_VOICE_ID).
Never use a cloned voice of a real person. Free ElevenLabs plans require crediting ElevenLabs and
are non-commercial; use a paid plan before monetising.
"""
import json, os, subprocess, urllib.request

DEFAULT_VOICE = "21m00Tcm4TlvDq8ikWAM"   # replace via ELEVEN_VOICE_ID with any Hindi-capable stock voice

def available():
    return bool(os.environ.get("ELEVENLABS_API_KEY"))

def spoken(text):
    """Caption markup -> natural sentence: drop |*~ markers, add a pause between lines."""
    return ", ".join(p.lstrip("*~").strip() for p in text.split("|")).replace("'", "")

def tts(text, out_path, stability=0.45, style=0.35):
    voice = os.environ.get("ELEVEN_VOICE_ID") or DEFAULT_VOICE
    body = json.dumps({"text": spoken(text), "model_id": "eleven_multilingual_v2",
                       "voice_settings": {"stability": stability, "similarity_boost": 0.8, "style": style, "use_speaker_boost": True}}).encode()
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}?output_format=mp3_44100_128", data=body,
                                 headers={"xi-api-key": os.environ["ELEVENLABS_API_KEY"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=60) as r, open(out_path, "wb") as f:
        f.write(r.read())
    return duration(out_path)

def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path], capture_output=True, text=True).stdout
    return float(out.strip() or 0)
