"""voice.py: read a script aloud with ElevenLabs and save the voice plus the exact time of every word.

  python3 audio/voice.py <story>             needs stories/<story>/script.txt, writes voice.mp3 + words.json + caps.json
  python3 audio/voice.py --list              your voices, with their ids
  python3 audio/voice.py --credits           plan and credits left

The API key is never stored here. In a Claude cloud session the network adds it by itself; elsewhere set ELEVENLABS_API_KEY.
voice.json next to the script can change the voice: {"voice_id": "...", "model_id": "...", "voice_settings": {...}}"""
import base64, json, os, sys, urllib.error, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from caps import write_caps

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.elevenlabs.io"
DEFAULT = {"voice_id": "fBD19tfE58bkETeiwUoC", "model_id": "eleven_v4"}  # Little Dude II

def call(path, body=None):
    head = {"content-type": "application/json"}
    if os.environ.get("ELEVENLABS_API_KEY"): head["xi-api-key"] = os.environ["ELEVENLABS_API_KEY"]
    req = urllib.request.Request(API + path, json.dumps(body).encode() if body else None, head)
    try:
        with urllib.request.urlopen(req, timeout=300) as r: return json.load(r), r.headers
    except urllib.error.HTTPError as e: sys.exit(f"ElevenLabs said {e.code}: {e.read().decode()[:400]}")

def words_from(al):
    """letters with times -> words with times; [stage directions] are not spoken"""
    out, cur, tag = [], None, False
    for ch, a, b in zip(al["characters"], al["character_start_times_seconds"], al["character_end_times_seconds"]):
        if ch == "[": tag = True
        if tag:
            if ch == "]": tag = False
            continue
        if ch.isspace():
            if cur: out.append(cur); cur = None
        elif cur: cur["w"] += ch; cur["b"] = b
        else: cur = {"w": ch, "a": a, "b": b}
    if cur: out.append(cur)
    return [{"w": w["w"], "a": round(w["a"], 3), "b": round(w["b"], 3)} for w in out]

def save(story, raw):
    d = ROOT / "stories" / story
    (d / "voice.mp3").write_bytes(base64.b64decode(raw["audio_base64"]))
    words = words_from(raw["alignment"]); (d / "words.json").write_text(json.dumps(words, ensure_ascii=False))
    write_caps(story); print(f"{len(words)} words, {words[-1]['b']:.2f} s of voice -> stories/{story}/voice.mp3")

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    if sys.argv[1] == "--list":
        for v in call("/v2/voices?page_size=100")[0]["voices"]: print(v["voice_id"], v["name"])
    elif sys.argv[1] == "--credits":
        s = call("/v1/user/subscription")[0]; print(f"plan: {s['tier']} ({s['status']}), credits left: {s['character_limit'] - s['character_count']} of {s['character_limit']}")
    else:
        d = ROOT / "stories" / sys.argv[1]; text = (d / "script.txt").read_text().strip()
        if (d / "voice.mp3").exists() and "--again" not in sys.argv: sys.exit("voice.mp3 already exists. Add --again to replace it (this uses credits).")
        cfg = {**DEFAULT, **(json.loads((d / "voice.json").read_text()) if (d / "voice.json").exists() else {})}; vid = cfg.pop("voice_id")
        raw, head = call(f"/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128", {"text": text, **cfg}); save(sys.argv[1], raw); print("credits used:", head.get("character-cost"))
