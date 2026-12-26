"""align.py: for a voice recorded by hand. python3 audio/align.py <story>
Needs stories/<story>/voice.mp3 and script.txt; writes words.json + caps.json. Uses faster-whisper for the times and the script for the spelling."""
import difflib, json, os, re, subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from caps import write_caps
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")  # plain download of the speech model
ROOT = Path(__file__).resolve().parent.parent
norm = lambda w: re.sub(r"[^a-z0-9]", "", w.lower())

def align(story, model="small.en"):
    import numpy as np
    from faster_whisper import WhisperModel
    d = ROOT / "stories" / story; script = [w for w in re.sub(r"\[[^\]]*\]", " ", (d / "script.txt").read_text()).split() if norm(w)]
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", str(d / "voice.mp3"), "-f", "f32le", "-ac", "1", "-ar", "16000", "-"], capture_output=True, check=True).stdout
    seg, _ = WhisperModel(model, device="cpu", compute_type="int8").transcribe(np.frombuffer(pcm, np.float32), word_timestamps=True, initial_prompt=" ".join(script)[:600])
    heard = [w for s in seg for w in s.words if norm(w.word)]; out = [None] * len(script)
    for op, i0, i1, j0, j1 in difflib.SequenceMatcher(None, [norm(w) for w in script], [norm(w.word) for w in heard], autojunk=False).get_opcodes():
        if op == "equal":
            for k in range(i1 - i0): out[i0 + k] = (heard[j0 + k].start, heard[j0 + k].end)
        elif i1 > i0 and j1 > j0:
            a, b = heard[j0].start, heard[j1 - 1].end; n = i1 - i0
            for k in range(n): out[i0 + k] = (a + (b - a) * k / n, a + (b - a) * (k + 1) / n)
    miss = [script[i] for i, o in enumerate(out) if o is None]
    for i, o in enumerate(out):
        if o is None: # not heard: squeeze it between its neighbours
            p = out[i - 1][1] if i else 0; nx = next((q[0] for q in out[i + 1:] if q), p + 0.3); out[i] = (p, max(p + 0.05, min(nx, p + 0.3)))
    (d / "words.json").write_text(json.dumps([{"w": w, "a": round(float(a), 3), "b": round(float(b), 3)} for w, (a, b) in zip(script, out)], ensure_ascii=False))
    print(len(script), "words;", "not heard: " + ", ".join(miss) if miss else "every word matched"); write_caps(story)

if __name__ == "__main__": align(sys.argv[1])
