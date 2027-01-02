// character.js: block-body people with painted faces, sculpted hair, layered clothes, bending arms and legs.
//   const dad = makeChar({ hair: { style: "side", color: "#3a2118" }, top: { kind: "waistcoat", color: "#e07b2a", pattern: "plaid" }, moustache: true });
//   dad.at(0, 0, 0, 0.2).face("happy").pose({ L: V(0.4, 0.9, 0.3), head: [0.1, 0, 0] }).tick(t);
// Axes in body space: +x is the character's LEFT, +y up, +z the way they face. Metres. `size` scales everything.
import * as THREE from "three";
import { V, C, PI, cl, mix, hsh, noise1, LAYER_COLOR } from "./core.js";
import { RB, tr, paint, merge, taper, cloth, plastic, metal, vcol, mesh, group, lock, canvasTex } from "./geo.js";
import { Face, mood, mixMood } from "./face.js";
import * as anime from "./anime.js";

const HW = 0.31, HH = 0.262, HD = 0.255, HR = 0.105, SHY = 0.945, SHX = 0.318, L1 = 0.215, L2 = 0.205, HIP = 0.545, TH = 0.24, SN = 0.215;
export const PEOPLE = [];
export const beginPeople = () => PEOPLE.forEach((p) => { p.g.visible = false; p.reset(); });
export const REST = { L: V(0.405, 0.535, 0.05), R: V(-0.405, 0.535, 0.05) };

function faceGeo() { // a patch that hugs the rounded front of the head
  const w = 0.56, h = 0.44, nx = 36, ny = 28, g = new THREE.PlaneGeometry(w, h, nx, ny), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) - 0.0, dx = Math.max(0, Math.abs(x) - (HW - HR)), dy = Math.max(0, Math.abs(y) - (HH - HR)); p.setXYZ(i, x * 1.004, y * 1.004, HD - HR + Math.sqrt(Math.max(0.0004, HR * HR - dx * dx - dy * dy)) + 0.0035); }
  g.computeVertexNormals(); return g;
}
let FG = null, AG = null, shadowM = null;

// ---------- hair
const Z = V(0, 0.02, -0.03);
function hairGeo({ style = "spiky", color = "#241528" }) {
  const G = [], L = (pts, w, th, o) => G.push(lock(pts.map((q) => V(...q)), w, th, Z, color, o)), dk = C(color).multiplyScalar(0.72), cap = (w, h, d, x, y, z, r = 0.09) => G.push(paint(tr(RB(w, h, d, r, 4), x, y, z), dk));
  const fringe = (n, y1, sweep, w = 0.125, bulge = 0.055, jit = 0.03) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), x = mix(-0.27, 0.27, u), e = Math.abs(u - 0.5) * 2, dy = jit * (hsh(i * 3.7) - 0.5) * 2 - e * 0.05; L([[x * 0.8, 0.3, -0.04], [x * 0.98, 0.318, 0.13], [x + sweep * 0.1, 0.296, 0.235], [x + sweep * 0.35, 0.215, 0.285 + bulge * 0.35], [x + sweep, y1 + dy, 0.272 + bulge * 0.35]], w, 0.062); } };
  const sides = (len, n = 4, out = 0.02, w = 0.13) => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const z = mix(0.2, -0.2, i / (n - 1)); L([[s * 0.15, 0.3, z * 0.8], [s * 0.285, 0.285, z], [s * 0.338, 0.17, z], [s * 0.342, 0.02 - len * 0.3, z], [s * (0.33 + out), -len - 0.03 * hsh(i + s), z + 0.015]], w, 0.06); } };
  const back = (len, n = 6, w = 0.14, out = 0.0) => { for (let i = 0; i < n; i++) { const x = mix(-0.27, 0.27, i / (n - 1)); L([[x * 0.8, 0.31, -0.02], [x, 0.29, -0.2], [x * 1.02, 0.16, -0.295], [x * 1.04, 0.0 - len * 0.25, -0.31], [x * 1.02, -len - 0.03 * hsh(i * 1.7), -0.285 - out]], w, 0.075); } };
  const crown = (n, up, len = 0.17, lean = 0, w = 0.13) => { for (let r = 0; r < 3; r++) for (let i = 0; i < n; i++) { const x = mix(-0.25, 0.25, i / (n - 1)) + (r % 2) * 0.03, z = 0.13 - r * 0.15, k = hsh(i * 5 + r * 11); L([[x * 0.8, 0.235, z], [x, 0.29 + up * 0.35, z - 0.01], [x * 1.16 + lean * 0.4, 0.29 + up * (0.62 + 0.28 * k), z - 0.03], [x * 1.4 + lean, 0.27 + up * (0.85 + 0.45 * k), z - 0.05 - len * 0.2]], w, 0.085, { round: 0.75 }); } };
  const part = (sx = -0.12, y1 = 0.1) => { for (let i = 0; i < 7; i++) { const u = i / 6, x0 = sx, x1 = u < 0.28 ? mix(-0.315, -0.2, u / 0.28) : mix(-0.1, 0.32, (u - 0.28) / 0.72), y = y1 + 0.05 * Math.abs(x1) * -1.4 + 0.02 * hsh(i); L([[x0 + (x1 - x0) * 0.1, 0.3, 0.02], [x0 + (x1 - x0) * 0.42, 0.315, 0.2], [x0 + (x1 - x0) * 0.85, 0.225, 0.3], [x1, y, 0.285]], 0.13, 0.06); } };
  if (style !== "bald") { cap(0.648, 0.17, 0.545, 0, 0.21, -0.012); cap(0.652, 0.47, 0.3, 0, 0.045, -0.145); }
  if (style === "spiky") { fringe(8, 0.075, 0.03); sides(0.06, 4); back(0.16, 7); crown(6, 0.15, 0.17, 0.02); }
  else if (style === "messy") { fringe(7, 0.06, -0.05, 0.14, 0.07, 0.045); sides(0.1, 4, 0.045); back(0.18, 6, 0.15, 0.03); crown(5, 0.11, 0.2, -0.05, 0.16); }
  else if (style === "short") { fringe(8, 0.125, 0.015, 0.11, 0.03, 0.012); sides(0.01, 5, 0); back(0.1, 7, 0.12); crown(6, 0.06, 0.1, 0, 0.13); }
  else if (style === "side") { for (let i = 0; i < 9; i++) { const x = mix(-0.29, 0.29, i / 8); L([[x, 0.165, 0.262], [x * 1.02 + 0.015, 0.285, 0.285], [x * 1.03 + 0.03, 0.375, 0.12], [x * 1.0 + 0.04, 0.33, -0.12], [x, 0.23, -0.29]], 0.092, 0.09, { round: 0.3, seg: 12 }); } sides(0.02, 5, 0, 0.11); back(0.13, 7, 0.12); }
  else if (style === "part") { part(); sides(0.05, 4); back(0.15, 6); crown(5, 0.05, 0.08, 0.02, 0.15); }
  else if (style === "bob") { fringe(8, 0.085, 0.0, 0.115, 0.05, 0.012); sides(0.24, 5, 0.03, 0.135); back(0.27, 7, 0.14, 0.02); crown(5, 0.045, 0.06, 0, 0.17); }
  else if (style === "long") { part(-0.06, 0.07); sides(0.4, 5, 0.03, 0.14); back(0.62, 7, 0.145, 0.03); crown(5, 0.05, 0.06, 0, 0.17); }
  else if (style === "ponytail" || style === "pigtails" || style === "bun") {
    fringe(8, 0.085, 0.02, 0.115, 0.05, 0.02); sides(0.12, 4, 0.0); back(0.1, 6); crown(5, 0.045, 0.06, 0, 0.17);
    const tail = (x, y, z, dx, n = 6) => { for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI; L([[x, y, z], [x + dx * 0.6 + Math.cos(a) * 0.05, y + 0.03 + Math.sin(a) * 0.03, z - 0.09], [x + dx + Math.cos(a) * 0.075, y - 0.22, z - 0.1 + Math.sin(a) * 0.06], [x + dx * 0.9 + Math.cos(a) * 0.03, y - 0.44 - 0.04 * hsh(i), z - 0.05]], 0.11, 0.09); } };
    if (style === "ponytail") tail(0, 0.2, -0.3, 0); else if (style === "pigtails") { tail(0.33, 0.14, -0.08, 0.14); tail(-0.33, 0.14, -0.08, -0.14); } else { G.push(paint(tr(new THREE.SphereGeometry(0.13, 20, 14), 0, 0.36, -0.1), C(color).multiplyScalar(0.95))); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI; L([[Math.cos(a) * 0.12, 0.36 + Math.sin(a) * 0.0, -0.1 + Math.sin(a) * 0.12], [0.02, 0.5, -0.1], [-Math.cos(a) * 0.12, 0.36, -0.1 - Math.sin(a) * 0.12]], 0.07, 0.03, { round: 0.2 }); } }
  } else if (style === "curly") { for (let i = 0; i < 74; i++) { const u = hsh(i * 2.3), a = hsh(i * 7.1) * 2 * PI, y = mix(-0.08, 0.33, u), top = y > 0.27, rr = top ? Math.sqrt(hsh(i * 3.3)) : 1; let x = Math.cos(a) * 0.32 * rr, z = Math.sin(a) * 0.27 * rr; if (z > 0.12 && y < 0.15) continue; const s = 0.062 + 0.03 * hsh(i * 9.1), k = 0.75 + 0.5 * hsh(i * 4.9); G.push(paint(tr(new THREE.SphereGeometry(s, 12, 9), x, y, z), C(color).multiplyScalar(k))); } for (let i = 0; i < 8; i++) G.push(paint(tr(new THREE.SphereGeometry(0.068, 12, 9), mix(-0.27, 0.27, i / 7), 0.195 + 0.03 * hsh(i), 0.255), C(color).multiplyScalar(0.8 + 0.5 * hsh(i + 9)))); }
  else if (style === "bald") sides(0.02, 4, 0.01, 0.1), back(0.12, 6, 0.12);
  return merge(G);
}
const beardGeo = (color, len = 0.24, low = 0) => { const G = [], side = (z) => { for (const s of [-1, 1]) G.push(lock([V(s * 0.31, 0.06, 0.16), V(s * 0.325, -0.1, 0.18), V(s * 0.27, -0.26, 0.22 + z)], 0.12, 0.07, Z, color, { root: 0.8, tip: 1.05 })); };
  if (low) { for (const row of [1, 0]) for (let i = 0; i < 10 - row; i++) { const x = mix(-0.275, 0.275, (i + row * 0.5) / 9), e = 1 - Math.abs(x) / 0.36; G.push(lock([V(x, -0.185 - 0.05 * row - 0.015 * e, 0.272 - 0.02 * row), V(x * 1.02, -0.25 - 0.04 * row, 0.305 - 0.02 * row), V(x * 0.97, -0.3 - 0.05 * row - len * (0.25 + 0.75 * e), 0.283 - 0.02 * row)], 0.115, 0.07, Z, color, { root: 0.85, tip: 1.12 })); } side(0); return merge(G); } // short full beard: the mouth stays free
  for (let i = 0; i < 9; i++) { const x = mix(-0.27, 0.27, i / 8), e = 1 - Math.abs(x) / 0.34; G.push(lock([V(x * 1.02, -0.07 - 0.06 * e, 0.262 - 0.02 * Math.abs(x)), V(x * 1.0, -0.19, 0.3), V(x * 0.74, -0.2 - len * (0.35 + 0.65 * e), 0.275)], 0.105, 0.08, Z, color, { root: 0.85, tip: 1.15 })); } side(0); return merge(G); };
const stacheGeo = (color, big = 1) => merge([-1, 1].flatMap((s) => [lock([V(-s * 0.022, -0.09, 0.274), V(s * 0.055 * big, -0.092, 0.29), V(s * 0.11 * big, -0.12, 0.28), V(s * 0.155 * big, -0.095, 0.268)], 0.06, 0.05, Z, color, { root: 0.85, tip: 1.2 })]));

// ---------- small picture on clothes
const decal = (kind, color) => { const t = canvasTex(256, 256, (c) => { c.translate(128, 128); c.fillStyle = c.strokeStyle = color; c.lineJoin = c.lineCap = "round"; if (kind === "bolt") { c.beginPath(); [[20, -100], [-60, 14], [-8, 14], [-26, 100], [60, -22], [6, -22]].forEach((p) => c.lineTo(...p)); c.closePath(); c.fill(); } else if (kind === "star") { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 45 : 100, a = (i / 10) * 2 * PI - PI / 2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.lineWidth = 14; c.stroke(); c.fill(); } else if (kind === "heart") { c.beginPath(); c.moveTo(0, 84); c.bezierCurveTo(-140, -20, -70, -120, 0, -44); c.bezierCurveTo(70, -120, 140, -20, 0, 84); c.fill(); } else { c.font = "900 150px NunitoV, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(kind, 0, 8); } }, { repeat: false }); return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }); };

// ---------- clothes. Each top returns { torso: meshes, sleeve material, cuff }
function dress(o, skin) {
  const T = [], a = o.top || { kind: "tee" }, m = cloth(a.color || "#3aa0c8", a.pattern, a.color2), tee = cloth(a.tee || "#f6efe2", a.teePattern, a.teeColor2), trim = a.trim ? cloth(a.trim) : m, gold = metal(a.metal || "#e8b23a"); let sleeve = m, cuff = trim, short = false; const add = (g, mt, x = 0, y = 0, z = 0) => T.push(mesh(g, mt, x, y, z));
  const torso = (mt, w = 0.5, d = 0.28) => add(RB(w, 0.53, d, 0.075, 4), mt, 0, 0.785, 0);
  const collar = (mt, y = 1.02, open = 0.05) => { for (const s of [-1, 1]) T.push(mesh(tr(RB(0.17, 0.075, 0.04, 0.016), 0, 0, 0, -0.5, s * 0.22, s * -0.42), mt, s * (0.085 + open), y - 0.02, 0.15)); };
  const buttons = (n, y0, y1, x = 0, z = 0.158, mt = gold) => { for (let i = 0; i < n; i++) T.push(mesh(tr(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 14), 0, 0, 0, PI / 2), mt, x, mix(y0, y1, n > 1 ? i / (n - 1) : 0), z)); };
  const open = (gap, hem = 0.53, len = 0.55, k = 1) => { // jacket body: back shell plus two front panels
    add(taper(RB(0.545, len, 0.255, 0.07, 4), k), m, 0, hem + len / 2 - 0.005, -0.04); const pw = 0.2725 - gap / 2; for (const s of [-1, 1]) { add(taper(RB(pw, len, 0.075, 0.03, 3), mix(1, k, 0.5)), m, s * (gap / 2 + pw / 2), hem + len / 2 - 0.005, 0.128 + (k - 1) * 0.06); if (a.trim) { add(RB(0.02, len - 0.02, 0.085, 0.009), trim, s * (gap / 2 + 0.008), hem + len / 2 - 0.005, 0.13 + (k - 1) * 0.06); } } };
  if (o.toy) { // toy body: one wide block with painted-on details
    const Tz = 0.166; add(RB(0.6, 0.56, 0.32, 0.045, 4), m, 0, 0.775, 0); add(RB(0.612, 0.05, 0.332, 0.02), trim, 0, 0.525, 0); cuff = trim;
    if (a.kind === "hoodie") { for (const s of [-1, 1]) add(RB(0.016, 0.17, 0.014, 0.006), plastic(a.string || "#fff"), s * 0.05, 0.93, Tz); add(RB(0.44, 0.13, 0.4, 0.06, 4), m, 0, 1.03, -0.02); add(RB(0.32, 0.15, 0.03, 0.03), m, 0, 0.62, Tz); }
    else if (["jacket", "coat", "cardigan", "waistcoat"].includes(a.kind)) { add(RB(0.19, 0.545, 0.02, 0.008), tee, 0, 0.79, 0.156); for (const s of [-1, 1]) add(RB(0.03, 0.55, 0.026, 0.01), trim, s * 0.105, 0.78, 0.158); collar(trim, 1.035, 0.07); if (a.kind === "coat") add(RB(0.63, 0.2, 0.35, 0.045, 4), m, 0, 0.47, 0); }
    else if (a.kind === "dress") add(taper(RB(0.62, 0.32, 0.36, 0.045, 4), 1.2, 1.25), m, 0, 0.42, 0); else if (a.kind === "apron") { add(RB(0.42, 0.5, 0.03, 0.03), cloth(a.apron || "#fff3dd"), 0, 0.72, 0.16); add(RB(0.625, 0.04, 0.345, 0.015), cloth(a.apron || "#fff3dd"), 0, 0.72, 0); } else { add(RB(0.26, 0.05, 0.24, 0.02), trim, 0, 1.05, 0.02); short = a.short !== false; cuff = trim; }
  } else switch (a.kind) {
    case "jacket": torso(tee); open(a.gap ?? 0.17); collar(m, 1.03, 0.055); add(RB(0.555, 0.05, 0.27, 0.022), trim, 0, 0.545, -0.036); for (const s of [-1, 1]) { add(RB(0.19, 0.05, 0.085, 0.022), trim, s * 0.18, 0.545, 0.128); T.push(mesh(tr(RB(0.09, 0.016, 0.02, 0.007), 0, 0, 0, 0, 0, s * -0.32), trim, s * 0.185, 0.69, 0.168)); } break;
    case "hoodie": add(RB(0.545, 0.55, 0.325, 0.09, 4), m, 0, 0.795, 0); add(RB(0.47, 0.17, 0.2, 0.08, 4), m, 0, 1.0, -0.15); add(RB(0.34, 0.15, 0.05, 0.03), m, 0, 0.66, 0.158); add(RB(0.555, 0.055, 0.335, 0.025), trim, 0, 0.55, 0); for (const s of [-1, 1]) { add(RB(0.014, 0.13, 0.014, 0.006), cloth("#fff6e6"), s * 0.06, 0.93, 0.172); add(RB(0.022, 0.03, 0.022, 0.008), gold, s * 0.06, 0.862, 0.173); } break;
    case "waistcoat": torso(tee); open(0.012, 0.56, 0.5); for (const s of [-1, 1]) T.push(mesh(tr(RB(0.075, 0.2, 0.03, 0.012), 0, 0, 0, 0, 0, s * 0.42), cloth(a.lapel || a.color2 || a.color), s * 0.075, 0.955, 0.168)); add(RB(0.15, 0.17, 0.03, 0.02), tee, 0, 0.985, 0.148); buttons(4, 0.86, 0.62, 0, 0.17); for (const s of [-1, 1]) add(RB(0.1, 0.022, 0.016, 0.008), cloth(a.lapel || a.color2 || a.color), s * 0.165, 0.69, 0.167); collar(tee, 1.045, 0.02); sleeve = tee; cuff = tee; break;
    case "cardigan": torso(tee); open(0.13, 0.5, 0.58); add(RB(0.555, 0.045, 0.27, 0.02), trim, 0, 0.52, -0.036); buttons(4, 0.86, 0.58, -0.085, 0.172, plastic("#fff3dd")); collar(tee, 1.04, 0.03); break;
    case "coat": torso(tee); open(a.gap ?? 0.09, 0.2, 0.84, 1.16); collar(trim, 1.035, 0.05); buttons(3, 0.9, 0.62, -0.08, 0.178); buttons(3, 0.9, 0.62, 0.08, 0.178); add(RB(0.57, 0.055, 0.33, 0.02), plastic(a.belt || "#5a3a28"), 0, 0.57, 0.012); add(RB(0.085, 0.075, 0.03, 0.012), gold, 0, 0.57, 0.182); break;
    case "dress": torso(m, 0.505, 0.29); add(taper(RB(0.52, 0.34, 0.31, 0.04, 4), 1.42, 1.5), m, 0, 0.46, 0); add(taper(RB(0.735, 0.04, 0.462, 0.018), 1.03), trim, 0, 0.3, 0); add(RB(0.515, 0.045, 0.302, 0.018), trim, 0, 0.62, 0); collar(cloth(a.trim || "#fff"), 1.03, 0.02); buttons(3, 0.93, 0.74, 0, 0.15); break;
    case "apron": torso(m); add(RB(0.36, 0.5, 0.03, 0.03), cloth(a.apron || "#fff3dd"), 0, 0.72, 0.152); add(RB(0.515, 0.04, 0.295, 0.015), cloth(a.apron || "#fff3dd"), 0, 0.72, 0); add(RB(0.2, 0.11, 0.03, 0.02), cloth(a.apron || "#fff3dd"), 0, 0.66, 0.166); collar(m, 1.03, 0.02); break;
    case "shirt": torso(m); add(RB(0.05, 0.5, 0.02, 0.008), m, 0, 0.785, 0.143); buttons(4, 0.95, 0.62, 0, 0.157, plastic("#fff")); collar(trim, 1.035, 0.02); break;
    default: torso(m); add(RB(0.2, 0.04, 0.16, 0.018), trim, 0, 1.045, 0.06); short = a.short !== false; cuff = trim;
  }
  if (a.emblem) { const [k, c] = [].concat(a.emblem), p = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.15), decal(k, c || "#f2a81d")); p.position.set(0, 0.8, o.toy ? 0.172 : a.kind === "hoodie" ? 0.166 : 0.1425); p.receiveShadow = true; T.push(p); }
  if (o.tie) T.push(mesh(merge([RB(0.05, 0.05, 0.035, 0.012), tr(taper(RB(0.055, 0.25, 0.022, 0.01), 1.5, 1), 0, -0.14, 0.004)]), cloth(o.tie), 0, 1.0, 0.178));
  if (o.bow) T.push(mesh(merge([RB(0.04, 0.046, 0.04, 0.012), ...[-1, 1].map((s) => tr(RB(0.085, 0.075, 0.036, 0.016), s * 0.055, 0, 0, 0, 0, s * 0.18))]), cloth(o.bow), 0, 1.005, 0.182));
  return { T, sleeve, cuff, short };
}

export function makeChar(o = {}) {
  const an = !!o.anime, toy = !!o.toy || an, size = o.size || 1, headK = (o.head || 1) * (toy ? 0.8 : 1), SX = toy ? 0.428 : SHX; const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); g.scale.setScalar(size); g.add(body); body.add(head); head.position.set(0, 1.045, 0); head.scale.setScalar(headK);
  const skin = new THREE.MeshStandardMaterial({ color: o.skin || "#f0b48a", roughness: 0.58 }); skin.userData.env = 0.6; const P = { g, body, head, opt: o, size };
  if (!shadowM) shadowM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: "#2a1030", map: canvasTex(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 6, 64, 64, 62); q.addColorStop(0, "rgba(255,255,255,.62)"); q.addColorStop(0.55, "rgba(255,255,255,.3)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.fillRect(0, 0, 128, 128); }, { repeat: false }) });
  P.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.72), shadowM); P.shadow.rotation.x = -PI / 2; P.shadow.position.y = 0.006; P.shadow.renderOrder = 1; P.shadow.userData.noMask = true; g.add(P.shadow); // hide with me.shadow.visible = false when flying
  // head, ears, face, hair
  const H = new THREE.Group(); H.position.y = HH - 0.005; head.add(H); H.add(mesh(an ? anime.headGeo() : RB(HW * 2, HH * 2, HD * 2, HR, 8), skin)); if (!toy) for (const s of [-1, 1]) H.add(mesh(RB(0.05, 0.11, 0.09, 0.024), skin, s * (HW + 0.012), -0.02, 0));
  if (an) AG = AG || anime.faceGeo(); const face = new (an ? anime.AnimeFace : Face)({ iris: o.eyes || "#4fb58c", brow: o.brow || (o.hair && o.hair.color) || "#2b1a24", girl: o.girl, old: o.old, freckles: o.freckles, eye: o.eye || 1, toy }); FG = FG || faceGeo();
  const fm = new THREE.Mesh(an ? AG : FG, new THREE.MeshStandardMaterial({ map: face.tex, transparent: true, roughness: 0.5, depthWrite: false })); fm.receiveShadow = true; fm.renderOrder = 2; fm.material.userData.env = 0.5; H.add(fm);
  const gloss = vcol({ roughness: 0.46, metalness: 0, env: 0.5 }); let hair = null; if (o.hair !== null) { hair = an ? mesh(anime.hairGeo(o.hair || {}), anime.hairMat()) : mesh(hairGeo(o.hair || {}), gloss); H.add(hair); }
  if (o.beard) H.add(mesh(beardGeo(o.beard.color || o.beard, o.beard.len, o.beard.low), gloss)); if (o.beard && o.beard.low) H.add(mesh(RB(0.615, 0.12, 0.53, 0.06, 4), plastic(new THREE.Color(o.beard.color).multiplyScalar(0.55), { roughness: 0.5 }), 0, -0.268, 0.004)); if (o.moustache) H.add(mesh(stacheGeo(typeof o.moustache === "string" ? o.moustache : (o.hair && o.hair.color) || "#2b1a24", 1), gloss));
  if (o.glasses) { const gm = plastic(o.glasses === true ? "#3a2a2a" : o.glasses, { roughness: 0.25 }), ring = (s) => tr(new THREE.TorusGeometry(0.083, 0.0095, 8, 28), s * 0.128, 0, 0.283); H.add(mesh(merge([ring(1), ring(-1), tr(RB(0.05, 0.014, 0.014, 0.006), 0, 0.01, 0.287), ...[-1, 1].map((s) => tr(RB(0.014, 0.014, 0.28, 0.006), s * 0.315, 0.01, 0.14)), ...[-1, 1].map((s) => tr(RB(0.11, 0.014, 0.014, 0.006), s * 0.262, 0.01, 0.279))]), gm)); }
  if (o.crown) { const n = 5, G = [taper(tr(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 30, 1, true)), 0.94)]; for (let i = 0; i < n * 2; i++) { const a = (i / (n * 2)) * 2 * PI; G.push(tr(new THREE.ConeGeometry(0.066, 0.13, 4), Math.sin(a) * 0.196, 0.1, Math.cos(a) * 0.196, 0, a + PI / 4)); } const cm = metal(o.crown === true ? "#ffc93a" : o.crown); cm.side = THREE.DoubleSide; P.crown = mesh(merge(G), cm, 0, 0.385, -0.02); H.add(P.crown); }
  if (o.beanie) { const b = group(mesh(RB(0.68, 0.25, 0.59, 0.12, 5), cloth(o.beanie), 0, 0.27, -0.01), mesh(RB(0.7, 0.085, 0.61, 0.04, 4), cloth(o.beanie2 || o.beanie), 0, 0.165, -0.01), mesh(new THREE.IcosahedronGeometry(0.075, 2), cloth(o.pom || "#fff"), 0, 0.44, -0.01)); H.add(b); }
  if (o.hat) { const hm = cloth(o.hat); H.add(group(mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.028, 40), hm, 0, 0.245, 0), mesh(taper(new THREE.CylinderGeometry(0.27, 0.27, 0.22, 32), 1.12), hm, 0, 0.36, 0), mesh(taper(new THREE.CylinderGeometry(0.295, 0.295, 0.055, 32), 1.02), cloth(o.hatBand || "#fff"), 0, 0.285, 0))); }
  // torso and clothes
  const D = an ? anime.dress(o) : dress(o, skin); D.T.forEach((m) => body.add(m)); body.add(mesh(RB(0.2, 0.1, 0.18, 0.04), skin, 0, 1.03, 0));
  let tail = null; if (o.scarf) { const [c1, c2] = [].concat(o.scarf), sm = cloth(c1), st = c2 ? cloth(c1, "stripes", c2, 0.11) : sm; body.add(mesh(RB(0.47, 0.105, 0.37, 0.05, 5), sm, 0, 1.03, 0.01), mesh(RB(0.13, 0.12, 0.085, 0.036, 4), sm, -0.12, 0.985, 0.2)); tail = new THREE.Group(); tail.position.set(-0.13, 0.965, 0.21); tail.add(mesh(RB(0.12, 0.31, 0.034, 0.014), st, 0, -0.155, 0)); for (let i = 0; i < 5; i++) tail.add(mesh(RB(0.015, 0.05, 0.015, 0.006), sm, -0.046 + i * 0.023, -0.325, 0)); body.add(tail); }
  if (o.backpack) { const bm = cloth(o.backpack), b2 = cloth(o.backpack2 || "#ffd23a"); body.add(mesh(RB(0.4, 0.44, 0.18, 0.07, 4), bm, 0, 0.8, -0.25), mesh(RB(0.28, 0.19, 0.06, 0.03), b2, 0, 0.7, -0.35)); for (const s of [-1, 1]) body.add(mesh(RB(0.055, 0.4, 0.03, 0.012), bm, s * 0.17, 0.85, 0.176)); }
  // arms
  const arm = (s) => {
    const up = new THREE.Group(), lo = new THREE.Group(), ha = new THREE.Group(), W = toy ? 0.238 : 0.155, m2 = D.short ? skin : D.sleeve; up.add(mesh(RB(W + 0.012, L1 + W * 0.72, W + 0.012, 0.055, 4), D.sleeve, 0, -L1 / 2, 0));
    if (D.short) { up.clear(); up.add(mesh(RB(W + 0.025, L1 * 0.62 + W * 0.5, W + 0.025, 0.055, 4), D.sleeve, 0, -L1 * 0.24, 0), mesh(RB(W - 0.012, L1 + W * 0.6, W - 0.012, 0.05, 4), skin, 0, -L1 / 2, 0)); }
    lo.add(mesh(RB(W, L2 + W * 0.42, W, 0.05, 4), m2, 0, -L2 / 2 + 0.018, 0)); if (!D.short) lo.add(mesh(RB(W + 0.02, 0.05, W + 0.02, 0.02), D.cuff, 0, -L2 + 0.028, 0));
    if (toy) { ha.add(mesh(RB(W - 0.006, 0.15, W - 0.006, 0.045, 4), skin, 0, -0.045, 0)); body.add(up, lo, ha); return { up, lo, ha, s }; }
    const f = (x) => tr(RB(0.0335, 0.06, 0.118, 0.014, 3), x, -0.104, 0.006); ha.add(mesh(merge([tr(RB(0.14, 0.1, 0.124, 0.036, 4), 0, -0.05, 0), ...[-0.048, -0.016, 0.016, 0.048].map((x) => f(x)), tr(RB(0.036, 0.07, 0.046, 0.016, 3), -s * 0.074, -0.066, 0.036, 0, 0, -s * 0.18)]), skin)); body.add(up, lo, ha); return { up, lo, ha, s };
  };
  const A = { L: arm(1), R: arm(-1) };
  // legs
  const lm = cloth(o.pants || "#33407f", o.pantsPattern, o.pants2), sh = plastic(o.shoes || "#e0533a", { env: 0.7 }), sole = plastic("#fff6ea"), leg = (s) => {
    const hip = new THREE.Group(), kn = new THREE.Group(), ft = new THREE.Group(); hip.position.set(s * (toy ? 0.15 : 0.122), HIP, 0); kn.position.y = -TH; ft.position.y = -SN; hip.add(kn); kn.add(ft); const w = toy ? 0.288 : 0.205, wz = toy ? 0.05 : 0;
    hip.add(mesh(RB(w, TH + 0.1, 0.225 + wz, 0.05, 4), lm, 0, -TH / 2 + 0.01, 0)); kn.add(mesh(RB(w - 0.012, SN + 0.05, 0.21 + wz, 0.045, 4), o.shorts ? skin : lm, 0, -SN / 2 + 0.01, 0)); if (o.shorts) hip.add(mesh(RB(w + 0.02, 0.05, 0.245, 0.02), lm, 0, -TH + 0.02, 0)); if (o.socks) kn.add(mesh(RB(w - 0.002, 0.12, 0.22, 0.04, 3), cloth(o.socks), 0, -SN + 0.055, 0));
    ft.add(mesh(RB(w + 0.007, 0.1, 0.3, 0.045, 4), sh, 0, -0.03, 0.035 - wz * 0.3), mesh(RB(w + 0.012, 0.034, 0.312, 0.014), sole, 0, -0.073, 0.035 - wz * 0.3)); for (let i = 0; i < 2; i++) ft.add(mesh(RB(0.1, 0.014, 0.018, 0.006), sole, 0, 0.018 - i * 0.012, 0.1 + i * 0.04)); body.add(hip); return { hip, kn, ft };
  };
  const G = { L: leg(1), R: leg(-1) };

  P.feet = [G.L.ft, G.R.ft];
  const S0 = { L: REST.L.clone(), R: REST.R.clone(), Lel: null, Rel: null, head: [0, 0, 0], lean: [0, 0, 0], bob: 0, walk: null, sit: 0, legs: null, wind: 0, free: false, look: [0, 0], face: "neutral", faceB: null, faceK: 0, talk: 0, blink: true, Lh: 0, Rh: 0 };
  P.reset = () => { P.s = { ...S0, L: REST.L.clone(), R: REST.R.clone() }; return P; }; P.reset();
  P.at = (x, y, z, yaw = 0) => { g.visible = true; g.position.set(x, y, z); g.rotation.set(0, yaw, 0); return P; };
  P.face = (a, q = {}) => { P.s.face = a; if (q.to) { P.s.faceB = q.to; P.s.faceK = q.k; } if (q.look) P.s.look = q.look; if (q.talk) P.s.talk = q.talk; if (q.blink === false) P.s.blink = false; return P; };
  P.pose = (q) => { for (const k in q) P.s[k] = q[k] && q[k].isVector3 ? q[k].clone() : q[k]; return P; };
  // turn a world point into body space, so hands can reach for real things
  P.local = (w) => { g.updateMatrixWorld(true); return body.worldToLocal(w.clone()); };
  P.wp = (part = "head", off = V()) => { g.updateMatrixWorld(true); const n = { head: H, L: A.L.ha, R: A.R.ha, body }[part]; return n.localToWorld((part === "L" || part === "R" ? V(0, -0.075, 0.02) : V()).add(off)); };
  const place = (o3, a, b, len) => { const d = b.clone().sub(a).normalize(); o3.position.copy(a); o3.quaternion.setFromUnitVectors(V(0, -1, 0), d); };
  const keepOut = (q, s) => { if (toy) { if (q.y < 1.1 && Math.abs(q.x) < 0.43 && q.z < 0.31) { if (q.z < 0.14) q.x = s * 0.43; else q.z = 0.31; } if (Math.abs(q.x) > 0.36 && Math.abs(q.x) < 0.46 && q.y < 0.8) q.x = s * 0.46; return q; } // hands stay outside the chest and the head
    if (q.y < 1.02 && q.y > 0.3 && Math.abs(q.x) < 0.345 && q.z < 0.255 && q.z > -0.2) { if (Math.abs(q.x) > 0.29 && q.z < 0.12) q.x = s * 0.345; else q.z = 0.255; }
    if (q.y >= 1.0 && q.y < 1.62 && Math.abs(q.x) < HW * headK + 0.1 && q.z < HD * headK + 0.1 && q.z > -HD - 0.1) { if (HW * headK + 0.1 - Math.abs(q.x) < HD * headK + 0.1 - q.z) q.x = s * (HW * headK + 0.1); else q.z = HD * headK + 0.1; } return q; };
  P.tick = (t) => {
    const s = P.s, id = PEOPLE.indexOf(P), br = Math.sin(t * 2.1 + id * 1.3) * 0.004; let bob = s.bob, wl = 0, wr = 0, kl = 0, kr = 0, tw = 0; const l = s.L.clone(), r = s.R.clone();
    if (s.walk) { const [ph, am = 1] = s.walk, a = Math.sin(ph); wl = a * 0.62 * am; wr = -a * 0.62 * am; kl = Math.max(0, -Math.cos(ph)) * 0.75 * am; kr = Math.max(0, Math.cos(ph)) * 0.75 * am; bob += (Math.abs(Math.cos(ph)) - 0.5) * 0.028 * am; tw = a * 0.05 * am; if (!s.holdL) { l.z += -a * 0.2 * am; l.y += Math.abs(a) * 0.03 * am; } if (!s.holdR) { r.z += a * 0.2 * am; r.y += Math.abs(a) * 0.03 * am; } }
    if (s.sit) { wl = wr = s.sit * 1.5; kl = kr = s.sit * 1.5; }
    if (s.legs) [wl, kl, wr, kr] = s.legs; G.L.hip.rotation.x = -wl; G.R.hip.rotation.x = -wr; G.L.kn.rotation.x = kl; G.R.kn.rotation.x = kr; G.L.ft.rotation.x = s.walk ? cl(wl * 0.4 - kl * 0.2, -0.4, 0.4) : 0; G.R.ft.rotation.x = s.walk ? cl(wr * 0.4 - kr * 0.2, -0.4, 0.4) : 0;
    body.position.set(0, bob + br, 0); body.rotation.set(s.lean[0], s.lean[1] + tw, s.lean[2]); head.rotation.set(-s.head[1] + Math.sin(t * 0.9 + id) * 0.008, s.head[0] - tw * 0.7, s.head[2] + Math.sin(t * 0.7 + id * 2) * 0.008); head.position.y = 1.045 + br * 0.6;
    for (const k of ["L", "R"]) {
      const a = A[k], S = V(a.s * SX, SHY + br, 0); let T = k === "L" ? l : r; if (!s.free) T = keepOut(T.clone(), a.s); const d = T.clone().sub(S), D0 = Math.min(d.length(), (L1 + L2) * 0.995); d.normalize(); const Tq = S.clone().addScaledVector(d, D0), x = (D0 * D0 + L1 * L1 - L2 * L2) / (2 * D0), hh = Math.sqrt(Math.max(0, L1 * L1 - x * x));
      const pole = (s[k + "el"] || V(a.s * 0.8, -0.5, -0.45)).clone(); pole.addScaledVector(d, -pole.dot(d)); if (pole.lengthSq() < 1e-5) pole.set(a.s, 0, 0); pole.normalize(); const E = S.clone().addScaledVector(d, x).addScaledVector(pole, hh);
      place(a.up, S, E); place(a.lo, E, Tq); a.ha.position.copy(Tq); a.ha.quaternion.copy(a.lo.quaternion); if (s[k + "h"]) a.ha.rotateY(s[k + "h"]);
    }
    if (tail) { const w = s.wind; tail.rotation.set(-0.04 - Math.abs(w) * 0.25, 0, Math.sin(t * (1.6 + Math.abs(w) * 5) + id) * (0.03 + Math.abs(w) * 0.12) + w * 1.1); }
    let m = s.faceB ? mixMood(s.face, s.faceB, s.faceK) : mood(s.face); if (s.talk) { const k = Math.max(0, 0.42 + 0.58 * noise1(t * 11, id)) * s.talk; m.mo = Math.max(m.mo * 0.5, k * 0.72); m.mw *= 0.92; }
    if (s.blink && Math.abs(m.arc) < 0.3) { const T0 = 3.1 + (id % 5) * 0.37, q = (t + id * 0.83) % T0, b = q < 0.16 ? Math.sin((q / 0.16) * PI) : 0; m.lid *= 1 - 0.94 * b; }
    face.draw(m, s.look[0], s.look[1]); return P;
  };
  P.keepColour = () => { g.traverse((q) => q.layers.enable(LAYER_COLOR)); return P; };
  P.add = (part, m) => { ({ head: H, body, L: A.L.ha, R: A.R.ha }[part]).add(m); return P; };
  P.g.visible = false; PEOPLE.push(P); return P;
}
