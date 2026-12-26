"""mix.py: voice + music + sound effects -> work/<story>/mix.wav, ready for the video.
  python3 audio/mix.py <story>
stories/<story>/music.mp3 is looped to length if it is there. Without it, a small original tune is made instead.
stories/<story>/sound.py: sound(s) places the effects; MUSIC = [(second, loudness 0..1), ...] and MUFFLE = [(second, 0..1), ...] shape the music."""
import importlib.util, json, re, subprocess, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from sfx import Sfx, SR
ROOT = Path(__file__).resolve().parent.parent
db = lambda x: 20 * np.log10(max(x, 1e-9))

def load(p):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).T.astype(np.float64)
def loud(x, blk=.4):  # level of the parts that are actually sounding
    m = x.mean(0); b = int(blk * SR); k = max(1, len(m) // b); r = np.sqrt((m[:k * b].reshape(k, -1) ** 2).mean(1)) if len(m) >= b else np.array([np.sqrt((m ** 2).mean())]); keep = r[r > r.max() * .03]; return np.sqrt((keep ** 2).mean()) + 1e-9
def loop(m, n):  # find the join that sounds most alike, then cross-fade there
    if m.shape[1] >= n: return m[:, :n]
    env = lambda a: np.sqrt((a.mean(0)[:len(a[0]) // 960 * 960].reshape(-1, 960) ** 2).mean(1)); e = env(m); L = len(e); w = min(100, L // 6); a0 = L // 6; ref = e[a0:a0 + w]; best = min(range(L // 2, max(L // 2 + 1, L - w)), key=lambda i: np.abs(e[i:i + w] - ref).sum()) if L - w > L // 2 else L - w
    A, B, xf = a0 * 960, best * 960, int(.08 * SR); out = m[:, :B + xf]; f = np.linspace(0, 1, xf)
    while out.shape[1] < n: seg = m[:, A:B + xf]; j = out.shape[1] - xf; out = np.concatenate([out[:, :j], out[:, j:] * np.cos(f * np.pi / 2) + seg[:, :xf] * np.sin(f * np.pi / 2), seg[:, xf:]], 1)
    return out[:, :n]
def tune(dur):  # fallback music: soft plucks over a warm pad
    s = Sfx(dur, 3); bar = 2.4; ch = [(53, 57, 60, 64), (55, 59, 62, 67), (52, 55, 59, 64), (57, 60, 64, 67)]
    for i, t in enumerate(np.arange(0, dur, bar)): c = ch[i % 4]; s.pad(t, bar + .8, c, 1.3); [s.pluck(t + k * bar / 8, c[(k * 3 + i) % 4] + 12 * (1 + (k % 3 == 2)), .55, .4 * (-1) ** k) for k in range(8)]
    return s.out

def main(story, dur=None):
    d = ROOT / "stories" / story; w = ROOT / "work" / story; w.mkdir(parents=True, exist_ok=True)
    dur = dur or float(re.search(r"duration:\s*([\d.]+)", (d / "story.js").read_text()).group(1)); n = int(dur * SR); fit = lambda x: np.pad(x[:, :n], ((0, 0), (0, max(0, n - x.shape[1]))))
    v = fit(load(d / "voice.mp3")); vl = loud(v); mod = None
    if (d / "sound.py").exists(): sp = importlib.util.spec_from_file_location("sound", d / "sound.py"); mod = importlib.util.module_from_spec(sp); sp.loader.exec_module(mod)
    s = Sfx(dur); getattr(mod, "sound", lambda s: None)(s); fx = fit(s.out); src = next((p for p in (d / "music.mp3", ROOT / "music.mp3") if p.exists()), None); mu = loop(load(src), n) if src else fit(tune(dur)); t = np.arange(n) / SR
    curve = lambda pts, flat: np.interp(t, *zip(*pts)) if pts else np.full(n, flat); lowm = np.stack([s.low(c, 600) for c in mu]); mf = curve(getattr(mod, "MUFFLE", None), 0.); mu = mu / loud(mu) * vl * 10 ** (-9 / 20); lowm = lowm / loud(lowm) * vl * 10 ** (-10 / 20); mu = (mu * (1 - mf) + lowm * mf) * curve(getattr(mod, "MUSIC", None), 1.)
    if np.abs(fx).max() > 0: fx = fx * min(vl * 10 ** (-10 / 20) / loud(fx), .8 * np.abs(v).max() / np.abs(fx).max())
    k = int(.12 * SR); e = np.convolve(np.abs(v.mean(0)), np.ones(k) / k, "same"); talk = np.clip(e / (vl * .5), 0, 1)  # the voice always wins
    mix = v + mu * (1 - .32 * talk) + fx * (1 - .42 * talk); q = int(.35 * SR); mix[:, -q:] *= np.linspace(1, 0, q); mix *= min(1, .95 / np.abs(mix).max())
    pcm = (np.clip(mix.T, -1, 1) * 32767).astype("<i2").tobytes(); subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(SR), "-ac", "2", "-i", "-", str(w / "raw.wav")], input=pcm, check=True)
    # two-pass loudness: -14 LUFS, true peak below -1.5 dB
    L = "loudnorm=I=-14:TP=-1.5:LRA=11"; o = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(w / "raw.wav"), "-af", L + ":print_format=json", "-f", "null", "-"], capture_output=True, text=True).stderr; j = json.loads(o[o.rindex("{"):o.rindex("}") + 1])
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(w / "raw.wav"), "-af", f"{L}:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,aresample={SR}", str(w / "mix.wav")], check=True)
    print(f"{dur:.2f} s | music: {src.name if src else 'made-up tune'} {db(loud(mu) / vl):+.0f} dB | effects {db(loud(fx) / vl):+.0f} dB | -> work/{story}/mix.wav")

if __name__ == "__main__": main(sys.argv[1])
