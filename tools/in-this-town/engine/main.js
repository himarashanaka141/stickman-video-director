// main.js: loads a story, runs its shots, and draws any single frame on request.
import * as THREE from "three";
import { gsap } from "gsap";
import * as core from "./core.js";
import * as geo from "./geo.js";
import * as world from "./world.js";
import * as suburbs from "./suburb.js";
import * as anime from "./anime.js";
import { makeFx } from "./fx.js";
import { makeMG, ease } from "./mg.js";
import { makeWater } from "./water.js";
import { makeChar, PEOPLE, beginPeople, REST } from "./character.js";
import { MOOD, mixMood } from "./face.js";
const { V, cl, mix, noise1, createStage, applyMood } = core;
const errs = (window.ERR = []);
addEventListener("error", (e) => errs.push(String(e.message)));
addEventListener("unhandledrejection", (e) => errs.push(String((e.reason && e.reason.stack) || e.reason)));
const Q = new URLSearchParams(location.search), W = +(Q.get("w") || 1080), H = +(Q.get("h") || 1920), name = Q.get("story") || "demo";

async function start() {
  const canvas = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const gl = canvas(), out = canvas(), g2 = out.getContext("2d"); document.body.append(out);
  await document.fonts.load("900 40px NunitoV"); await document.fonts.load("800 40px NunitoV");
  const stage = createStage(gl, W, H), fx = makeFx(stage), mg = makeMG(g2), shots = [], sets = {}, props = [];

  // everything a story file receives
  const kit = {
    THREE, gsap, ease, ...core, ...geo, ...world, ...suburbs, stage, scene: stage.scene, camera: stage.camera, look: stage.fx, fx, mg, REST,
    makeChar: (o) => { const p = makeChar(o); stage.scene.add(p.g); return p; }, MOOD, mixMood,
    E: (e, t, a, d) => ease(e)(cl((t - a) / d)), // eased 0..1 from second a, lasting d
    set(n, g) { sets[n] = g; g.visible = false; stage.scene.add(g); return g; },
    prop(o) { o.visible = false; stage.scene.add(o); props.push(o); return o; }, // hidden every frame until show()
    show(o, x, y, z, ry = 0, s = 1) { o.visible = true; if (x !== undefined) { if (x.isVector3) o.position.copy(x); else o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.setScalar(s); } return o; },
    anime, makeWater: () => makeWater(kit), // a living river
    // opt.cam: [[0..1 of the shot, position, target, fov, ease, roll], ...]
    shot(n, a, b, opt, fn) { if (!(b > a)) throw new Error(`shot ${n}: end before start`); if (!opt.cam) throw new Error(`shot ${n}: no camera`); shots.push({ n, a, b, fn, ...opt }); },
  };
  const mod = await import(`/stories/${name}/story.js`), res = await fetch(`/stories/${name}/caps.json`), caps = res.ok ? await res.json() : [];
  const story = await mod.default(kit), DUR = story.duration, main = shots.filter((s) => !s.extra).sort((p, q) => p.a - q.a);
  main.forEach((s, i) => { const nx = main[i + 1], end = nx ? nx.a : DUR; if (Math.abs(end - s.b) > 1e-3) errs.push(`shot ${s.n} ends at ${s.b}, but ${nx ? nx.n + " starts" : "the story ends"} at ${end}`); if (s.set && !sets[s.set]) errs.push(`shot ${s.n}: unknown set ${s.set}`); });

  function camera(s, t) {
    const u = cl((t - s.a) / (s.b - s.a)), K = s.cam; let i = 0; while (i < K.length - 2 && u >= K[i + 1][0]) i++;
    const a = K[i], b = K[i + 1] || a, k = b === a ? 0 : ease(b[4] || "sine.inOut")(cl((u - a[0]) / Math.max(1e-6, b[0] - a[0])));
    const p = a[1].clone().lerp(b[1], k), tg = a[2].clone().lerp(b[2], k), dir = p.sub(tg);
    if (b !== a) dir.setLength(mix(a[1].distanceTo(a[2]), b[1].distanceTo(b[2]), k)); // swing on an arc, not a straight line
    dir.multiplyScalar(s.pull || 1); const pos = tg.clone().add(dir), d = (s.drift ?? 1) * 0.012; // a breath of handheld life
    pos.x += noise1(t * 0.42, 1) * d; pos.y = Math.max(0.12, pos.y + noise1(t * 0.37, 2) * d); tg.x += noise1(t * 0.33, 3) * d * 0.6; tg.y += noise1(t * 0.31, 4) * d * 0.6;
    const c = stage.camera; c.position.copy(pos); c.fov = mix(a[3] || 40, b[3] || a[3] || 40, k); c.up.set(Math.sin(mix(a[5] || 0, b[5] || 0, k)), 1, 0); c.lookAt(tg); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return tg;
  }
  function draw(t, overlay = true, only) {
    const s = only ? shots.find((q) => q.n === only) : main.find((q) => t >= q.a && t < q.b) || main[main.length - 1]; if (!s) throw new Error("no shot " + (only || t));
    for (const n in sets) sets[n].visible = n === s.set; props.forEach((o) => (o.visible = false)); beginPeople();
    const tgt = camera(s, t), u = cl((t - s.a) / (s.b - s.a)); applyMood(stage, s.mood || "day", s.lightAt || tgt, s.moodB, s.moodB ? ease("sine.inOut")(u) : 0);
    fx.begin(); stage.fx.range = s.range ?? 0.55; stage.fx.blur = s.blur ?? 11;
    if (s.fn) s.fn(t, u, t - s.a); PEOPLE.forEach((p) => p.g.visible && p.tick(t)); if (s.late) s.late(t, u, t - s.a); // late: things that sit in hands
    const f = s.focus, fp = !f ? tgt : typeof f === "function" ? f(t, u) : f.wp ? f.wp("head", V(0, 0, 0.25)) : f; stage.fx.focus = Math.max(0.2, -fp.clone().applyMatrix4(stage.camera.matrixWorldInverse).z);
    if (s.flash && t - s.a < 0.24) stage.fx.flash = Math.max(stage.fx.flash, s.flash * (1 - (t - s.a) / 0.24) ** 2);
    fx.end(); stage.render(t); g2.setTransform(1, 0, 0, 1, 0, 0); g2.drawImage(gl, 0, 0, W, H);
    if (overlay) { g2.save(); g2.scale(W / 1080, H / 1920); if (story.mg) story.mg(t, s.n); if (!only) mg.captions(t, caps); g2.restore(); }
  }
  window.STORY = { duration: DUR, frames: Math.round(DUR * 60), shots: main.map((s) => [s.n, s.a, s.b]) };
  window.renderFrame = (f, o = {}) => { draw(f / 60, o.overlay !== false, o.only); return out.toDataURL("image/jpeg", o.q || 0.94); };
  window.READY = true;
}
start().catch((e) => errs.push(String(e.stack || e)));
