// core.js: renderer, light rig, post-processing (AO, depth of field, bloom, colour grade, frozen-world mask).
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const C = (c) => new THREE.Color(c);
export const PI = Math.PI;
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = cl(k); return k * k * (3 - 2 * k); };
export const ramp = (t, a, b) => smooth((t - a) / Math.max(1e-6, b - a));
// repeatable random: every frame must look the same whichever browser renders it
export const hsh = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const noise1 = (x, s = 0) => { const i = Math.floor(x), f = smooth(x - i); return mix(hsh(i + s * 57), hsh(i + 1 + s * 57), f) * 2 - 1; };

export const LAYER_COLOR = 2; // objects on this layer keep their colour while the world is frozen

const quadVS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const pass = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: quadVS, fragmentShader, depthTest: false, depthWrite: false });

const AO_FS = `
varying vec2 vUv; uniform sampler2D tD; uniform vec2 px; uniform float near, far, tanF, aspect;
float lz(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
vec3 vp(vec2 u){ u = (floor(u / px) + .5) * px; float z = lz(u); // pixel centres, or rounding draws stripes
  return vec3((u.x * 2. - 1.) * tanF * aspect * z, (u.y * 2. - 1.) * tanF * z, -z); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 q = (floor(vUv / px + .01) + .5) * px; vec3 p = vp(q); if (-p.z > far * .9) { gl_FragColor = vec4(1.); return; }
  vec3 dx1 = vp(q + vec2(px.x * 2., 0.)) - p, dx2 = p - vp(q - vec2(px.x * 2., 0.)); vec3 dy1 = vp(q + vec2(0., px.y * 2.)) - p, dy2 = p - vp(q - vec2(0., px.y * 2.));
  vec3 n = normalize(cross(abs(dx1.z) < abs(dx2.z) ? dx1 : dx2, abs(dy1.z) < abs(dy2.z) ? dy1 : dy2));
  float R = .22, rs = R / (-p.z * tanF * 2.), a0 = h(gl_FragCoord.xy) * 6.283, o = 0.;
  for (int i = 0; i < 12; i++) { float f = (float(i) + .5) / 12., a = a0 + float(i) * 2.399; vec2 u = q + vec2(cos(a) / aspect, sin(a)) * rs * sqrt(f);
    vec3 d = vp(u) - p; float l = length(d); o += max(0., dot(n, d / max(l, 1e-4)) - .12) * smoothstep(R * 1.6, R * .4, l); }
  gl_FragColor = vec4(vec3(clamp(1. - o / 12. * 2.1, 0., 1.)), 1.);
}`;

const DOF_FS = `
varying vec2 vUv; uniform sampler2D tC, tD, tA; uniform vec2 px, apx; uniform float near, far, focus, range, blur, ao;
float lz(vec2 u){ float d = texture2D(tD, u).x; return near * far / (far - d * (far - near)); }
float coc(float z){ float d = z - focus; float s = d > 0. ? smoothstep(range, range * 5.5, d) : smoothstep(range * .8, range * 3.2, -d) * .75; return s * blur; }
vec3 clampC(vec3 c){ return min(c, vec3(14.)); }
void main(){
  float z = lz(vUv), c = coc(z);
  float a = 0.; for (int i = 0; i < 4; i++) a += texture2D(tA, vUv + (vec2(float(i & 1), float(i >> 1)) - .5) * apx * 2.).r; a = mix(1., a * .25, ao);
  vec3 base = clampC(texture2D(tC, vUv).rgb) * a, s = base; float w = 1.;
  float m = max(c, blur * .28); if (blur > .01) for (int i = 1; i < 40; i++) {
    float r = sqrt(float(i) / 40.) * blur, an = float(i) * 2.39996; vec2 u = vUv + vec2(cos(an), sin(an)) * r * px;
    float sz = lz(u), sc = coc(sz); if (sz > z) sc = min(sc, c * 1.6); float k = smoothstep(r - 1.2, r + .6, sc); vec3 q = clampC(texture2D(tC, u).rgb); k *= 1. + min(dot(q, vec3(.33)), 4.) * .6 * step(2., sc);
    s += q * mix(1., a, .5) * k; w += k; }
  gl_FragColor = vec4(s / w, 1.);
}`;

const BRIGHT_FS = `varying vec2 vUv; uniform sampler2D tC; uniform float th; void main(){ vec3 c = min(texture2D(tC, vUv).rgb, vec3(8.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + .9, l), 1.); }`;
const BLUR_FS = `varying vec2 vUv; uniform sampler2D tC; uniform vec2 dir; void main(){ vec3 s = texture2D(tC, vUv).rgb * .1964; float o[3]; o[0] = 1.411; o[1] = 3.294; o[2] = 5.176; float w[3]; w[0] = .2969; w[1] = .0945; w[2] = .0104; for (int i = 0; i < 3; i++) s += (texture2D(tC, vUv + dir * o[i]).rgb + texture2D(tC, vUv - dir * o[i]).rgb) * w[i]; gl_FragColor = vec4(s, 1.); }`;

const FINAL_FS = `
varying vec2 vUv; uniform sampler2D tC, tB1, tB2, tM; uniform float bloom, expo, sat, con, vig, still, flash, fade, t, warm; uniform vec3 tint, flashC; uniform vec2 shake;
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 u = (vUv - .5) * (1. - 2. * max(abs(shake.x), abs(shake.y))) + .5 + shake;
  vec3 c = texture2D(tC, u).rgb + (texture2D(tB1, u).rgb * .6 + texture2D(tB2, u).rgb * .55) * bloom;
  c *= expo * tint; c = aces(c * .82); c = pow(c, vec3(1. / 2.2));
  float l = dot(c, vec3(.299, .587, .114)); c = mix(vec3(l), c, sat); c = mix(vec3(.5), c, con);
  c += vec3(.03, .008, -.03) * warm * (1. - l);
  if (still > 0.) { float m = texture2D(tM, u).r; vec3 g = vec3(l) * vec3(.84, .92, 1.07); c = mix(c, g, still * (1. - m)); }
  float v = length((vUv - .5) * vec2(.85, 1.)); c *= 1. - vig * smoothstep(.32, .86, v);
  c += (h(vUv * 991. + fract(t) * 17.) - .5) * .018;
  c = mix(c, flashC, flash); c *= 1. - fade; gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

export function createStage(canvas, W, H) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 90);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(renderer), 0.035).texture;

  // --- light rig: sun or lamp key with soft shadows, sky fill, rim, two movable glow lights
  const sun = new THREE.DirectionalLight("#fff", 2.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.045; sun.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight("#bfe0ff", "#c9a583", 0.9), rim = new THREE.DirectionalLight("#fff", 0.8);
  const glows = [0, 1, 2].map(() => new THREE.PointLight("#ffb45a", 0, 5, 1.6));
  scene.add(sun, sun.target, hemi, rim, rim.target, ...glows);

  // --- sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(70, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C("#58a9f0") }, bot: { value: C("#dff1ff") }, sunC: { value: C("#fff2c8") }, sunD: { value: V(0.4, 0.5, -0.8).normalize() }, stars: { value: 0 }, sunK: { value: 0.6 } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 d; uniform vec3 top, bot, sunC, sunD; uniform float stars, sunK; float h(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.7))) * 43758.5); }
      void main(){ vec3 n = normalize(d); float k = pow(smoothstep(-.06, .72, n.y), .8); vec3 c = mix(bot, top, k); float s = max(dot(n, sunD), 0.); c += sunC * (pow(s, 14.) * .28 + pow(s, 320.) * 2.2) * sunK;
      vec3 q = floor(n * 95.), f = fract(n * 95.) - .5; float r = h(q); c += vec3(1., .95, .85) * step(.985, r) * smoothstep(.3, 0., length(f)) * stars * smoothstep(.02, .3, n.y) * 1.4; gl_FragColor = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // --- render targets
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rt = (k, o = {}) => new THREE.WebGLRenderTarget(Math.max(2, Math.round(W * k)), Math.max(2, Math.round(H * k)), { ...HF, depthBuffer: false, ...o });
  const main = rt(1, { depthBuffer: true, samples: 4 }); main.depthTexture = new THREE.DepthTexture(W, H); main.depthTexture.type = THREE.UnsignedIntType;
  const aoR = rt(0.5), dofR = rt(1), b1a = rt(0.25), b1b = rt(0.25), b2a = rt(0.0625), b2b = rt(0.0625), maskR = rt(0.5, { depthBuffer: true });
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsq.frustumCulled = false; const fs = new THREE.Scene(); fs.add(fsq); const oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const px = new THREE.Vector2(1 / W, 1 / H), u = (value) => ({ value });
  const mAO = pass({ tD: u(main.depthTexture), px: u(px), near: u(0.08), far: u(90), tanF: u(1), aspect: u(W / H) }, AO_FS);
  const mDOF = pass({ tC: u(main.texture), tD: u(main.depthTexture), tA: u(aoR.texture), px: u(px), apx: u(new THREE.Vector2(2 / W, 2 / H)), near: u(0.08), far: u(90), focus: u(3), range: u(0.6), blur: u(10), ao: u(0.85) }, DOF_FS);
  const mBr = pass({ tC: u(dofR.texture), th: u(1.05) }, BRIGHT_FS), mBl = pass({ tC: u(null), dir: u(new THREE.Vector2()) }, BLUR_FS);
  const mFin = pass({ tC: u(dofR.texture), tB1: u(b1a.texture), tB2: u(b2a.texture), tM: u(maskR.texture), bloom: u(0.5), expo: u(1), sat: u(1.12), con: u(1.05), vig: u(0.32), still: u(0), flash: u(0), fade: u(0), t: u(0), warm: u(0.4), tint: u(C("#fff")), flashC: u(C("#fff")), shake: u(new THREE.Vector2()) }, FINAL_FS);
  const run = (m, target) => { fsq.material = m; renderer.setRenderTarget(target); renderer.render(fs, oc); };
  const white = new THREE.MeshBasicMaterial({ color: "#fff" }), black = new THREE.MeshBasicMaterial({ color: "#000" });

  const fx = { bloom: 0.5, expo: 1, sat: 1.12, con: 1.05, vig: 0.32, still: 0, flash: 0, fade: 0, warm: 0.4, tint: C("#fff"), flashC: C("#fff"), shake: V(), focus: 3, range: 0.6, blur: 10, ao: 0.85 };

  function render(t) {
    // the full scene, then lens effects
    sky.position.copy(camera.position);
    camera.layers.enableAll(); renderer.setRenderTarget(main); renderer.setClearColor("#000", 1); renderer.clear(); renderer.render(scene, camera);
    if (fx.still > 0) { // mask of everything that keeps its colour, hidden parts removed by a depth pre-pass
      const off = []; scene.traverseVisible((o) => { if (o.userData.noMask) off.push(o); }); off.forEach((o) => (o.visible = false)); // glows and soft shadows must not block the mask
      const bg = sky.visible; sky.visible = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(maskR); renderer.clear();
      scene.overrideMaterial = black; camera.layers.set(0); renderer.render(scene, camera); renderer.autoClear = false;
      scene.overrideMaterial = white; white.depthFunc = THREE.LessEqualDepth; camera.layers.set(LAYER_COLOR); renderer.render(scene, camera);
      renderer.autoClear = true; scene.overrideMaterial = null; renderer.shadowMap.autoUpdate = true; sky.visible = bg; off.forEach((o) => (o.visible = true)); camera.layers.enableAll();
    }
    const sc = W / 1080;
    mAO.uniforms.tanF.value = Math.tan((camera.fov * PI) / 360);
    [mAO, mDOF].forEach((m) => { m.uniforms.near.value = camera.near; m.uniforms.far.value = camera.far; });
    run(mAO, aoR);
    Object.assign(mDOF.uniforms.focus, { value: fx.focus }); mDOF.uniforms.range.value = fx.range; mDOF.uniforms.blur.value = fx.blur * sc; mDOF.uniforms.ao.value = fx.ao; run(mDOF, dofR);
    run(mBr, b1a);
    const blur = (a, b) => { mBl.uniforms.tC.value = a.texture; mBl.uniforms.dir.value.set(1 / a.width, 0); run(mBl, b); mBl.uniforms.tC.value = b.texture; mBl.uniforms.dir.value.set(0, 1 / a.height); run(mBl, a); };
    blur(b1a, b1b); mBl.uniforms.tC.value = b1a.texture; mBl.uniforms.dir.value.set(0.01, 0); run(mBl, b2a); blur(b2a, b2b); blur(b2a, b2b);
    const f = mFin.uniforms; for (const k of ["bloom", "expo", "sat", "con", "vig", "still", "flash", "fade", "warm"]) f[k].value = fx[k]; f.t.value = t; f.tint.value.copy(fx.tint); f.flashC.value.copy(fx.flashC); f.shake.value.set(fx.shake.x, fx.shake.y);
    run(mFin, null); renderer.setRenderTarget(null);
  }
  return { THREE, renderer, scene, camera, sun, hemi, rim, glows, sky, fx, render, W, H };
}

// --- time of day / weather looks. Colours stay saturated and bloom stays low when the scene is bright.
export const MOODS = {
  day:     { top: "#4aa3f2", bot: "#dcf2ff", sun: "#fff0d0", si: 3.5, dir: [4.4, 5.2, 3.2], hs: "#c4e2ff", hg: "#d2b48c", hi: 0.72, rim: "#fff", ri: 1.1, fog: ["#dcefff", 16, 60], expo: 1.02, bloom: 0.28, warm: 0.3, env: 0.42 },
  golden:  { top: "#5b9bea", bot: "#ffd9a0", sun: "#ffd08a", si: 3.6, dir: [5.0, 3.6, 2.8], hs: "#ffe2bd", hg: "#c98f66", hi: 0.66, rim: "#ffc06e", ri: 1.3, fog: ["#ffe0b4", 14, 55], expo: 1.02, bloom: 0.36, warm: 0.8, env: 0.4 },
  sunset:  { top: "#5a4aa8", bot: "#ff9d66", sun: "#ff9e5c", si: 2.7, dir: [4.8, 2.4, 2.8], hs: "#ffb99a", hg: "#7c5a86", hi: 0.8, rim: "#ffb08c", ri: 1.2, fog: ["#f7a07c", 12, 50], expo: 1.02, bloom: 0.42, warm: 0.8, env: 0.36 },
  night:   { top: "#0f1a4e", bot: "#4253a6", sun: "#a9c2ff", si: 1.35, dir: [-3.2, 5.2, 3.4], hs: "#6d83dc", hg: "#4b4070", hi: 0.8, rim: "#8fb0ff", ri: 1.1, fog: ["#3a4a98", 12, 48], expo: 1.12, bloom: 0.6, warm: 0.2, stars: 1, env: 0.26 },
  storm:   { top: "#2f3d78", bot: "#7f90c4", sun: "#c8d6ff", si: 1.5, dir: [2.4, 5.2, 3.4], hs: "#8ea4e0", hg: "#6a6480", hi: 0.95, rim: "#a6c0ff", ri: 0.9, fog: ["#7484b8", 10, 40], expo: 1.05, bloom: 0.4, warm: 0, env: 0.32 },
  snow:    { top: "#6fa8e6", bot: "#eef4ff", sun: "#fff1dc", si: 2.7, dir: [4.2, 4.6, 3.2], hs: "#dbe9ff", hg: "#c4cfe8", hi: 0.82, rim: "#fff", ri: 1.0, fog: ["#e6eefc", 10, 42], expo: 0.98, bloom: 0.3, warm: 0.1, env: 0.4 },
  room:    { top: "#5a4a8c", bot: "#ffb27a", sun: "#ffdcae", si: 2.1, dir: [2.2, 4.2, 4.0], hs: "#ffe6c8", hg: "#a8704c", hi: 0.62, rim: "#ffbe7a", ri: 0.8, fog: ["#6a4a3a", 30, 80], expo: 0.94, bloom: 0.24, warm: 0.6, env: 0.32 },
  roomNight: { top: "#101a4c", bot: "#30408c", sun: "#ffbe80", si: 1.3, dir: [1.6, 4.0, 3.8], hs: "#7f86d8", hg: "#5a3c50", hi: 0.62, rim: "#7f9cff", ri: 1.1, fog: ["#241c3c", 30, 80], expo: 1.1, bloom: 0.55, warm: 0.4, stars: 1, env: 0.22 },
  frozen:  { top: "#6c7aa4", bot: "#c8d2ea", sun: "#eef3ff", si: 2.2, dir: [2.6, 5.4, 3.8], hs: "#c8d4f2", hg: "#8088a0", hi: 0.95, rim: "#dfe8ff", ri: 1.0, fog: ["#a8b4d4", 9, 38], expo: 1.02, bloom: 0.36, warm: 0, still: 1, env: 0.36 },
};
const lerpC = (a, b, k) => C(a).lerp(C(b), k);
export function applyMood(stage, name, at = V(), nameB = null, k = 0) {
  const a = MOODS[name], b = MOODS[nameB] || a; if (!a) throw new Error("unknown mood " + name);
  const n = (key, d = 0) => mix(a[key] ?? d, b[key] ?? d, k), c = (key) => lerpC(a[key], b[key], k); const { sun, hemi, rim, sky, fx, scene } = stage;
  const d = V(...a.dir).lerp(V(...b.dir), k); sun.color.copy(c("sun")); sun.intensity = n("si"); sun.position.copy(at).addScaledVector(d.clone().normalize(), 9); sun.target.position.copy(at);
  const s = 4.6; Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.5, far: 24 }); sun.shadow.camera.updateProjectionMatrix();
  hemi.color.copy(c("hs")); hemi.groundColor.copy(c("hg")); hemi.intensity = n("hi"); rim.color.copy(c("rim")); rim.intensity = n("ri"); rim.position.copy(at).add(V(-d.x * 0.9, 2.6, -4)); rim.target.position.copy(at);
  sky.material.uniforms.top.value.copy(c("top")); sky.material.uniforms.bot.value.copy(c("bot")); sky.material.uniforms.stars.value = n("stars"); sky.material.uniforms.sunC.value.copy(c("sun"));
  scene.fog = scene.fog || new THREE.Fog("#fff", 10, 50); scene.fog.color.copy(lerpC(a.fog[0], b.fog[0], k)); scene.fog.near = mix(a.fog[1], b.fog[1], k); scene.fog.far = mix(a.fog[2], b.fog[2], k);
  Object.assign(fx, { expo: n("expo", 1), bloom: n("bloom"), warm: n("warm"), still: n("still"), sat: 1.2, con: 1.13, vig: 0.34, flash: 0, fade: 0, ao: 0.85, blur: 10 }); fx.tint.set("#fff"); fx.flashC.set("#fff"); fx.shake.set(0, 0, 0);
  scene.traverse((o) => { if (o.material && o.material.envMapIntensity !== undefined) o.material.envMapIntensity = n("env", 0.4) * (o.material.userData.env ?? 1); });
}
