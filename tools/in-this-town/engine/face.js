// face.js: painted anime face, redrawn on a canvas whenever the expression changes.
import * as THREE from "three";
import { cl, mix, PI } from "./core.js";

// lid 0..1 open | arc 1 = closed happy eyes, -1 = gently closed | br brow height | an brow angle (+ angry, - sad)
// mo mouth open | mc mouth curve (+ smile) | mw mouth width | bl blush | te tears | pu pupil size
const B = { lid: 1, arc: 0, br: 0, an: 0, mo: 0, mc: 0.35, mw: 1, bl: 0.4, te: 0, pu: 1 };
export const MOOD = {
  neutral: {}, soft: { lid: 0.88, mc: 0.6, bl: 0.6, an: -0.15 }, happy: { mc: 0.9, mo: 0.45, mw: 1.15, br: 0.35, bl: 0.7 }, laugh: { arc: 1, mc: 1, mo: 0.85, mw: 1.3, br: 0.5, bl: 0.9 }, smileClosed: { arc: 1, mc: 0.9, mw: 1.1, br: 0.3, bl: 0.8 },
  sad: { lid: 0.78, an: -0.8, br: 0.15, mc: -0.6, mw: 0.85, bl: 0.3, pu: 1.05 }, cry: { lid: 0.7, an: -1, br: 0.25, mc: -0.8, mo: 0.35, mw: 1, bl: 0.8, te: 1, pu: 1.1 }, happyCry: { lid: 0.85, an: -0.6, br: 0.3, mc: 0.85, mo: 0.25, bl: 0.9, te: 0.8, pu: 1.1 },
  shock: { lid: 1.18, br: 0.9, mo: 0.7, mc: -0.1, mw: 0.6, bl: 0.15, pu: 0.72 }, scared: { lid: 1.12, br: 0.7, an: -0.8, mo: 0.4, mc: -0.7, mw: 1.1, bl: 0.1, pu: 0.68 }, angry: { lid: 0.82, an: 0.95, br: -0.25, mc: -0.6, mw: 0.95, bl: 0.2, pu: 0.9 }, determined: { lid: 0.92, an: 0.6, br: -0.05, mc: 0.1, mw: 0.9 },
  worry: { an: -0.6, br: 0.3, mc: -0.3, mw: 0.8, pu: 0.92 }, smirk: { lid: 0.8, an: 0.25, mc: 0.75, mw: 0.85 }, bored: { lid: 0.5, mc: -0.1, mw: 0.8, bl: 0.2 }, sleep: { arc: -1, mc: 0.15, mw: 0.6, bl: 0.5 }, awe: { lid: 1.1, br: 0.7, mo: 0.4, mc: 0.4, mw: 0.75, pu: 1.12, bl: 0.6 },
};
export const mood = (m) => ({ ...B, ...(typeof m === "string" ? MOOD[m] || (() => { throw new Error("unknown face " + m); })() : m) });
export const mixMood = (a, b, k) => { a = mood(a); b = mood(b); const o = {}; for (const q in B) o[q] = mix(a[q], b[q], k); return o; };

const W = 768, H = 603, U = W / 0.56; // canvas pixels per metre of face
export class Face {
  constructor({ iris = "#4fb58c", brow = "#2b1a24", lash = "#1d1220", girl = false, old = false, freckles = false, eye = 1, toy = false }) {
    Object.assign(this, { iris, brow, lash, girl, old, freckles, eye, toy, key: "" });
    this.c = document.createElement("canvas"); this.c.width = W; this.c.height = H; this.g = this.c.getContext("2d");
    this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8; this.draw(mood("neutral"), 0, 0);
  }
  draw(m, lx, ly) {
    const q = (x) => Math.round(x * 40), key = [...Object.keys(B).map((k) => q(m[k])), q(lx * 1.5), q(ly * 1.5)].join(); if (key === this.key) return; this.key = key;
    const g = this.g; g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = "round"; const cx = W / 2, ey = H * 0.5, ex = 0.128 * U;
    if (this.toy) { this.drawToy(g, m, cx, lx, ly); this.tex.needsUpdate = true; return; }
    // blush: soft patch plus three little strokes
    for (const s of [-1, 1]) { const x = cx + s * 0.188 * U, y = ey + 0.09 * U, r = 0.052 * U, gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, `rgba(255,90,90,${0.42 * m.bl})`); gr.addColorStop(1, "rgba(255,90,90,0)"); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.strokeStyle = `rgba(214,70,66,${0.6 * m.bl})`; g.lineWidth = 4; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(x + i * 15 + 5, y - 9); g.lineTo(x + i * 15 - 5, y + 9); g.stroke(); } }
    if (this.freckles) { g.fillStyle = "rgba(150,80,50,.5)"; for (const s of [-1, 1]) for (const [a, b] of [[0.06, 0.066], [0.082, 0.08], [0.1, 0.064]]) { g.beginPath(); g.arc(cx + s * a * U, ey + b * U, 4, 0, 7); g.fill(); } }
    for (const s of [-1, 1]) this.oneEye(g, cx + s * ex, ey, s, m, lx, ly);
    // nose
    g.fillStyle = "rgba(255,255,255,.75)"; g.beginPath(); g.ellipse(cx + 2, ey + 0.066 * U, 6, 4.5, 0, 0, 7); g.fill(); g.strokeStyle = "rgba(130,60,40,.4)"; g.lineWidth = 4; g.beginPath(); g.arc(cx, ey + 0.066 * U, 11, 0.5, PI - 0.5); g.stroke();
    this.mouth(g, cx, ey + 0.128 * U, m);
    if (this.old) { g.strokeStyle = "rgba(120,60,40,.35)"; g.lineWidth = 4; for (const s of [-1, 1]) { for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(cx + s * 0.216 * U, ey - 6 + i * 20, 18, s > 0 ? -0.5 : PI - 0.5, s > 0 ? 0.5 : PI + 0.5); g.stroke(); } g.beginPath(); g.arc(cx + s * 0.128 * U, ey + 0.075 * U, 0.05 * U, 0.6, PI - 0.6); g.stroke(); } }
    this.tex.needsUpdate = true;
  }
  drawToy(g, m, cx, lx, ly) { // simple toy face: round eyes, thick brows, one bold mouth
    const ey = H * 0.42, R = 0.062 * U * this.eye, ink = "#1b1420";
    for (const s of [-1, 1]) { const x = cx + s * 0.135 * U, bx = x + s * 0.052 * U, by = ey + 0.108 * U; g.fillStyle = `rgba(255,120,110,${0.4 * m.bl})`; g.beginPath(); g.ellipse(bx, by, 0.036 * U, 0.02 * U, 0, 0, 7); g.fill();
      g.save(); g.translate(x, ey); g.save(); g.translate(0, -R * 1.62 - m.br * 22); g.rotate(-m.an * 0.42 * s); g.strokeStyle = this.brow; g.lineWidth = 19; g.beginPath(); g.moveTo(-R * 0.8, 3); g.quadraticCurveTo(0, -9, R * 0.8, 3); g.stroke(); g.restore();
      if (Math.abs(m.arc) > 0.55) { g.strokeStyle = ink; g.lineWidth = 17; g.beginPath(); g.moveTo(-R * 0.85, m.arc > 0 ? 14 : -6); g.quadraticCurveTo(0, m.arc > 0 ? -R * 1.1 : R * 0.8, R * 0.85, m.arc > 0 ? 14 : -6); g.stroke(); }
      else { const o = cl(m.lid * (1 - Math.abs(m.arc) * 0.9), 0.07, 1.2); g.beginPath(); g.ellipse(0, 0, R, R * 1.12 * o, 0, 0, 7); g.fillStyle = "#fff"; g.fill(); g.save(); g.clip(); const px = cl(lx, -1, 1) * R * 0.4, py = -cl(ly, -1, 1) * R * 0.4; g.fillStyle = this.iris; g.beginPath(); g.arc(px, py, R * 0.7, 0, 7); g.fill(); g.fillStyle = ink; g.beginPath(); g.arc(px, py, R * 0.5 * m.pu, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(px - R * 0.24, py - R * 0.28, R * 0.2, 0, 7); g.fill(); g.restore(); g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.ellipse(0, 0, R, R * 1.12 * o, 0, 0, 7); g.stroke(); if (this.girl) { g.lineWidth = 9; for (const k of [0.25, 0.6]) { g.beginPath(); g.moveTo(s * Math.cos(k) * R, -Math.sin(k) * R * o * 1.1); g.lineTo(s * Math.cos(k) * R * 1.4, -Math.sin(k) * R * o * 1.1 - 14); g.stroke(); } } }
      this.tears(g, R * 0.7, R, s, { ...m, te: m.te }); g.restore(); }
    const w = 0.088 * U * m.mw, c = m.mc * 0.04 * U, o = m.mo * 0.12 * U; g.save(); g.translate(cx, ey + 0.165 * U); g.strokeStyle = ink; g.lineWidth = 13;
    if (m.mo < 0.07) { g.beginPath(); g.moveTo(-w, -c * 0.7); g.quadraticCurveTo(0, c * 1.4, w, -c * 0.7); g.stroke(); g.restore(); return; }
    const y0 = -c * 0.6, M = new Path2D(); if (m.mc >= 0) { M.moveTo(-w, y0); M.quadraticCurveTo(0, y0 + c * 0.7, w, y0); M.bezierCurveTo(w * 0.95, o + c, -w * 0.95, o + c, -w, y0); } else M.ellipse(0, o * 0.25, w * 0.72, o * 0.62 + 8, 0, 0, 7); M.closePath(); g.fillStyle = "#6e1526"; g.fill(M); g.save(); g.clip(M); g.fillStyle = "#ff7a80"; g.beginPath(); g.ellipse(0, o * 0.92, w * 0.6, o * 0.42, 0, 0, 7); g.fill(); if (m.mc >= 0) { g.fillStyle = "#fff"; g.fillRect(-w, y0 - 20, 2 * w, 20 + 0.02 * U + c * 0.35); } g.restore(); g.stroke(M); g.restore();
  }
  oneEye(g, x, y, s, m, lx, ly) {
    const w = 0.057 * U * this.eye, h = 0.066 * U * this.eye; g.save(); g.translate(x, y);
    const by = -h * 1.5 - m.br * 20, a = -m.an * 0.34 * s; // brow: + angry (inner end down), - sad (inner end up)
    g.save(); g.translate(s * 3, by); g.rotate(a); g.fillStyle = this.brow; g.beginPath(); g.moveTo(-w * 0.95 * s, 5); g.quadraticCurveTo(0, -17, w * 1.0 * s, 1); g.quadraticCurveTo(0, -3, -w * 0.95 * s, 5 + 9); g.fill(); g.restore();
    if (Math.abs(m.arc) > 0.55) { g.strokeStyle = this.lash; g.lineWidth = 13; g.beginPath(); if (m.arc > 0) { g.moveTo(-w * 0.95, 12); g.quadraticCurveTo(0, -h * 0.95, w * 0.95, 12); } else { g.moveTo(-w * 0.95, 0); g.quadraticCurveTo(0, h * 0.62, w * 0.95, 0); } g.stroke(); if (this.girl) { g.lineWidth = 7; for (const k of [0.8, 1.0]) { g.beginPath(); g.moveTo(s * w * k * 0.95, m.arc > 0 ? 6 : 4); g.lineTo(s * (w * k + 13), (m.arc > 0 ? 6 : 4) - 9 + (1 - k) * -20); g.stroke(); } } this.tears(g, w, h, s, m); g.restore(); return; }
    const o = cl(m.lid * (1 - Math.abs(m.arc) * 0.9), 0.04, 1.25), up = -h * (2 * Math.min(o, 1.12) - 1) - 0, ti = m.an * 8 * s;
    const shape = () => { g.beginPath(); g.moveTo(-w, h * 0.1); g.bezierCurveTo(-w * 0.94, up * 1.18 + ti, w * 0.94, up * 1.18 - ti, w, h * 0.1); g.bezierCurveTo(w * 0.86, h * 1.18, -w * 0.86, h * 1.18, -w, h * 0.1); };
    g.save(); shape(); g.fillStyle = "#fffdfb"; g.fill(); g.clip();
    const ix = cl(lx, -1, 1) * w * 0.42 - s * 2, iy = cl(ly, -1, 1) * -h * 0.34 + 4, rx = w * 0.64, ry = h * 0.83; // iris
    const G = g.createLinearGradient(0, iy - ry, 0, iy + ry); G.addColorStop(0, shadeHex(this.iris, 0.34)); G.addColorStop(0.45, this.iris); G.addColorStop(1, shadeHex(this.iris, 1.65)); g.fillStyle = G; g.beginPath(); g.ellipse(ix, iy, rx, ry, 0, 0, 7); g.fill();
    g.strokeStyle = "rgba(255,255,255,.28)"; g.lineWidth = 3; for (let i = 0; i < 20; i++) { const q = (i / 20) * 2 * PI; if (Math.sin(q) < -0.1) continue; g.beginPath(); g.moveTo(ix + Math.cos(q) * rx * 0.55, iy + Math.sin(q) * ry * 0.55); g.lineTo(ix + Math.cos(q) * rx * 0.86, iy + Math.sin(q) * ry * 0.86); g.stroke(); }
    g.strokeStyle = shadeHex(this.iris, 0.28); g.lineWidth = 6; g.beginPath(); g.ellipse(ix, iy, rx - 2, ry - 2, 0, 0, 7); g.stroke();
    g.fillStyle = "#170d18"; g.beginPath(); g.ellipse(ix, iy - 1, rx * 0.44 * m.pu, ry * 0.46 * m.pu, 0, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(ix - rx * 0.32, iy - ry * 0.4, rx * 0.27, ry * 0.25, -0.3, 0, 7); g.fill(); g.globalAlpha = 0.85; g.beginPath(); g.ellipse(ix + rx * 0.36, iy + ry * 0.42, rx * 0.14, ry * 0.12, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    const sh = g.createLinearGradient(0, up, 0, up + h * 0.62); sh.addColorStop(0, "rgba(60,30,70,.5)"); sh.addColorStop(1, "rgba(60,30,70,0)"); g.fillStyle = sh; g.fillRect(-w, -h * 1.4, 2 * w, h * 2.6);
    if (m.te > 0.2) { g.fillStyle = `rgba(190,228,255,${0.6 * m.te})`; g.beginPath(); g.ellipse(0, h * 0.86, w * 0.8, h * 0.2, 0, 0, 7); g.fill(); } g.restore();
    // upper lash, crease, lower line
    g.strokeStyle = this.lash; g.lineWidth = this.girl ? 13 : 10; g.beginPath(); g.moveTo(-w * 1.0, h * 0.08); g.bezierCurveTo(-w * 0.94, up * 1.2 + ti, w * 0.94, up * 1.2 - ti, w * 1.0, h * 0.08); g.stroke();
    g.lineWidth = this.girl ? 9 : 6; g.beginPath(); g.moveTo(s * w, h * 0.02); g.lineTo(s * (w + (this.girl ? 15 : 8)), h * 0.02 - (this.girl ? 13 : 5)); g.stroke(); if (this.girl) { g.beginPath(); g.moveTo(s * w * 0.88, -h * 0.34 * o); g.lineTo(s * (w * 0.88 + 13), -h * 0.34 * o - 14); g.stroke(); }
    g.strokeStyle = "rgba(120,60,50,.5)"; g.lineWidth = 3.5; g.beginPath(); g.moveTo(-w * 0.72, up * 0.86 - 13); g.quadraticCurveTo(0, up * 1.02 - 21, w * 0.72, up * 0.86 - 13); g.stroke(); g.strokeStyle = "rgba(70,35,45,.55)"; g.lineWidth = 4; g.beginPath(); g.moveTo(-w * 0.55, h * 0.82); g.quadraticCurveTo(0, h * 0.98, w * 0.55, h * 0.82); g.stroke();
    this.tears(g, w, h, s, m); g.restore();
  }
  tears(g, w, h, s, m) { if (m.te < 0.3) return; const k = cl((m.te - 0.3) / 0.7), x = s * w * 0.5, y0 = h * 0.8, y1 = y0 + 78 * k; const G = g.createLinearGradient(0, y0, 0, y1); G.addColorStop(0, "rgba(170,220,255,.25)"); G.addColorStop(1, "rgba(150,212,255,.95)"); g.fillStyle = G; g.beginPath(); g.moveTo(x - 5, y0); g.lineTo(x + 5, y0); g.quadraticCurveTo(x + 13, y1, x, y1 + 11); g.quadraticCurveTo(x - 13, y1, x - 5, y0); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x - 3, y1, 3.5, 0, 7); g.fill(); }
  mouth(g, x, y, m) {
    const w = 0.047 * U * m.mw, c = m.mc * 0.022 * U, o = m.mo * 0.062 * U; g.save(); g.translate(x, y);
    if (m.mo < 0.07) { g.strokeStyle = "#6e2a2c"; g.lineWidth = 8; g.beginPath(); g.moveTo(-w, -c * 0.75); g.quadraticCurveTo(0, c * 1.25, w, -c * 0.75); g.stroke(); g.restore(); return; }
    const top = m.mc > 0 ? c * 0.35 : -o * 0.42 + c * -0.2, sideY = -c * 0.7; const M = new Path2D(); M.moveTo(-w, sideY); M.quadraticCurveTo(0, top, w, sideY); M.bezierCurveTo(w * 0.92, o + Math.max(0, c) * 0.9, -w * 0.92, o + Math.max(0, c) * 0.9, -w, sideY); M.closePath(); g.fillStyle = "#7a1f2b"; g.fill(M); g.save(); g.clip(M);
    g.fillStyle = "#ff8a8a"; g.beginPath(); g.ellipse(0, o * 1.02 + Math.max(0, c) * 0.6, w * 0.62, o * 0.5, 0, 0, 7); g.fill(); g.fillStyle = "#fff"; if (m.mc > -0.2) { g.beginPath(); g.moveTo(-w, sideY - 8); g.quadraticCurveTo(0, top - 8, w, sideY - 8); g.lineTo(w, sideY + 5); g.quadraticCurveTo(0, top + 13, -w, sideY + 5); g.fill(); } g.restore();
    g.strokeStyle = "#5a1a22"; g.lineWidth = 6; g.stroke(M); g.restore();
  }
}
export function shadeHex(h, k) { const c = new THREE.Color(h); const f = (v) => Math.round(255 * cl(k > 1 ? v + (1 - v) * (k - 1) : v * k)); const s = c.convertLinearToSRGB(); return `rgb(${f(s.r)},${f(s.g)},${f(s.b)})`; }
