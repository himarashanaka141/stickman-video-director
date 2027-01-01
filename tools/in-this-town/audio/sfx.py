"""sfx.py: every sound effect is made here from noise and sine waves, so nothing needs a licence.
In stories/<story>/sound.py:   def sound(s): s.whoosh(1.2); s.ding(2.0, g=.5, p=-.3)
Every effect takes the time in seconds first. g = loudness (1 = normal), p = left/right (-1..1)."""
import numpy as np
from scipy.signal import butter, sosfilt
SR = 48000; TAU = 2 * np.pi
MIDI = lambda m: 440.0 * 2 ** ((m - 69) / 12)

class Sfx:
    def __init__(self, dur, seed=7):
        self.dur = dur; self.n = int((dur + 4) * SR); self.out = np.zeros((2, self.n)); self.r = np.random.default_rng(seed)
    # ---- building blocks
    def t(self, d): return np.arange(int(d * SR)) / SR
    def noise(self, d, color=0.0):  # 0 white, 1 brown-ish
        n = int(d * SR); X = np.fft.rfft(self.r.standard_normal(n)); f = np.fft.rfftfreq(n, 1 / SR); f[0] = f[1] if n > 2 else 1
        x = np.fft.irfft(X * (f / 1000) ** -color, n); return x / (np.abs(x).max() + 1e-9)
    def band(self, x, lo, hi): return sosfilt(butter(2, [max(20, lo), min(hi, SR * .46)], "band", fs=SR, output="sos"), x)
    def low(self, x, f): return sosfilt(butter(3, f, "low", fs=SR, output="sos"), x)
    def env(self, d, a=.01, r=.1): t = self.t(d); return np.clip(t / a, 0, 1) * np.clip((d - t) / r, 0, 1)
    def sweep(self, d, f0, f1, curve=1.0): t = self.t(d); return np.sin(TAU * np.cumsum(f0 + (f1 - f0) * (t / d) ** curve) / SR)
    def moving_band(self, x, centre, width=.6, step=1024):  # noise whose pitch travels
        out = np.zeros(len(x) + step * 2); win = np.hanning(step * 2)
        for i in range(0, len(x), step):
            seg = x[i:i + step * 2]; seg = np.pad(seg, (0, step * 2 - len(seg))); X = np.fft.rfft(seg * win); f = np.fft.rfftfreq(step * 2, 1 / SR); c = centre[min(i + step, len(centre) - 1)]
            out[i:i + step * 2] += np.fft.irfft(X * np.exp(-.5 * (np.log2(np.maximum(f, 1) / c) / width) ** 2))
        out = out[:len(x)]; return out / (np.abs(out).max() + 1e-9)
    def bell_tone(self, f, d=1.5, parts=((1, 1, 1), (2.0, .4, .7), (3.01, .22, .45), (5.4, .1, .22))):
        t = self.t(d); return sum(a * np.sin(TAU * f * m * t) * np.exp(-t / (d * .28 * k)) for m, a, k in parts) * np.clip(t / .003, 0, 1)
    def add(self, x, t, g=1.0, p=0.0, room=0.0):
        if t < 0: x = x[int(-t * SR):]; t = 0
        i = int(t * SR)
        if i >= self.n or not len(x): return
        x = x[:self.n - i] * g; a = (p + 1) * np.pi / 4; self.out[0, i:i + len(x)] += x * np.cos(a) * 1.41 * .7; self.out[1, i:i + len(x)] += x * np.sin(a) * 1.41 * .7
        if room:  # a few soft echoes give space
            for k, (dl, q) in enumerate(((.037, .5), (.061, -.6), (.097, .3), (.149, -.3))): self.add(self.low(x, 3200), t + dl, room * .55 ** (k + 1), q)
    # ---- interface sounds
    def pop(self, t, g=1, p=0, f=520): d = .09; self.add(self.sweep(d, f * .6, f * 1.7) * np.exp(-self.t(d) / .025), t, .32 * g, p)
    def tick(self, t, g=1, p=0): self.add(self.band(self.noise(.03), 2400, 7000) * np.exp(-self.t(.03) / .005) + .5 * np.sin(TAU * 2100 * self.t(.03)) * np.exp(-self.t(.03) / .006), t, .3 * g, p)
    def ticks(self, t0, t1, n, g=1): [self.tick(t0 + (t1 - t0) * i / max(1, n - 1), g * (.7 + .3 * (i % 2))) for i in range(n)]
    def ding(self, t, g=1, p=0, f=1318.5): self.add(self.bell_tone(f, 1.6), t, .2 * g, p, .3)
    def chime(self, t, notes=(72, 76, 79, 84), g=1, dt=.085): [self.add(self.bell_tone(MIDI(m), 1.7), t + i * dt, .16 * g, -.4 + .8 * i / max(1, len(notes) - 1), .35) for i, m in enumerate(notes)]
    def buzz(self, t, g=1, p=0): d = .34; self.add(self.low(np.sign(np.sin(TAU * 145 * self.t(d))), 900) * self.env(d, .01, .05), t, .16 * g, p)
    def stamp(self, t, g=1, p=0): self.thud(t, 1.1 * g, p); self.add(self.band(self.noise(.12), 900, 5000) * np.exp(-self.t(.12) / .02), t, .35 * g, p)
    def swish(self, t, g=1, p=0, d=.28): self.whoosh(t, .5 * g, p, d, 900, 5200)
    def whoosh(self, t, g=1, p=0, d=.55, lo=300, hi=3600): n = self.t(d); u = n / d; c = lo * (hi / lo) ** np.sin(np.pi * u); self.add(self.moving_band(self.noise(d), c, .55) * np.sin(np.pi * u) ** 1.6, t, .5 * g, p)
    def rise(self, t, d=1.0, g=1): u = self.t(d) / d; self.add(self.moving_band(self.noise(d), 300 * 18 ** u, .5) * u ** 2 + .25 * self.sweep(d, 180, 900, 1.6) * u ** 2, t, .4 * g)
    def boom(self, t, g=1, p=0): d = 1.3; n = self.t(d); f = 38 + 70 * np.exp(-n / .06); self.add(np.sin(TAU * np.cumsum(f) / SR) * np.exp(-n / .34) + .4 * self.low(self.noise(d, .6), 260) * np.exp(-n / .16), t, .75 * g, p)
    def womp(self, t, g=1): d = .7; n = self.t(d); self.add(self.low(np.sign(self.sweep(d, 210, 95)), 700) * np.exp(-n / .3) * (1 + .3 * np.sin(TAU * 6 * n)), t, .2 * g)
    def boing(self, t, g=1, p=0, f=240): d = .4; n = self.t(d); self.add(np.sin(TAU * np.cumsum(f * (1 + .8 * n / d + .14 * np.sin(TAU * 17 * n))) / SR) * np.exp(-n / .14), t, .28 * g, p)
    # ---- magic and time
    def sparkle(self, t, d=1.0, g=1): [self.add(self.bell_tone(self.r.uniform(2200, 5200), .35), t + self.r.uniform(0, d), .05 * g * self.r.uniform(.5, 1), self.r.uniform(-.8, .8)) for _ in range(int(14 * d) + 3)]
    def shimmer(self, t, d=1.5, g=1): n = self.t(d); self.add(self.band(self.noise(d), 5000, 11000) * (.6 + .4 * np.sin(TAU * 7 * n)) * np.sin(np.pi * n / d), t, .09 * g)
    def magic(self, t, g=1): self.chime(t, (76, 79, 83, 88, 91), g, .065); self.sparkle(t, 1.1, g); self.shimmer(t, 1.4, g)
    def freeze(self, t, g=1): self.boom(t, 1.1 * g); self.whoosh(t - .05, .9 * g, 0, .5, 5200, 400); [self.add(self.bell_tone(f, 2.4), t, .07 * g, q) for f, q in ((1864, -.5), (2489, .5), (3136, 0))]
    def rewind(self, t, d=1.4, g=1): n = self.t(d); w = .5 + .5 * np.sin(TAU * np.cumsum(9 + 22 * n / d) / SR); self.add(self.moving_band(self.noise(d), 700 * 6 ** (n / d), .4) * w * self.env(d, .1, .05), t, .45 * g); self.ticks(t, t + d, int(d * 12), .6 * g)
    def heart(self, t, g=1): [self.add(np.sin(TAU * np.cumsum(44 + 40 * np.exp(-self.t(.22) / .02)) / SR) * np.exp(-self.t(.22) / .06), t + o, a * g) for o, a in ((0, .75), (.17, .5))]
    def bong(self, t, g=1, f=196): self.add(self.bell_tone(f, 4.5, ((1, 1, 1), (2, .6, .8), (2.76, .45, .6), (4.07, .25, .4), (5.4, .15, .3))), t, .3 * g, 0, .3)
    # ---- weather and nature
    def rain(self, t, d, g=1): x = self.band(self.noise(d, .15), 900, 8500); self.add(x * self.env(d, .5, .6), t, .16 * g, -.3); self.add(self.band(self.noise(d, .15), 700, 7500) * self.env(d, .5, .6), t, .16 * g, .3); [self.add(self.sweep(.03, 1500, 700) * np.exp(-self.t(.03) / .008), t + self.r.uniform(0, d), .05 * g * self.r.uniform(.3, 1), self.r.uniform(-1, 1)) for _ in range(int(d * 16))]
    def wind(self, t, d, g=1, f=600): n = self.t(d); w = .6 + .4 * np.sin(TAU * .33 * n + self.r.uniform(0, 6)); self.add(self.moving_band(self.noise(d), f * (.7 + .6 * w), .45, 4096) * w * self.env(d, .5, .6), t, .24 * g)
    def thunder(self, t, g=1): d = 3.2; n = self.t(d); self.add(self.low(self.noise(d, .7), 420) * np.exp(-n / .9) * (1 + .5 * np.sin(TAU * 3.1 * n) * np.exp(-n)), t, .9 * g, 0, .2); self.add(self.band(self.noise(.3), 600, 5000) * np.exp(-self.t(.3) / .05), t, .4 * g)
    def rumble(self, t, d, g=1): self.add(self.low(self.noise(d, .9), 120) * self.env(d, .2, .5), t, .9 * g)
    def birds(self, t, d, g=1):
        k = t
        while k < t + d:
            f = self.r.uniform(2400, 4200); p = self.r.uniform(-.8, .8)
            for i in range(self.r.integers(2, 5)): n = self.t(.09); self.add(np.sin(TAU * np.cumsum(f * (1 + .25 * np.sin(np.pi * n / .09) * self.r.choice([-1, 1]))) / SR) * np.sin(np.pi * n / .09), k + i * .12, .045 * g, p)
            k += self.r.uniform(.5, 1.3)
    def crickets(self, t, d, g=1): n = self.t(d); self.add(np.sin(TAU * 4300 * n) * (np.sin(TAU * 32 * n) > 0) * (np.sin(TAU * 1.6 * n) > .1) * self.env(d, .4, .5), t, .02 * g, .4)
    def water(self, t, d, g=1, p=0): x = self.band(self.noise(d, .4), 300, 2600) * (.7 + .3 * np.sin(TAU * 2.3 * self.t(d))) * self.env(d, .2, .3); self.add(x, t, .22 * g, p); [self.drop(t + self.r.uniform(0, d), .35 * g, p) for _ in range(int(d * 9))]
    def drop(self, t, g=1, p=0): d = .08; f = self.r.uniform(500, 1100); self.add(self.sweep(d, f, f * 2.1) * np.exp(-self.t(d) / .022), t, .25 * g, p)
    def splash(self, t, g=1, p=0): d = .8; n = self.t(d); self.add(self.band(self.noise(d, .2), 400, 6500) * np.exp(-n / .16), t, .5 * g, p); [self.drop(t + self.r.uniform(.05, .6), .5 * g, p) for _ in range(9)]
    def fire(self, t, d, g=1, p=0): self.add(self.low(self.noise(d, .5), 700) * (.7 + .3 * self.low(self.noise(d), 9) * 3).clip(0, 1.4) * self.env(d, .15, .3), t, .2 * g, p); [self.add(self.band(self.noise(.02), 1500, 7000) * np.exp(-self.t(.02) / .003), t + self.r.uniform(0, d), .22 * g * self.r.uniform(.2, 1), p) for _ in range(int(d * 14))]
    def ignite(self, t, g=1, p=0): self.whoosh(t, .8 * g, p, .45, 200, 1900); self.fire(t + .1, .9, g, p)
    # ---- objects
    def knock(self, t, g=1, p=0, n=1, dt=.24): [self.add(np.sin(TAU * 190 * self.t(.12)) * np.exp(-self.t(.12) / .025) + .7 * self.band(self.noise(.12), 300, 1800) * np.exp(-self.t(.12) / .012), t + i * dt, .5 * g, p, .15) for i in range(n)]
    def thud(self, t, g=1, p=0): n = self.t(.4); self.add(np.sin(TAU * np.cumsum(52 + 75 * np.exp(-n / .03)) / SR) * np.exp(-n / .09) + .35 * self.low(self.noise(.4), 500) * np.exp(-n / .04), t, .7 * g, p)
    def clink(self, t, g=1, p=0, f=2400): self.add(self.bell_tone(f * self.r.uniform(.92, 1.08), .5, ((1, 1, 1), (2.3, .6, .6), (4.1, .3, .4))), t, .12 * g, p)
    def crack(self, t, g=1, p=0): [self.add(self.band(self.noise(.09), 700, 7500) * np.exp(-self.t(.09) / .011), t + o, a * g, p, .15) for o, a in ((0, .8), (.035, .4), (.08, .55))]
    def crash(self, t, g=1): self.boom(t, g); [self.crack(t + self.r.uniform(0, .5), .5 * g, self.r.uniform(-.7, .7)) for _ in range(7)]; self.add(self.low(self.noise(1.6, .4), 1800) * np.exp(-self.t(1.6) / .4), t, .4 * g)
    def creak(self, t, d=.6, g=1, p=0, f=110): n = self.t(d); ph = np.cumsum(f * (1 + .5 * n / d + .08 * self.low(self.noise(d), 12) * 4)) / SR; self.add(self.band((ph % 1) * 2 - 1, 350, 2600) * self.env(d, .08, .12), t, .22 * g, p)
    def door(self, t, g=1, p=0): self.creak(t, .5, .8 * g, p); self.thud(t + .55, .7 * g, p); self.clink(t + .56, .5 * g, p, 900)
    def paper(self, t, d=.4, g=1, p=0): e = np.repeat(self.r.uniform(.1, 1, int(d * 60) + 1), SR // 60)[:int(d * SR)]; x = self.band(self.noise(d), 1800, 9000); self.add(x[:len(e)] * e * self.env(d, .02, .08)[:len(e)], t, .22 * g, p)
    def cloth(self, t, g=1, p=0): self.add(self.band(self.noise(.32, .3), 300, 2400) * np.sin(np.pi * self.t(.32) / .32) ** 2, t, .22 * g, p)
    def hammer(self, t, g=1, p=0): self.knock(t, .8 * g, p); self.clink(t, 1.1 * g, p, 1500)
    def step(self, t, g=1, p=0): self.add(self.low(self.noise(.1, .4), 900) * np.exp(-self.t(.1) / .02), t, .4 * g, p)
    def steps(self, t0, t1, dt=.42, g=1, p0=0, p1=0): [self.step(k, g * (.9 + .2 * (i % 2)), p0 + (p1 - p0) * (k - t0) / max(.01, t1 - t0)) for i, k in enumerate(np.arange(t0, t1, dt))]
    def snowstep(self, t, g=1, p=0): e = self.band(self.noise(.2), 1200, 6000) * np.repeat(self.r.uniform(.2, 1, 41), 240)[:int(.2 * SR)] * self.env(.2, .02, .1); self.add(e, t, .3 * g, p)
    # ---- people (made-up voices, no real words)
    def _vowel(self, f0, d, forms=((730, 90), (1190, 110), (2550, 160))):
        n = len(f0); src = 2 * ((np.cumsum(f0) / SR) % 1) - 1 + .12 * self.r.standard_normal(n); out = np.zeros(n)
        for i, (f, bw) in enumerate(forms): out += self.band(src, f - bw, f + bw) * (1, .7, .35)[i]
        return out / (np.abs(out).max() + 1e-9)
    def laugh(self, t, g=1, p=0, base=300, n=5, rate=.15):
        for i in range(n): d = rate * .72; q = self.t(d); f = base * (1.18 - .06 * i) * (1 + .1 * np.sin(np.pi * q / d)); k = base / 220; self.add(self._vowel(f, d, tuple((a * (.85 + .15 * k), b) for a, b in ((730, 90), (1190, 110), (2550, 160)))) * np.sin(np.pi * q / d) ** .7, t + i * rate, .16 * g * (1 - .1 * i), p, .1)
    def kids(self, t, g=1, n=5): [self.laugh(t + self.r.uniform(0, .5), .6 * g, self.r.uniform(-.7, .7), self.r.uniform(270, 380), int(self.r.integers(3, 7)), self.r.uniform(.11, .16)) for _ in range(n)]
    def gasp(self, t, g=1, p=0): d = .35; self.add(self.moving_band(self.noise(d), 900 + 1500 * self.t(d) / d, .5) * np.sin(np.pi * self.t(d) / d) ** .6, t, .18 * g, p)
    def cheer(self, t, d=1.4, g=1): [self.add(self._vowel(b * (1 + .12 * np.sin(np.pi * self.t(d) / d)), d) * self.env(d, .1, .5), t + self.r.uniform(0, .15), .05 * g, self.r.uniform(-.9, .9)) for b in self.r.uniform(150, 420, 9)]
    def crowd(self, t, d, g=1): e = .5 + .5 * self.low(self.noise(d), 5) / .3; self.add(self.band(self.noise(d, .5), 250, 1500) * e.clip(0, 1.4) * self.env(d, .3, .4), t, .14 * g)
    # ---- small tunes that sit under feelings
    def pluck(self, t, m, g=1, p=0): f = MIDI(m); d = 1.8; n = self.t(d); self.add(sum(np.sin(TAU * f * k * n) * np.exp(-n * (2.2 + 1.1 * k)) / k ** 1.4 for k in range(1, 7)) * np.clip(n / .003, 0, 1), t, .2 * g, p, .25)
    def lull(self, t, notes=(67, 72, 76, 74, 72, 71, 69, 67), dt=.42, g=1): [self.pluck(t + i * dt, m, g, .2 * (-1) ** i) for i, m in enumerate(notes)]
    def pad(self, t, d, notes=(53, 57, 60, 64), g=1): n = self.t(d); [self.add(self.low(sum(np.sin(TAU * MIDI(m) * q * n + k) for k, q in enumerate((.997, 1, 1.004))), 900) * self.env(d, min(1, d * .3), min(1.2, d * .4)), t, .045 * g, -.5 + i / max(1, len(notes) - 1)) for i, m in enumerate(notes)]
    def sting(self, t, g=1): self.boom(t, g); self.pad(t, 2.2, (45, 52, 56, 59), 2.2 * g)
