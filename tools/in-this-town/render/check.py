"""check.py: python3 render/check.py <story>
Checks the finished video (size, 60 fps, length, every frame decodes, loudness) and compares every hard cut with the planned shots, so an accidental jump shows up."""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
ROOT = Path(__file__).resolve().parent.parent; story = sys.argv[1]; mp4 = ROOT / "out" / f"{story}.mp4"; plan = json.loads((ROOT / "work" / story / "shots.json").read_text()); bad = []
def ok(name, good, got): print(("ok   " if good else "FAIL ") + f"{name}: {got}"); bad.append(name) if not good else None
v = json.loads(subprocess.run(["ffprobe", "-v", "error", "-count_packets", "-show_streams", "-show_format", "-of", "json", str(mp4)], capture_output=True, text=True, check=True).stdout); vs = next(s for s in v["streams"] if s["codec_type"] == "video"); dur = float(v["format"]["duration"])
ok("size", (vs["width"], vs["height"]) == (1080, 1920), f"{vs['width']}x{vs['height']}"); ok("fps", vs["r_frame_rate"] == "60/1", vs["r_frame_rate"]); ok("frames", int(vs["nb_read_packets"]) == plan["frames"], f"{vs['nb_read_packets']} of {plan['frames']}"); ok("length", abs(dur - plan["duration"]) < .05, f"{dur:.2f} s"); ok("sound", any(s["codec_type"] == "audio" for s in v["streams"]), "has audio")
W, H = 54, 96; p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(mp4), "-map", "0:v", "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True); ok("decodes", not p.stderr, p.stderr.decode()[:200] or "no errors")
f = np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W, 3).astype(np.float32); d = np.abs(np.diff(f, axis=0)).mean((1, 2, 3)); med = np.array([np.median(d[max(0, i - 8):i + 9]) for i in range(len(d))]); cuts = [int(i) + 1 for i in np.where((d > 14) & (d > med * 4 + 4))[0]]; planned = [round(s[1] * 60) for s in plan["shots"][1:]]
stray = [c for c in cuts if not any(abs(c - q) <= 1 for q in planned)]; ok("jumps", not stray, "only planned cuts" if not stray else "unplanned at " + ", ".join(f"frame {c} ({c / 60:.2f} s)" for c in stray) + " (a flash or a stamp can cause this: look at the frames)")
dark = [i for i in range(len(f)) if f[i].mean() < 6]; ok("no black frames", not dark, f"{len(dark)} black")
e = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(mp4), "-vn", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"], capture_output=True, text=True).stderr; I = float(re.findall(r"I:\s*(-?[\d.]+) LUFS", e)[-1]); P = float(re.findall(r"Peak:\s*(-?[\d.]+) dBFS", e)[-1]); ok("loudness", -16 < I < -13, f"{I} LUFS"); ok("peak", P <= -.5, f"{P} dB")
print(f"{mp4.stat().st_size / 1e6:.0f} MB"); sys.exit(1 if bad else 0)
