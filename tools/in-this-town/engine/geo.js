// geo.js: shared shapes, fabrics and materials.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { V, C, PI, cl, mix, hsh } from "./core.js";

export const RB = (w, h, d, r = 0.03, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
export const tr = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); return g; };
export const paint = (g, c) => { const q = C(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); g.setAttribute("color", new THREE.BufferAttribute(a, 3)); return g; };
export const merge = (list) => {
  const col = list.some((g) => g.attributes.color);
  return mergeGeometries(list.map((g0) => { const g = g0.index ? g0.toNonIndexed() : g0; for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) g.deleteAttribute(k); g.morphAttributes = {}; if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (col && !g.attributes.color) paint(g, "#fff"); return g; }));
};
// patterns keep one real-world size on every piece of cloth
export const boxUV = (g, s = 1) => { const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); const [a, b] = az >= ax && az >= ay ? [p.getX(i), p.getY(i)] : ax >= ay ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getZ(i)]; uv[i * 2] = a / s; uv[i * 2 + 1] = b / s; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); return g; };
// wider at the bottom (k>1) or the top (k<1): skirts, coats, lamp shades
export const taper = (g, k, ky = k) => { g.computeBoundingBox(); const { min, max } = g.boundingBox, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = (max.y - p.getY(i)) / (max.y - min.y); p.setX(i, p.getX(i) * mix(1, k, u)); p.setZ(i, p.getZ(i) * mix(1, ky, u)); } g.computeVertexNormals(); return g; };

export const canvasTex = (w, h, draw, { srgb = true, repeat = true } = {}) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
const weave = canvasTex(128, 128, (c) => { c.fillStyle = "#808080"; c.fillRect(0, 0, 128, 128); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? "#a4a4a4" : "#5e5e5e"; c.beginPath(); c.ellipse(x * 8 + 4, y * 8 + 4, 3.6, 2.6, (x + y) % 2 ? 0.6 : -0.6, 0, 7); c.fill(); } }, { srgb: false });
const PATTERN = {
  plaid: (c, s, a, b) => { c.fillStyle = a; c.fillRect(0, 0, s, s); c.globalAlpha = 0.42; c.fillStyle = b; c.fillRect(0, 0, s * 0.32, s); c.fillRect(0, 0, s, s * 0.32); c.globalAlpha = 0.75; c.fillRect(s * 0.62, 0, s * 0.045, s); c.fillRect(0, s * 0.62, s, s * 0.045); c.globalAlpha = 1; },
  stripes: (c, s, a, b) => { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; c.fillRect(0, 0, s, s / 2); },
  pin: (c, s, a, b) => { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; c.fillRect(0, 0, s * 0.12, s); },
  dots: (c, s, a, b) => { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; for (const [x, y] of [[0.25, 0.25], [0.75, 0.75]]) { c.beginPath(); c.arc(x * s, y * s, s * 0.11, 0, 7); c.fill(); } },
  stars: (c, s, a, b) => { c.fillStyle = a; c.fillRect(0, 0, s, s); c.fillStyle = b; for (const [x, y, r] of [[0.25, 0.3, 0.1], [0.72, 0.74, 0.075]]) { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * 0.45 : r, an = (i / 10) * 2 * PI - PI / 2; c.lineTo((x + Math.cos(an) * q) * s, (y + Math.sin(an) * q) * s); } c.fill(); } },
};
const cache = new Map();
// cloth("#c33") or cloth("#c33", "plaid", "#fff")
export const cloth = (color, pattern, b = "#ffffff", size) => { const key = ["cloth", color, pattern, b, size].join(); if (!cache.has(key)) { const m = new THREE.MeshStandardMaterial({ color: pattern ? "#fff" : color, roughness: 0.82, bumpMap: weave, bumpScale: 0.6 }); m.userData.env = 0.6; if (pattern) { m.map = canvasTex(256, 256, (c, s) => PATTERN[pattern](c, s, color, b)); m.bumpMap = null; } m.userData.uv = pattern ? size || { plaid: 0.17, stripes: 0.075, pin: 0.05, dots: 0.12, stars: 0.22 }[pattern] : 0.09; cache.set(key, m); } return cache.get(key); };
export const plastic = (color, o = {}) => { const key = "p" + color + JSON.stringify(o); if (!cache.has(key)) { const { env = 1, ...q } = o; const m = new THREE.MeshStandardMaterial({ color, roughness: 0.42, ...q }); m.userData.env = env; cache.set(key, m); } return cache.get(key); };
export const metal = (color = "#e8b23a") => plastic(color, { metalness: 0.85, roughness: 0.28, env: 2.2 });
export const glow = (color, k = 1.6) => { const key = "g" + color + k; if (!cache.has(key)) cache.set(key, new THREE.MeshBasicMaterial({ color: C(color).multiplyScalar(k) })); return cache.get(key); };
export const vcol = (o = {}) => { const key = "v" + JSON.stringify(o); if (!cache.has(key)) { const { env = 0.8, ...q } = o; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...q }); m.userData.env = env; cache.set(key, m); } return cache.get(key); };
export const mesh = (g, m, x = 0, y = 0, z = 0, shadow = true) => { if (m.userData.uv && !g.userData.uvd) { boxUV(g, m.userData.uv); g.userData.uvd = 1; } const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; return o; };
export const group = (...kids) => { const g = new THREE.Group(); kids.flat().forEach((k) => k && g.add(k)); return g; };

// one glossy sculpted lock: a tapered, slightly ridged sweep along a few points
export function lock(pts, w, th, center, col, { root = 0.55, tip = 1.35, seg = 9, round = 0.5, sides = 8 } = {}) {
  const cv = new THREE.CatmullRomCurve3(pts), P = [], N = [], K = [], ix = [], c0 = C(col);
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, p = cv.getPoint(u), T = cv.getTangent(u).normalize(); let O = p.clone().sub(center); O.addScaledVector(T, -O.dot(T)); if (O.lengthSq() < 1e-6) O = V(0, 0, 1); O.normalize(); const B = T.clone().cross(O).normalize();
    const f = Math.min(1, 0.62 + u * 2.2) * Math.pow(Math.max(0, 1 - u ** 1.7), round) + 0.02, shade = mix(root, tip, u ** 0.8);
    for (let j = 0; j < sides; j++) { const a = (j / sides) * 2 * PI, x = Math.cos(a), y = Math.sin(a), rid = y > 0 ? 1.25 - 0.5 * Math.abs(x) : 0.7; const q = p.clone().addScaledVector(B, x * w * 0.5 * f).addScaledVector(O, y * rid * th * 0.5 * f); P.push(q.x, q.y, q.z); const n = B.clone().multiplyScalar(x / w).addScaledVector(O, y / th).normalize(); N.push(n.x, n.y, n.z); const s = shade * (0.86 + 0.2 * Math.max(0, y)); K.push(c0.r * s, c0.g * s, c0.b * s); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + ((j + 1) % sides), c = a + sides, d = b + sides; ix.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix); return g;
}
export { THREE };
