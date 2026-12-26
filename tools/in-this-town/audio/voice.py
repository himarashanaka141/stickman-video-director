"""voice.py: read a script aloud with ElevenLabs and save the voice plus the exact time of every word.

  python3 audio/voice.py <story>             needs stories/<story>/script.txt, writes voice.mp3 + words.json + caps.json
  python3 audio/voice.py <story> --retune    change speed or pitch of the same reading, without using credits
  python3 audio/voice.py --list              your voices, with their ids
  python3 audio/voice.py --credits           plan and credits left

The API key is never stored here. In a Claude cloud session the network adds it by itself; elsewhere set ELEVENLABS_API_KEY.
voice.json next to the script can change the voice: {"voice_id": "...", "model_id": "...", "voice_settings": {...},
"speed": 1.1, "pitch": 1}. speed 1.1 is 10% faster; pitch is in semitones. The untouched reading stays in voice_raw.mp3."""
import base64, json, os, subprocess, sys, urllib.error, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from caps import write_caps

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.elevenlabs.io"
DEFAULT = {"voice_id": "fBD19tfE58bkETeiwUoC", "model_id": "eleven_v4", "speed": 1.1, "pitch": 1.0}  # Little Dude II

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

def save(story, raw, speed, pitch):
    d = ROOT / "stories" / story
    (d / "voice_raw.mp3").write_bytes(base64.b64decode(raw["audio_base64"]))
    (d / "words_raw.json").write_text(json.dumps(words_from(raw["alignment"]), ensure_ascii=False)); retune(story, speed, pitch)

def retune(story, speed, pitch):
    """faster and higher, with the word times moved to match"""
    d = ROOT / "stories" / story; af = f"rubberband=tempo={speed}:pitch={2 ** (pitch / 12):.6f}:formant=preserved:pitchq=quality:transients=crisp"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(d / "voice_raw.mp3"), "-af", af if speed != 1 or pitch else "anull", "-ar", "44100", "-b:a", "192k", str(d / "voice.mp3")], check=True)
    words = [{**w, "a": round(w["a"] / speed, 3), "b": round(w["b"] / speed, 3)} for w in json.loads((d / "words_raw.json").read_text())]
    (d / "words.json").write_text(json.dumps(words, ensure_ascii=False))
    write_caps(story); print(f"{len(words)} words, {words[-1]['b']:.2f} s of voice, speed {speed}, pitch {pitch:+g} -> stories/{story}/voice.mp3")

if __name__ == "__main__":
    if len(sys.argv) < 2: sys.exit(__doc__)
    if sys.argv[1] == "--list":
        for v in call("/v2/voices?page_size=100")[0]["voices"]: print(v["voice_id"], v["name"])
    elif sys.argv[1] == "--credits":
        s = call("/v1/user/subscription")[0]; print(f"plan: {s['tier']} ({s['status']}), credits left: {s['character_limit'] - s['character_count']} of {s['character_limit']}")
    else:
        d = ROOT / "stories" / sys.argv[1]; text = (d / "script.txt").read_text().strip()
        cfg = {**DEFAULT, **(json.loads((d / "voice.json").read_text()) if (d / "voice.json").exists() else {})}; vid, speed, pitch = (cfg.pop(k) for k in ("voice_id", "speed", "pitch"))
        if "--retune" in sys.argv: retune(sys.argv[1], speed, pitch); sys.exit()
        if (d / "voice.mp3").exists() and "--again" not in sys.argv: sys.exit("voice.mp3 already exists. Add --again to replace it (this uses credits).")
        raw, head = call(f"/v1/text-to-speech/{vid}/with-timestamps?output_format=mp3_44100_128", {"text": text, **cfg}); save(sys.argv[1], raw, speed, pitch); print("credits used:", head.get("character-cost"))
