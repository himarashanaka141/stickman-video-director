// The demo story: a 12 second example that uses every part of the toolkit. Copy this folder to start a new video.
export default (k) => {
  const { V, PI, E, ramp, mix, cl, set, prop, show, shot, makeChar, fx, mg, look } = k;

  // ---- cast
  const me = makeChar({ skin: "#f2b98f", eyes: "#4fb58c", hair: { style: "spiky", color: "#2a1838" }, top: { kind: "jacket", color: "#1f9c96", trim: "#f2b33b", tee: "#fff3e0", emblem: ["bolt", "#f2a81d"] }, scarf: ["#e0403a", "#fff3e0"], pants: "#33407f", shoes: "#e0533a" });
  const dad = makeChar({ size: 1.12, skin: "#d99a6c", eyes: "#8a5a34", hair: { style: "side", color: "#3a2118" }, moustache: true, top: { kind: "waistcoat", color: "#e07b2a", pattern: "plaid", color2: "#ffd9a0", lapel: "#b4521e", tee: "#fff8ee" }, bow: "#1f9c86", pants: "#4a4468", shoes: "#6b3f28" });
  const mom = makeChar({ size: 1.06, girl: true, skin: "#eeb08a", eyes: "#6a78d8", hair: { style: "long", color: "#8a3a24" }, top: { kind: "cardigan", color: "#ef7f78", trim: "#ffd6c0", tee: "#fff3e0" }, pants: "#4d6ab0", shoes: "#fff0dc" });
  const sis = makeChar({ size: 0.8, head: 1.14, girl: true, skin: "#f7c39c", eyes: "#3f9ce0", hair: { style: "pigtails", color: "#f2a83a" }, top: { kind: "dress", color: "#8a6ae0", trim: "#ffe08a" }, pants: "#fff3e6", shoes: "#ef5a7a", freckles: true });
  const gran = makeChar({ size: 0.98, girl: true, old: true, skin: "#e8b090", eyes: "#6fa8c8", glasses: "#c8503a", hair: { style: "bun", color: "#d8dcea" }, top: { kind: "apron", color: "#5a9c8c", apron: "#fff0d8" }, pants: "#6a5a80", shoes: "#8a5a40" });
  const old = makeChar({ size: 1.06, old: true, skin: "#e2a67e", eyes: "#4fb58c", hair: { style: "messy", color: "#e8ecf6" }, beard: "#eef1fa", top: { kind: "coat", color: "#4d5a94", pattern: "stars", color2: "#8c9ad6", trim: "#d8deF4", tee: "#fff3e0" }, pants: "#33305a", shoes: "#4a3428" });
  const pal = makeChar({ skin: "#8a5638", eyes: "#c8843a", hair: { style: "curly", color: "#3a2028" }, top: { kind: "hoodie", color: "#f2b33b", trim: "#e0533a", emblem: ["star", "#fff"] }, pants: "#3f7a5a", shoes: "#fff" });
  const bob = makeChar({ girl: true, skin: "#f7cda8", eyes: "#d8508a", hair: { style: "bob", color: "#2c3f8c" }, top: { kind: "tee", color: "#4fb0e8", trim: "#fff", pattern: "stripes", color2: "#fff" }, pants: "#e8604c", shoes: "#fff", backpack: "#7a5bd0" });

  // ---- sets
  const town = set("town", k.townSquare()), home = set("home", k.room());
  const tb = prop(k.table()), pot = prop(k.pot()), cake = prop(k.cake(3)), mug = prop(k.mug()), pl = [0, 1, 2].map(() => prop(k.plate()));
  const mini = prop(k.house({ w: 1.5, h: 1.3, d: 1.2, wall: "#ffd98a", roof: "#e2694f", floors: 1 }));

  // ---- shots
  shot("hook", 0, 2.2, { set: "town", mood: "day", focus: me, cam: [[0, V(-0.9, 1.15, 3.1), V(0.0, 1.18, 0), 40], [1, V(0.75, 1.35, 4.3), V(0.1, 1.2, 0), 42, "power2.out"]] }, (t) => {
    me.at(0, 0, 0.35, 0.1).face("happy", { talk: 0.8, look: [0, 0.1] }).pose({ L: V(0.52, 1.12 + 0.05 * Math.sin(t * 9), 0.22), Lel: V(1, -0.6, 0), head: [0.05, 0.03, 0.05 * Math.sin(t * 3)] });
    show(mini, 1.45, 0, -0.7, -0.35); fx.petals(t, V(0, 0, -0.5), 6, 4, 40); fx.sparkle(t, V(1.45, 1.2, -0.3), 0.7, 10);
  });
  shot("gone", 2.2, 4.25, { set: "town", mood: "sunset", moodB: "night", focus: me, flash: 0.8, cam: [[0, V(0.5, 1.45, 3.0), V(0.25, 1.15, 0), 42], [1, V(-0.35, 1.3, 2.3), V(0.1, 1.24, 0), 38, "power2.inOut"]] }, (t, u, s) => {
    me.at(-0.15, 0, 0.35, 0.45).face("shock", { to: "sad", k: ramp(s, 0.7, 1.4), look: [0.5 - 0.5 * ramp(s, 0.9, 1.4), -0.1] }).pose({ L: V(0.36, 0.98, 0.34).lerp(k.REST.L, ramp(s, 0.7, 1.3)), R: V(-0.36, 0.98, 0.34).lerp(k.REST.R, ramp(s, 0.7, 1.3)), head: [0.1, -0.12 * ramp(s, 0.8, 1.4), 0], wind: 0.3 });
    const g = 1 - E("back.in(2)", s, 0.1, 0.35); if (g > 0.02) show(mini, 1.35, 0, -0.5, -0.35, g); fx.dust(t, 2.6, V(1.35, 0.1, -0.4), 1.1, 18, 1.5); fx.burst(t, 2.6, V(1.35, 0.7, -0.3), 1.3, 26, "#ffd98a", 0.9);
  });
  shot("again", 4.25, 6.45, { set: "town", mood: "golden", focus: (t) => V(0, 1.1, 0.5), range: 0.9, cam: [[0, V(-1.7, 0.75, 3.6), V(-0.1, 1.05, 0), 42], [1, V(0.35, 1.25, 4.5), V(0, 1.1, 0), 43, "power3.out"]] }, (t, u, s) => {
    const hop = (d) => 0.09 * Math.abs(Math.sin((t + d) * 6)); me.at(0, 0, 0.5, 0).face("determined", { to: "happy", k: ramp(s, 0.6, 1.2) }).pose({ L: V(0.5, 1.35, 0.15), R: V(-0.42, 0.72, 0.18), Lel: V(1, -0.3, 0), bob: hop(0) * 0.6 });
    dad.at(1.0, 0, -0.35, -0.3).face("happy", { look: [-0.4, 0] }).pose({ R: V(-0.44, 0.9, 0.3) }); mom.at(-1.0, 0, -0.3, 0.3).face("smileClosed").pose({ R: V(-0.44, 1.25, 0.2) }); sis.at(0.82, 0, 0.75, -0.25).face("laugh").pose({ L: V(0.5, 1.3, 0.1), R: V(-0.5, 1.3, 0.1), bob: hop(0.2) });
    const g = E("elastic.out(1,0.6)", s, 0.25, 1.1); if (g > 0.01) show(mini, 0.1, 0, -1.7, 0, 1.25 * g); fx.confetti(t, 4.5, V(0, 1.2, -0.6)); fx.sparkle(t, V(0, 1.8, -0.9), 1.2, 16);
  });
  shot("better", 6.45, 7.45, { set: "town", mood: "golden", focus: me, cam: [[0, V(0.45, 1.3, 2.7), V(0, 1.22, 0.3), 36], [1, V(-0.2, 1.32, 2.3), V(0, 1.24, 0.3), 35, "power2.out"]] }, (t, u, s) => { me.at(0, 0, 0.35, 0).face("smirk", { look: [0, 0] }).pose({ R: V(-0.3, 1.0, 0.34), head: [0.04, 0.02, 0.07 * E("power2.out", s, 0.1, 0.4)] }); dad.at(1.1, 0, -0.7, -0.4).face("happy"); mom.at(-1.1, 0, -0.7, 0.4).face("happy"); });
  shot("end", 7.45, 12, { set: "home", mood: "room", focus: () => V(0, 1.0, -0.3), range: 0.9, cam: [[0, V(0.9, 1.5, 3.1), V(0, 1.02, -0.4), 42], [0.3, V(0.1, 1.55, 3.9), V(0, 1.35, -0.4), 43, "power2.inOut"], [1, V(-0.1, 1.5, 4.15), V(0, 1.42, -0.4), 43, "sine.inOut"]] }, (t, u, s) => {
    show(tb, 0, 0, 0.15); show(pot, -0.05, tb.top, 0.2); show(cake, 0.48, tb.top, 0.12); pl.forEach((p, i) => show(p, [-0.62, 0.05, 0.62][i], tb.top, 0.46)); show(mug, 0.3, tb.top, 0.42);
    me.at(0.0, 0.0, -0.62, 0).face(Math.sin(t) > -0.2 ? "happy" : "laugh", { talk: t < 10 ? 0.7 : 0 }).pose({ L: V(0.4, 0.86, 0.36), R: V(-0.4, 0.86, 0.36) }); dad.at(1.0, 0, -0.5, -0.5).face("smileClosed").pose({ R: V(-0.4, 0.86, 0.4) }); mom.at(-1.0, 0, -0.5, 0.5).face("happy", { look: [0.5, 0] }).pose({ L: V(0.4, 0.88, 0.4) });
    fx.steam(t, V(-0.05, tb.top + 0.24, 0.2)); cake.wicks.forEach((w, i) => fx.fire(t + i, cake.position.clone().add(w), 0.045, i ? 0 : 0.35)); fx.light(V(0, 2.1, 0.2), "#ffc880", 0.7, 5);
  });

  // ---- look tests, not part of the video: still.mjs demo stills/look 600 --only cast1
  const line = (list, moods) => (t) => list.forEach((c, i) => c.at((i - (list.length - 1) / 2) * 0.98, 0, 0, 0).face(moods[i % moods.length]).pose(i % 2 ? { L: V(0.5, 1.2, 0.2), Lel: V(1, -0.5, 0) } : {}));
  const wide = { extra: true, set: "town", focus: () => V(0, 1.1, 0.2), range: 2, cam: [[0, V(0, 1.15, 5.6), V(0, 0.95, 0), 40]], drift: 0 };
  shot("cast1", 100, 101, { ...wide, mood: "day" }, line([me, dad], ["happy", "soft"])); shot("cast2", 100, 101, { ...wide, mood: "golden" }, line([mom, sis], ["smileClosed", "laugh"])); shot("cast3", 100, 101, { ...wide, mood: "night" }, line([gran, old], ["soft", "sad"])); shot("cast4", 100, 101, { ...wide, mood: "snow" }, line([pal, bob], ["awe", "happyCry"]));
  const close = (list, faces, m) => [{ ...wide, mood: m, range: 1, cam: [[0, V(0.25, 1.4, 2.55), V(0, 1.3, 0), 38]] }, (t) => list.forEach((c, i) => c.at(i ? 0.42 : -0.42, 0, 0, i ? -0.3 : 0.3).face(faces[i]))];
  shot("face1", 100, 101, ...close([me, mom], ["neutral", "happy"], "day")); shot("face2", 100, 101, ...close([dad, gran], ["smirk", "cry"], "golden")); shot("face3", 100, 101, ...close([old, bob], ["angry", "shock"], "sunset")); shot("face4", 100, 101, ...close([pal, sis], ["sleep", "scared"], "roomNight"));
  const FZ = (t) => { const L = me.wp("L"), R = me.wp("R"); fx.fire(t, R.clone().add(V(0, 0.08, 0)), 0.32, 0.5); fx.ribbon([0, 1, 2, 3, 4].map((i) => L.clone().add(V(Math.cos(i * 1.6 + t) * 0.16, 0.1 + i * 0.13, Math.sin(i * 1.6 + t) * 0.16))), 0.055, "#3fa4ff"); fx.drops([0, 1, 2, 3, 4, 5, 6, 7].map((i) => V(-1.4 + i * 0.4, 1.9 + 0.3 * Math.sin(i * 3), 0.2)), 0.035); fx.keepColour(); };
  shot("powers", 100, 101, { ...wide, mood: "frozen", late: FZ }, (t) => { me.keepColour(); me.at(0, 0, 0, 0).face("determined").pose({ L: V(0.5, 1.02, 0.25), R: V(-0.5, 1.02, 0.25) }); dad.at(1.25, 0, -0.8, -0.4).face("shock"); });

  return { duration: 12, mg(t, shotName) {
    mg.pill(t, 0.05, 2.1, "IN THIS TOWN..."); mg.stamp(t, 2.55, 4.15, "GONE", { y: 330, size: 150 }); mg.meter(t, 4.5, 6.4, E("power2.inOut", t, 4.7, 1.2), "BUILDING..."); mg.ring(t, 6.5, 540, 760, "#ffd23a"); mg.big(t, 6.5, 7.4, "BETTER!", { y: 330 }); if (shotName === "end") mg.endCard(t, 8.0);
  } };
};
