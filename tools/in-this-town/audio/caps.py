"""caps.py: words.json -> caps.json, short groups of 1 to 3 words. python3 audio/caps.py <story>
Key words (lime and larger): put them in stories/<story>/keywords.txt, separated by spaces or new lines."""
import json, re, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
SMALL = set("a an the of to in on at my his her its our your their and or so i he she we it is was with for from as".split())
clean = lambda w: re.sub(r"[^\w'’-]", "", w).lower()

def write_caps(story, longest=15):
    d = ROOT / "stories" / story; words = json.loads((d / "words.json").read_text()); kf = d / "keywords.txt"
    keys = {clean(w) for w in kf.read_text().split()} if kf.exists() else set(); groups, cur = [], []
    def flush():
        if cur: groups.append(list(cur)); cur.clear()
    for i, w in enumerate(words):
        txt = " ".join(clean(x["w"]) for x in cur + [w])
        if cur and (len(txt) > longest or len(cur) >= 3 or w["a"] - cur[-1]["b"] > 0.35): flush()
        cur.append(w); is_key = clean(w["w"]) in keys
        if re.search(r"[.!?,:;…]['\"”’]?$", w["w"]) or is_key or (len(cur) >= 2 and clean(w["w"]) not in SMALL): flush()
    flush(); caps = []
    for i, g in enumerate(groups):
        end = g[-1]["b"] + 0.35; end = min(end, groups[i + 1][0]["a"]) if i + 1 < len(groups) else end
        caps.append({"a": g[0]["a"], "b": round(end, 3), "s": " ".join(re.sub(r"[.,:;…\"“”]", "", x["w"]) for x in g), **({"k": 1} if any(clean(x["w"]) in keys for x in g) else {})})
    (d / "caps.json").write_text(json.dumps(caps, ensure_ascii=False, indent=0)); print(len(caps), "captions"); return caps

if __name__ == "__main__": write_caps(sys.argv[1])
