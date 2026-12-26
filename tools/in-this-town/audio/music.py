"""music.py: make original background music with ElevenLabs (paid plans, about 750 credits a minute).

  python3 audio/music.py out.mp3 "describe the music" [--seconds 30] [--loop] [--model music_v2_5]

Starter plans can make two at a time. Always instrumental, so it never fights with the voice. Save the one you like as stories/<story>/music.mp3
(or music.mp3 in this folder, for every story) and mix.py loops it under the voice. The key works as in voice.py.
Read ElevenLabs' music terms for your plan before using it in paid posts or adverts."""
import argparse, json, os, sys, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from voice import API

def make(out, prompt, seconds=30, model="music_v2_5", loop=False):
    head = {"content-type": "application/json"}
    if os.environ.get("ELEVENLABS_API_KEY"): head["xi-api-key"] = os.environ["ELEVENLABS_API_KEY"]
    body = {"prompt": prompt, "music_length_ms": int(seconds * 1000), "model_id": model, "force_instrumental": True}
    if loop: body["generation_mode"] = "loop"  # made to repeat without a gap
    req = urllib.request.Request(API + "/v1/music?output_format=mp3_44100_192", json.dumps(body).encode(), head)
    try:
        with urllib.request.urlopen(req, timeout=300) as r: data = r.read()
    except urllib.error.HTTPError as e: sys.exit(f"ElevenLabs said {e.code}: {e.read().decode()[:600]}")
    with open(out, "wb") as f: f.write(data)

if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("out"); p.add_argument("prompt"); p.add_argument("--seconds", type=float, default=30); p.add_argument("--model", default="music_v2_5"); p.add_argument("--loop", action="store_true"); a = p.parse_args()
    make(a.out, a.prompt, a.seconds, a.model, a.loop); print(f"{a.out}: {a.seconds:g} s made. See what is left with: python3 audio/voice.py --credits")
