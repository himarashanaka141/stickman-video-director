// mg.js: motion graphics and captions, drawn on a 1080x1920 canvas above the 3D picture.
import { gsap } from "gsap";
import { cl, mix, PI, hsh, ramp } from "./core.js";
export const ease = (name) => gsap.parseEase(name);
const back = ease("back.out(2.2)"), elastic = ease("elastic.out(1,0.55)"), out = ease("power3.out"), inn = ease("power2.in");
export const F = (s, w = 900) => `${w} ${s}px NunitoV, sans-serif`;
const INK = "#1c1230", CREAM = "#fff6e4", LIME = "#e4ff3a", GOLD = "#ffd23a", RED = "#ff4f5e", NAVY = "rgba(22,16,52,.92)";

export function makeMG(g) {
  const M = { g, ease };
  // size of an element over its life: pops in at a, leaves at b
  M.life = (t, a, b, i = 0.32, o = 0.2) => (t < a || t > b ? 0 : t < a + i ? back((t - a) / i) : t > b - o ? 1 - inn((t - b + o) / o) : 1);
  M.at = (x, y, k, fn, r = 0) => { if (k <= 0.001) return; g.save(); g.translate(x, y); g.rotate(r); g.scale(k, k); fn(); g.restore(); };
  M.rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  M.panel = (w, h, r, fill = NAVY, border = CREAM, lw = 7) => { g.fillStyle = "rgba(10,4,24,.32)"; M.rr(-w / 2, -h / 2 + 10, w, h, r); g.fill(); g.fillStyle = fill; M.rr(-w / 2, -h / 2, w, h, r); g.fill(); g.strokeStyle = border; g.lineWidth = lw; g.stroke(); };
  M.text = (s, x, y, size, { fill = "#fff", stroke = INK, sw = size * 0.2, align = "center", w = 900, shadow = true, max } = {}) => {
    g.font = F(size, w); if (max) while (g.measureText(s).width > max && size > 12) { size -= 3; sw *= 0.97; g.font = F(size, w); }
    g.textAlign = align; g.textBaseline = "middle"; g.lineJoin = "round";
    if (shadow) { g.strokeStyle = g.fillStyle = "rgba(10,4,24,.38)"; g.lineWidth = sw; g.strokeText(s, x, y + size * 0.09); }
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = sw; g.strokeText(s, x, y); } g.fillStyle = fill; g.fillText(s, x, y); return size;
  };
  const flat = (fill) => ({ fill, stroke: null, shadow: false });
  M.pill = (t, a, b, s, { x = 540, y = 235, size = 58, bg = RED, fg = "#fff", border = CREAM } = {}) => M.at(x, y, M.life(t, a, b), () => { g.font = F(size); const w = g.measureText(s).width + size * 1.3, h = size * 1.75; M.panel(w, h, h / 2, bg, border); M.text(s, 0, 3, size, flat(fg)); });
  M.big = (t, a, b, s, { x = 540, y = 330, size = 210, fill = GOLD, r = -0.05, max = 960 } = {}) => M.at(x, y, M.life(t, a, b, 0.42), () => { const G = g.createLinearGradient(0, -size / 2, 0, size / 2); G.addColorStop(0, "#fff"); G.addColorStop(0.45, fill); G.addColorStop(1, fill); M.text(s, 0, 0, size, { fill: G, max }); }, r + 0.02 * Math.sin(t * 3));
  M.stamp = (t, a, b, s, { x = 540, y = 1010, size = 108, color = RED, r = -0.08 } = {}) => {
    if (t < a || t > b) return; const u = cl((t - a) / 0.16), k = mix(2.6, 1, inn(u)) * (1 + 0.05 * Math.sin(cl((t - a - 0.16) / 0.25) * PI));
    g.save(); g.globalAlpha = cl(u * 1.6) * (1 - ramp(t, b - 0.16, b)); g.translate(x, y); g.rotate(r); g.scale(k, k); g.font = F(size); M.panel(Math.min(980, g.measureText(s).width + 90), size * 1.55, 22, "rgba(28,18,48,.88)", color, 12); M.text(s, 0, 6, size, { ...flat(color), max: 900 }); g.restore();
  };
  M.counter = (t, a, b, t0, t1, v0, v1, { x = 540, y = 260, size = 96, fmt = (v) => String(v), fill = CREAM, border = GOLD } = {}) => {
    const v = Math.round(mix(v0, v1, ease("power2.inOut")(cl((t - t0) / (t1 - t0))))), pop = t > t1 ? 1 + 0.18 * Math.sin(cl((t - t1) / 0.3) * PI) : 1;
    M.at(x, y, M.life(t, a, b) * pop, () => { g.font = F(size); const w = Math.max(g.measureText(fmt(v)).width, g.measureText(fmt(v1)).width) + size; M.panel(w, size * 1.5, size * 0.75, NAVY, border, 8); M.text(fmt(v), 0, 5, size, flat(fill)); });
  };
  M.meter = (t, a, b, val, label, { x = 540, y = 250, w = 720, color = GOLD } = {}) => M.at(x, y, M.life(t, a, b), () => { M.panel(w + 80, 172, 40); M.text(label, 0, -36, 50, flat(CREAM)); g.fillStyle = "rgba(255,255,255,.16)"; M.rr(-w / 2, 12, w, 46, 23); g.fill(); if (val > 0.01) { const q = Math.max(46, w * cl(val)); g.fillStyle = color; M.rr(-w / 2, 12, q, 46, 23); g.fill(); g.fillStyle = "rgba(255,255,255,.4)"; M.rr(-w / 2 + 14, 19, q - 28, 11, 6); g.fill(); } });
  // bars: items = [[label, 0..1, colour], ...]
  M.bars = (t, a, b, items, { x = 540, y = 320, w = 780, h = 360 } = {}) => M.at(x, y, M.life(t, a, b), () => { M.panel(w, h, 40); const cw = (w - 70) / items.length; items.forEach(([lab, v, col], i) => { const X = -w / 2 + 35 + cw * (i + 0.5), H = Math.max(8, (h - 130) * v * elastic(cl((t - a - 0.15 - i * 0.09) / 0.8))); g.fillStyle = col; M.rr(X - cw * 0.3, h / 2 - 78 - H, cw * 0.6, H, Math.min(14, H / 2)); g.fill(); M.text(lab, X, h / 2 - 42, 38, { ...flat(CREAM), max: cw - 6 }); }); });
  M.arrow = (t, a, b, x0, y0, x1, y1, color = RED) => {
    if (t < a || t > b) return; const an = Math.atan2(y1 - y0, x1 - x0), wob = Math.sin(t * 9) * 8, L = Math.hypot(x1 - x0, y1 - y0) * out(cl((t - a) / 0.35)), hd = Math.min(60, L);
    g.save(); g.globalAlpha = 1 - ramp(t, b - 0.15, b); g.translate(x0 + Math.cos(an) * wob, y0 + Math.sin(an) * wob); g.rotate(an); g.lineCap = g.lineJoin = "round"; for (const [w, c] of [[54, "#fff"], [32, color]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.moveTo(L - hd, -hd); g.lineTo(L, 0); g.lineTo(L - hd, hd); g.stroke(); } g.restore();
  };
  M.icon = (kind, s, color = "#fff") => {
    g.fillStyle = g.strokeStyle = color; g.lineCap = g.lineJoin = "round"; g.lineWidth = s * 0.13; const p = new Path2D(); let fill = false;
    if (kind === "heart") { p.moveTo(0, s * 0.42); p.bezierCurveTo(-s * 0.75, -s * 0.05, -s * 0.38, -s * 0.62, 0, -s * 0.2); p.bezierCurveTo(s * 0.38, -s * 0.62, s * 0.75, -s * 0.05, 0, s * 0.42); fill = true; }
    else if (kind === "star") { for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.22 : s * 0.5, a = (i / 10) * 2 * PI - PI / 2; p.lineTo(Math.cos(a) * r, Math.sin(a) * r); } p.closePath(); fill = true; }
    else if (kind === "drop") { p.moveTo(0, -s * 0.46); p.bezierCurveTo(s * 0.44, 0.02 * s, s * 0.34, s * 0.44, 0, s * 0.44); p.bezierCurveTo(-s * 0.34, s * 0.44, -s * 0.44, 0.02 * s, 0, -s * 0.46); fill = true; }
    else if (kind === "pause") { p.roundRect(-s * 0.3, -s * 0.38, s * 0.2, s * 0.76, s * 0.05); p.roundRect(s * 0.1, -s * 0.38, s * 0.2, s * 0.76, s * 0.05); fill = true; }
    else if (kind === "clock") { p.arc(0, 0, s * 0.42, 0, 7); p.moveTo(0, -s * 0.24); p.lineTo(0, 0); p.lineTo(s * 0.17, s * 0.1); }
    else if (kind === "check") { p.moveTo(-s * 0.32, 0); p.lineTo(-s * 0.08, s * 0.25); p.lineTo(s * 0.35, -s * 0.27); }
    else if (kind === "cross") { p.moveTo(-s * 0.28, -s * 0.28); p.lineTo(s * 0.28, s * 0.28); p.moveTo(s * 0.28, -s * 0.28); p.lineTo(-s * 0.28, s * 0.28); }
    else if (kind === "home") { p.moveTo(-s * 0.46, 0); p.lineTo(0, -s * 0.42); p.lineTo(s * 0.46, 0); p.moveTo(-s * 0.3, 0); p.lineTo(-s * 0.3, s * 0.38); p.lineTo(s * 0.3, s * 0.38); p.lineTo(s * 0.3, 0); }
    else throw new Error("unknown icon " + kind);
    if (fill) g.fill(p); else g.stroke(p);
  };
  M.badge = (t, a, b, kind, { x = 540, y = 300, s = 210, bg = "#3f9cf0", fg = "#fff" } = {}) => M.at(x, y, M.life(t, a, b, 0.4), () => { M.panel(s, s, s / 2, bg, "#fff", s * 0.055); M.icon(kind, s * 0.56, fg); });
  M.ring = (t, t0, x, y, color = "#fff", R = 700, d = 0.55) => { const u = (t - t0) / d; if (u < 0 || u > 1) return; g.save(); g.globalAlpha = 1 - u; g.strokeStyle = color; g.lineWidth = 46 * (1 - u) + 3; g.beginPath(); g.arc(x, y, R * out(u), 0, 7); g.stroke(); g.restore(); };
  M.speed = (t, a, b, color = "rgba(255,255,255,.55)") => { if (t < a || t > b) return; g.save(); g.translate(540, 900); g.fillStyle = color; const s = Math.floor(t * 24); for (let i = 0; i < 46; i++) { const an = hsh(i + s * 3) * 2 * PI, r = 640 + 260 * hsh(i * 3 + s), w = 0.008 + 0.016 * hsh(i * 7 + s); g.beginPath(); g.moveTo(Math.cos(an) * r, Math.sin(an) * r); g.lineTo(Math.cos(an - w) * 1500, Math.sin(an - w) * 1500); g.lineTo(Math.cos(an + w) * 1500, Math.sin(an + w) * 1500); g.fill(); } g.restore(); };
  // spoken captions: [{a, b, s, k}], k marks a key word (lime and larger)
  M.captions = (t, caps, y = 1430) => { const c = caps.find((q) => t >= q.a && t < q.b); if (!c) return; const k = mix(0.72, 1, back(cl((t - c.a) / 0.16))); if (c.one) { M.at(540, c.y ?? 1400, k, () => M.text(c.s, 0, 0, c.k ? 96 : 84, { fill: c.col || (c.k ? "#ffd23a" : "#fff"), max: 900 })); return; } // one word at a time
     M.at(540, y, k, () => M.text(c.s.toUpperCase(), 0, 0, c.k ? 104 : 90, { fill: c.k ? LIME : "#fff", max: 960 }), c.k ? -0.025 : 0); };
  M.endCard = (t, t0, { title = "THE NEXT TOWN", sub = "is coming soon", y = 430 } = {}) => {
    const tap = t0 + 1.9, on = t > tap, press = Math.sin(cl((t - tap) / 0.24) * PI);
    M.at(540, y, t < t0 ? 0 : back(cl((t - t0) / 0.45)), () => {
      M.panel(860, 520, 54, "rgba(24,18,58,.95)", LIME, 9); M.text(title, 0, -158, 96, { ...flat("#fff"), max: 780 }); M.text(sub, 0, -64, 52, { ...flat(LIME), w: 800 });
      g.save(); g.translate(-62, 98); g.scale(1 - 0.09 * press, 1 - 0.09 * press); g.fillStyle = on ? "#4fc37a" : RED; M.rr(-240, -62, 480, 124, 62); g.fill(); M.text(on ? "FOLLOWING" : "FOLLOW", 0, 4, 60, flat("#fff")); g.restore();
      g.save(); g.translate(290, 98); g.rotate(on ? 0.35 * Math.sin((t - tap) * 26) * Math.exp(-(t - tap) * 2.4) : 0); g.fillStyle = LIME; const b = new Path2D(); b.moveTo(-46, 34); b.quadraticCurveTo(-30, 14, -30, -14); b.arc(0, -14, 30, PI, 0); b.quadraticCurveTo(30, 14, 46, 34); b.closePath(); b.moveTo(12, 44); b.arc(0, 44, 12, 0, 7); g.fill(b); g.restore();
      const h = out(cl((t - t0 - 0.9) / 0.9)); if (h > 0) { g.save(); g.translate(mix(420, 72, h), mix(620, 168, h) - 12 * press); g.rotate(-0.3); g.fillStyle = "#fff"; g.strokeStyle = INK; g.lineWidth = 10; const f = new Path2D(); f.roundRect(-19, -62, 38, 90, 19); f.roundRect(-42, 0, 88, 84, 28); g.stroke(f); g.fill(f); g.restore(); }
    });
    M.ring(t, tap, 478, y + 98, LIME, 330, 0.5);
  };
  return M;
}
