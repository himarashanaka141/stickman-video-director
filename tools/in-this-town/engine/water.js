// water.js: a river that is alive. A flowing body, a wave-shaped head with eyes, water arms that hold things, foam and wet ground.
//   const W = makeWater(kit); then in a shot: W.begin(); W.body(t, points, radii); W.head(t, pos, yaw, pitch, {...}); W.arm(t, points, r); W.end();
import * as THREE from "three";
import { V, C, PI, cl, mix, hsh, noise1 } from "./core.js";
import { mesh, group, tr, merge, paint, glow, canvasTex, plastic, vcol, lock } from "./geo.js";

const flowTex = (rep = true) => canvasTex(1024, 512, (c, W, H) => {
  c.fillStyle = "#2a94e4"; c.fillRect(0, 0, W, H); c.lineCap = "round";
  const line = (y0, A, k, f, col, w, a, x0, len) => { c.strokeStyle = col; c.globalAlpha = a; c.lineWidth = w; for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) { c.beginPath(); for (let x = x0; x <= x0 + len; x += 12) c.lineTo(x + ox, y0 + oy + A * Math.sin((x / W) * 2 * PI * k + f)); c.stroke(); } };
  for (let i = 0; i < 26; i++) line(hsh(i) * H, 16, 1 + (i % 2), i, "#1767c4", 26 + 26 * hsh(i * 3), 0.42, hsh(i * 5) * W, 260 + 420 * hsh(i * 7));
  for (let i = 0; i < 26; i++) line(hsh(i * 2.3) * H, 14, 1 + (i % 3), i * 1.7, "#5cc9fb", 12 + 16 * hsh(i * 3.1), 0.6, hsh(i * 5.7) * W, 220 + 380 * hsh(i * 7.3));
  for (let i = 0; i < 17; i++) line(hsh(i * 4.1) * H, 12, 1 + (i % 3), i * 2.3, "#eafcff", 5 + 7 * hsh(i * 3.7), 0.85, hsh(i * 6.7) * W, 130 + 240 * hsh(i * 8.3)); c.globalAlpha = 1;
}, { repeat: rep });

export function makeWater({ prop, stage }) {
  const tex = flowTex(), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.12, emissive: "#ffffff", emissiveMap: tex, emissiveIntensity: 0.16 }); mat.userData.env = 1.5;
  const sheetT = flowTex(), sheetM = new THREE.MeshStandardMaterial({ map: sheetT, roughness: 0.06, transparent: true, opacity: 0.5, depthWrite: false }); sheetM.userData.env = 2;
  const foamM = plastic("#f4fdff", { roughness: 0.7, emissive: "#9fdcff", emissiveIntensity: 0.18 }), tubes = [], SEG = 96, SD = 24; let tn = 0, fn = 0, sn = 0;
  const foam = prop(new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), foamM, 900)); foam.castShadow = true; foam.receiveShadow = true; foam.frustumCulled = false; const _m = new THREE.Matrix4(), I = new THREE.Quaternion();
  const mkTube = () => { const g = new THREE.BufferGeometry(), n = (SEG + 1) * (SD + 1); for (const [k, s] of [["position", 3], ["normal", 3], ["uv", 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * s), s)); const ix = []; for (let i = 0; i < SEG; i++) for (let j = 0; j < SD; j++) { const a = i * (SD + 1) + j, b = a + 1, c = a + SD + 1, d = c + 1; ix.push(a, c, b, b, c, d); } g.setIndex(ix); const m = prop(new THREE.Mesh(g, mat)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };
  const lerpA = (a, u) => { if (!Array.isArray(a)) return a; const x = u * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)); return mix(a[i], a[i + 1], x - i); };
  // --- head: one unit = its radius
  const H = new THREE.Group(), sg = new THREE.SphereGeometry(1, 44, 30), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { let x = sp.getX(i), y = sp.getY(i), z = sp.getZ(i); if (z > 0) z *= 1 + 0.16 * cl(0.3 - y) * (1 - 0.5 * Math.abs(x)); x *= 0.98 + 0.06 * cl(-y); sp.setXYZ(i, x, y * 0.95, z); } sg.computeVertexNormals(); const skull = new THREE.Mesh(sg, mat); skull.castShadow = skull.receiveShadow = true; H.add(skull);
  const G = [], Z = V(0, 0, 0), L = (p, w, th, c, o) => G.push(lock(p.map((q) => V(...q)), w, th, Z, c, { root: 0.62, tip: 1.25, seg: 12, sides: 10, ...o }));
  for (let i = 0; i < 9; i++) { const x = mix(-0.66, 0.66, i / 8), e = 1 - Math.abs(x) * 0.55, k = hsh(i * 3); L([[x * 0.9, 0.62, -0.25], [x * 1.0, 1.05 * e + 0.2, -0.12], [x * 1.12, 1.45 * e + 0.12, 0.22], [x * 1.18, 1.3 * e + 0.1, 0.62 + 0.1 * k], [x * 1.12, 0.98 * e + 0.06, 0.72 + 0.1 * k]], 0.3, 0.2, i % 3 ? "#d8f5ff" : "#9fe2ff", { round: 0.42 }); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) { const x = mix(-0.72, 0.72, i / 6), k = hsh(i * 5 + r * 7), z = -0.15 - r * 0.32; L([[x * 0.85, 0.72 - r * 0.2, z], [x * 1.05, 1.12 - r * 0.24, z - 0.18], [x * 1.25, 1.08 - r * 0.3 + 0.2 * k, z - 0.55], [x * 1.4, 0.8 - r * 0.34 + 0.24 * k, z - 0.92]], 0.34, 0.2, ["#5cc4f6", "#8fdcff", "#d8f5ff"][(i + r) % 3], { round: 0.6 }); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = 0.25 - i * 0.24; L([[s * 0.78, 0.35, z], [s * 1.12, 0.2, z - 0.12], [s * 1.28, -0.2, z - 0.3], [s * 1.2, -0.62 - 0.1 * hsh(i), z - 0.5]], 0.32, 0.16, i % 2 ? "#d8f5ff" : "#7fd4fc"); }
  const gm = vcol({ roughness: 0.3, env: 0.8, emissive: "#8fd4ff", emissiveIntensity: 0.3 }), mane = mesh(merge(G), gm); H.add(mane);
  const eyes = [-1, 1].map((s) => { const e = new THREE.Group(), ball = mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshStandardMaterial({ color: "#f6ffff", roughness: 0.15, emissive: "#c8f4ff", emissiveIntensity: 0.55 }), 0, 0, 0, false), pu = mesh(new THREE.SphereGeometry(1, 24, 18), plastic("#0c1a4a", { roughness: 0.12 }), 0, 0, 0, false), ir = mesh(new THREE.SphereGeometry(1, 24, 18), plastic("#1f78d8", { roughness: 0.2, emissive: "#1f78d8", emissiveIntensity: 0.5 }), 0, 0, 0, false), hl = mesh(new THREE.SphereGeometry(1, 14, 10), glow("#ffffff", 1.2), 0, 0, 0, false), lg = new THREE.SphereGeometry(1.07, 28, 14, 0, 2 * PI, 0, PI / 2), up = new THREE.Group(), lo = new THREE.Group(); const lm = plastic("#36a4f0", { roughness: 0.16, emissive: "#2a94e4", emissiveIntensity: 0.16 }), a = new THREE.Mesh(lg, lm), b = new THREE.Mesh(lg, lm); b.rotation.x = PI; up.add(a); lo.add(b); e.add(ball, ir, pu, hl, up, lo); e.position.set(s * 0.4, 0.14, 0.86); e.rotation.y = s * 0.36; e.scale.set(0.29, 0.36, 0.15); H.add(e); return { e, pu, ir, hl, up: a, upG: up, lo: b, loG: lo, s }; });
  const mPts = []; for (let i = 0; i <= 14; i++) { const x = mix(-1, 1, i / 14); const X0 = x * 0.27, Y0 = -0.4; mPts.push(V(X0, x * x * 0.16 - 0.08, Math.sqrt(1 - X0 * X0 - (Y0 / 0.95) ** 2) * (1 + 0.16 * (0.3 - Y0) * (1 - 0.5 * Math.abs(X0))))); } const mouth = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(mPts), 24, 0.026, 8), plastic("#123a86", { roughness: 0.4 }), 0, -0.4, 0.0, false); H.add(mouth); prop(H);
  const sheets = [];
  const put = (p, s) => { if (fn < 900) { _m.compose(p, I, V(s, s * 0.85, s)); foam.setMatrixAt(fn++, _m); } };
  const X = {
    mat, H,
    begin() { tn = fn = sn = 0; }, end() { for (let i = fn; i < 900; i++) foam.setMatrixAt(i, _m.makeScale(0, 0, 0)); foam.instanceMatrix.needsUpdate = true; foam.visible = fn > 0; },
    // points = centre line; r and flat may be numbers or lists along the line; speed = how fast the water runs
    body(t, points, r, { flat = 1, speed = 0.55, wob = 0.07, foam: fo = 0, uvk = 0.32, cap = true } = {}) {
      const m = tubes[tn] || (tubes[tn] = mkTube()); tn++; m.visible = true; tex.offset.x = -((t * speed) % 1); const cv = new THREE.CatmullRomCurve3(points), P = m.geometry.attributes.position, N = m.geometry.attributes.normal, U = m.geometry.attributes.uv; let nrm = null, last = null, len = 0; const rows = [];
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG, p = cv.getPoint(u), T = cv.getTangent(u).normalize(); if (!nrm) { nrm = V(0, 1, 0).addScaledVector(T, -T.y); if (nrm.lengthSq() < 1e-4) nrm = V(0, 0, 1); nrm.normalize(); } else { nrm.addScaledVector(T, -nrm.dot(T)).normalize(); } const B = T.clone().cross(nrm).normalize(); if (last) len += p.distanceTo(last); last = p; let R = lerpA(r, u); const f = lerpA(flat, u); if (cap) R *= Math.sqrt(cl((1 - u) * 14)) * Math.sqrt(cl(u * 14) * 0.98 + 0.02);
        for (let j = 0; j <= SD; j++) { const a = (j / SD) * 2 * PI, ca = Math.cos(a), sa = Math.sin(a), k = i * (SD + 1) + j, w = 1 + wob * (Math.sin(len * 5 - t * 8 + ca * 2.2) * 0.6 + Math.sin(len * 9 - t * 11 + sa * 3) * 0.4), x = R * w; P.setXYZ(k, p.x + B.x * ca * x + nrm.x * sa * x * f, p.y + B.y * ca * x + nrm.y * sa * x * f, p.z + B.z * ca * x + nrm.z * sa * x * f); const n = V().addScaledVector(B, ca * f).addScaledVector(nrm, sa).normalize(); N.setXYZ(k, n.x, n.y, n.z); U.setXY(k, len * uvk, j / SD); }
        rows.push([p, B.clone(), R]);
      }
      P.needsUpdate = N.needsUpdate = U.needsUpdate = true;
      if (fo) for (let i = 0; i < fo; i++) { const u = (hsh(i * 3.1) + t * speed * 0.18) % 1, [p, B, R] = rows[Math.floor(u * SEG)], s = i % 2 ? 1 : -1; if (p.y > 0.6 || R < 0.05) continue; const q = p.clone().addScaledVector(B, s * R * (0.98 + 0.1 * hsh(i * 7))); q.y = Math.max(0.02, q.y * 0.3) + 0.03 * Math.sin(t * 6 + i) + 0.04 * hsh(i * 9); put(q, (0.045 + 0.075 * hsh(i * 5)) * Math.min(1, R * 2.2) * (0.85 + 0.2 * Math.sin(t * 5 + i * 2))); } return X;
    },
    // lid 0..1.2 = open, angry -1..1 = lid tilt, smile -1..1, squint 0..1 = happy lower lid, look = [x, y]
    head(t, p, yaw = 0, pitch = 0, { size = 0.6, lid = 1, angry = 0, smile = -0.3, squint = 0, look = [0, 0], tilt = 0 } = {}) {
      H.visible = true; H.position.copy(p); H.rotation.set(pitch, yaw, tilt, "YXZ"); const br = 1 + 0.02 * Math.sin(t * 3); H.scale.set(size * (2 - br), size * br, size); mane.rotation.x = 0.05 * Math.sin(t * 3.1); mane.scale.set(1, 1 + 0.035 * Math.sin(t * 5.3), 1); const q = ((t + 2) % 3.7), bl = q < 0.18 ? Math.sin((q / 0.18) * PI) : 0, ld = lid * (1 - 0.95 * bl);
      for (const e of eyes) { const lx = cl(look[0], -1, 1) * 0.42, ly = cl(look[1], -1, 1) * 0.36, fz = (x, y, r) => Math.sqrt(Math.max(0.05, 1 - x * x - y * y)) * r; e.ir.position.set(lx, ly, fz(lx, ly, 0.84)); e.ir.scale.set(0.56, 0.56, 0.3); e.pu.position.set(lx, ly, fz(lx, ly, 0.98)); e.pu.scale.set(0.36, 0.4, 0.26); e.hl.position.set(lx + 0.2, ly + 0.26, fz(lx, ly, 1.2)); e.hl.scale.set(0.14, 0.13, 0.08); e.up.rotation.x = mix(1.35, -1.05, cl(ld / 1.2)); e.upG.rotation.z = e.s * angry * 0.42; e.lo.rotation.x = PI - mix(-1.05, 0.5, squint); }
      const ms = Math.abs(smile) < 0.12 ? 0.12 : smile; mouth.scale.set(1, ms, 1); mouth.visible = true; return X;
    },
    arm(t, points, r = 0.13, o = {}) { return X.body(t, points, r, { wob: 0.1, speed: 0.55, ...o }); },
    // an arm that comes from `from`, then winds around `c`; k = 0..1 how far it has wound
    coil(t, from, c, R = 0.35, { turns = 1.6, h = 0.3, r = 0.1, k = 1, via, a0 = PI } = {}) { const pts = [from.clone()]; if (via) pts.push(via.clone()); const n = 14; for (let i = 0; i <= n * k; i++) { const u = i / n, a = a0 + u * turns * 2 * PI; pts.push(V(c.x + Math.cos(a) * R, c.y - h / 2 + u * h, c.z + Math.sin(a) * R)); } const m = pts.length; return X.arm(t, pts, pts.map((_, i) => r * (i < 2 ? 1.5 : mix(1.15, 0.6, i / m)))); },
    // spray around a point; seeded by the start time, so it is the same in every render
    splash(t, t0, c, { n = 26, v = 2.6, s = 0.05, d = 0.9, dir = V() } = {}) { const u = t - t0; if (u < 0 || u > d) return X; for (let i = 0; i < n; i++) { const a = hsh(i + t0) * 2 * PI, e = 0.5 + hsh(i * 3), sp = v * (0.25 + 0.5 * hsh(i * 5)); const y = c.y + v * e * u - 4.9 * u * u; if (y < 0) continue; put(V(c.x + (Math.cos(a) * sp + dir.x) * u, y, c.z + (Math.sin(a) * sp + dir.z) * u), s * (0.5 + hsh(i * 7)) * (1 - u / d * 0.6)); } return X; },
    foamAt(p, s) { put(p, s); return X; },
    sheet(t, x, z, r, { a = 0.5, y = 0.014, vx = 0.12, vz = 0 } = {}) { const m = sheets[sn] || (sheets[sn] = prop((() => { const q = new THREE.Mesh(new THREE.CircleGeometry(1, 60), sheetM.clone()); q.material.userData.env = 2; q.rotation.x = -PI / 2; q.receiveShadow = true; q.userData.noMask = true; const uv = q.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i) * 5); return q; })())); sn++; m.visible = true; m.position.set(x, y, z); m.scale.setScalar(r); m.material.opacity = a; sheetT.offset.set((t * vx) % 1, (t * vz) % 1); return X; },
  };
  return X;
}
