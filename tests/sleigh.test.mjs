// Easter egg: télen kb. 4 percenként átrepül a télapó szánja, két
// rénszarvassal, a település fölött.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const S = await import("../src/sleigh.js");
const town = await import("../src/town.js");
const { testHooks } = await import("../src/renderer.js");
const { groundH } = await import("../src/terrain.js");
const { buildingHeight, sceneryLot } = await import("../src/props.js");
const { LAYOUT } = await import("../src/layout.js");
const { glowHooks } = await import("../src/streetlights.js");

test("menetrend: ciklusonként egy átrepülés, kb. 4 percenként", () => {
  assert.equal(S.SLEIGH_PERIOD, 240);
  // érkezés, kör a házak között, átrepülés: fél percnél nem hosszabb
  assert.ok(S.SLEIGH_FLIGHT >= 25 && S.SLEIGH_FLIGHT <= 40);
  let flights = 0,
    was = false;
  for (let t = 0; t < 2400; t += 0.5) {
    const on = !!S.sleighAt(t);
    if (on && !was) flights++;
    was = on;
  }
  assert.equal(flights, 10);
});

// a repülés kezdete és vége a ciklusban
const span = (cycle) => {
  let a = null,
    b = null;
  for (let t = cycle * 240; t < (cycle + 1) * 240; t += 0.05)
    if (S.sleighAt(t)) {
      a ??= t;
      b = t;
    }
  return [a, b];
};

test("útvonal: kívülről érkezik, kört tesz a házak között, majd magasan átrepül", async () => {
  town.fresh(8);
  const houses = G.g.nodes.filter((n) => n.t == "H" && n.lot != null);
  for (let cycle = 0; cycle < 6; cycle++) {
    const [a, b] = span(cycle),
      first = S.sleighAt(a),
      last = S.sleighAt(b);
    assert.ok(Math.max(Math.abs(first.x), Math.abs(first.y)) > town.mapHalf);
    assert.ok(Math.max(Math.abs(last.x), Math.abs(last.y)) > town.mapHalf);
    // a kör szakasza: a haladási irány egy teljes fordulatot tesz meg,
    // közben a szán a tetők fölött, de alacsonyan (3 alatt) jár
    let turned = 0,
      prev = null,
      circling = 0;
    for (let t = a; t <= b; t += 0.05) {
      const p = S.sleighAt(t);
      assert.ok(Number.isFinite(p.a) && Number.isFinite(p.h));
      if (prev) {
        let d = p.a - prev.a;
        d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
        turned += d;
        // nincs ugrás az útvonalban
        assert.ok(Math.hypot(p.x - prev.x, p.y - prev.y) < 0.5, "folytonos");
      }
      prev = p;
      if (S.sleighPhase(t) == "circle") {
        circling++;
        // a kör a tetők fölött jár (a kisimított pálya sosem süllyed alá)
        assert.ok(p.h >= S.circleHeight(p.x, p.y) - 0.07, "a tetők fölött");
        // … de nem magasabban, mint amit a környező 2,4 másodperc megkíván
        let roof = 0;
        for (let d = -2.45; d < 2.5; d += 0.05) {
          const q = S.sleighAt(t + d);
          roof = Math.max(
            roof,
            S.circleHeight(q.x, q.y),
            S.sleighPhase(t + d) == "circle" ? 0 : S.CROSS_H,
          );
        }
        assert.ok(p.h <= roof + 0.07, `tetők fölött: ${p.h} ${roof} ${t - a}`);
        for (const n of houses)
          if (S.footprintDistance(n, p.x, p.y) < 0.1)
            assert.ok(
              p.h > groundH(n.x, n.y) + buildingHeight(n) + 0.15,
              "tető fölött: " + n.id,
            );
      }
    }
    assert.ok(circling > 100, "van kör szakasz");
    assert.ok(Math.abs(turned) > 1.8 * Math.PI, "egy teljes kör: " + turned);
    // a kör után a végén magasan, a település fölött repül át
    assert.equal(S.sleighPhase(b), "cross");
    assert.ok(last.h >= 2.5, "átrepülés magasan");
    assert.equal(S.sleighPhase(a), "approach");
  }
});

// A felhasználó hibája: a szán két ponton hirtelen pozíciót váltott. A teljes
// pályát sűrűn mintavételezve két szomszédos minta között sem a hely, sem az
// irány nem változhat a sebességből várhatónál többet.
test("a pálya végig folytonos: hely, sebesség, irány és csóva sem ugrik", () => {
  town.fresh(8);
  const dt = 1 / 120,
    turn = (d) => Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  let walls = 0;
  try {
    for (const start of [1000.5, 2000.5, 3000.5, 4000.5])
      for (const [x, y] of [
        [0, 0],
        [-2.5, 1.5], // a templomnál
        [9, -6],
        [-10, 8],
        [13, 13],
      ]) {
        const at = `start ${start}, horgony ${x};${y}`;
        G.sleighStart = start;
        G.sleighAnchor = { start, x, y };
        let p = null,
          v = null;
        for (let k = 0; k * dt < S.SLEIGH_FLIGHT - dt; k++) {
          const q = S.sleighAt(start + k * dt),
            when = `${at}, ${(k * dt).toFixed(2)} s`;
          assert.ok(q, when);
          if (p) {
            const w = [q.x - p.x, q.y - p.y, q.h - p.h].map((d) => d / dt);
            assert.ok(Math.hypot(w[0], w[1]) < 14, "vízszintes ugrás: " + when);
            assert.ok(Math.abs(w[2]) < 3.5, `függőleges ${w[2]}: ${when}`);
            assert.ok(turn(q.a - p.a) / dt < 0.6, "irányugrás: " + when);
            // a szán arra néz, amerre halad
            assert.ok(turn(Math.atan2(w[1], w[0]) - q.a) < 0.02, when);
            // a sebesség sem változik hirtelen (a szakaszok csatlakozásánál)
            if (v)
              assert.ok(
                Math.hypot(...w.map((c, i) => c - v[i])) < 0.2,
                "sebességugrás: " + when,
              );
            v = w;
            if (Math.abs(groundH(q.x, q.y) - groundH(p.x, p.y)) > 0.3) walls++;
          }
          p = q;
        }
        // a csóva a szántól indul, és szomszédos szikrái közel vannak
        for (let s = 0.5; s < S.SLEIGH_FLIGHT; s += 0.05) {
          let last = S.sleighAt(start + s);
          for (const c of S.sleighTrail(start + s)) {
            assert.ok(
              Math.hypot(c.x - last.x, c.y - last.y, c.h - last.h) < 1.1,
              "csóva törése: " + at,
            );
            last = c;
          }
        }
        // a pályán kívül, a horgonytól távol tűnik fel és el
        for (const s of [0.001, S.SLEIGH_FLIGHT - 0.001]) {
          const e = S.sleighAt(start + s);
          assert.ok(Math.max(Math.abs(e.x), Math.abs(e.y)) > town.mapHalf, at);
          assert.ok(Math.hypot(e.x - x, e.y - y) > 20, "közel tűnik el: " + at);
        }
      }
    assert.ok(walls > 20, "a próba támfalak fölött is járt: " + walls);
  } finally {
    delete G.sleighStart;
    delete G.sleighAnchor;
  }
});
test("nem repül át épületen: díszletház és templomtorony fölött is elmegy", () => {
  town.fresh(8);
  const free = LAYOUT.lots.findIndex(
      (l, i) => l.kind == "panel" && !G.g.nodes.some((n) => n.lot == i),
    ),
    n = sceneryLot(free);
  assert.ok(
    S.circleHeight(n.x, n.y) >= groundH(n.x, n.y) + buildingHeight(n) + 0.3,
  );
  const c = LAYOUT.props.find((p) => p.type == "church");
  assert.ok(S.circleHeight(c.x, c.y - 0.78) >= groundH(c.x, c.y) + 2.85 + 0.2);
  const giant = G.g.trees.find((t) => t[3] == town.GIANT);
  assert.ok(S.circleHeight(giant[0], giant[1]) >= 3.4);
});
test("repülés közben sem nézetváltás, sem a játékos mozgása nem mozdítja el", () => {
  town.fresh(8);
  testHooks.cube = () => {};
  glowHooks.glow = () => {};
  const mode = G.mode;
  try {
    G.theme = "on";
    G.sleighStart = 1000.5;
    G.mode = 1;
    S.drawSleigh(1003);
    const before = S.sleighAt(1012);
    G.mode = 2;
    G.me = { x: G.me.x + 5, y: G.me.y - 4 };
    G.van = { ...G.van, x: 9, y: 9 };
    G.ride = true;
    S.drawSleigh(1005);
    assert.deepEqual(S.sleighAt(1012), before);
  } finally {
    delete testHooks.cube;
    delete glowHooks.glow;
    delete G.sleighStart;
    delete G.sleighAnchor;
    G.theme = "off";
    G.ride = false;
    G.mode = mode;
  }
});

test("kényszerített indulás (kézi próbához)", () => {
  G.sleighStart = 1000.5;
  assert.ok(S.sleighAt(1001));
  delete G.sleighStart;
});

test("csak télen rajzolódik: szán, télapó és két rénszarvas", () => {
  const cubes = [];
  testHooks.cube = (...a) => cubes.push(a);
  const t = (() => {
    for (let t = 0; ; t += 0.5) if (S.sleighAt(t)) return t + 5;
  })();
  try {
    G.theme = "off";
    S.drawSleigh(t);
    assert.equal(cubes.length, 0);
    G.theme = "on";
    S.drawSleigh(t);
    assert.ok(cubes.length > 40, String(cubes.length));
    assert.ok(cubes.some((c) => c[6] == S.SANTA_RED));
    assert.equal(cubes.filter((c) => c[6] == S.ANTLER).length % 2, 0);
    assert.ok(cubes.filter((c) => c[6] == S.ANTLER).length >= 4);
  } finally {
    delete testHooks.cube;
    G.theme = "off";
  }
});

const flyingAt = () => {
  for (let t = 0; ; t += 0.5) if (S.sleighAt(t)) return t + 5;
};
test("fénycsóva: a szán mögötti korábbi helyek, a régebbi halványabb", () => {
  const t = flyingAt(),
    trail = S.sleighTrail(t);
  assert.ok(trail.length >= 10);
  const p = S.sleighAt(t);
  assert.ok(Math.hypot(trail[0].x - p.x, trail[0].y - p.y) < 0.4);
  for (let k = 1; k < trail.length; k++) assert.ok(trail[k].f > trail[k - 1].f);
  const back = S.sleighAt(t - 0.08);
  assert.ok(Math.abs(trail[0].x - back.x) < 1e-9);
  let idle = 0;
  while (S.sleighAt(idle)) idle += 1;
  assert.deepEqual(S.sleighTrail(idle), []);
});
test("fénycsóva: télen izzó szikrák rajzolódnak a szán mögé, nyáron nem", async () => {
  const glows = [];
  glowHooks.glow = (...a) => glows.push(a);
  try {
    G.theme = "off";
    S.drawSleigh(flyingAt());
    assert.equal(glows.length, 0);
    G.theme = "on";
    S.drawSleigh(flyingAt());
    assert.ok(glows.filter((g) => S.TRAIL.includes(g[6])).length >= 10);
  } finally {
    delete glowHooks.glow;
    G.theme = "off";
  }
});
test("Hohohó: a hangfájl relatív úton; betöltési hiba esetén null, kivétel nélkül", async () => {
  const A = await import("../src/audio.js");
  assert.match(A.HOHOHO_URL, /^\.\/sounds\/hohoho\.ogg$/);
  const failing = () => Promise.reject(new Error("offline"));
  assert.equal(await A.loadSound({}, A.HOHOHO_URL, failing), null);
  const notFound = () => Promise.resolve({ ok: false });
  assert.equal(await A.loadSound({}, A.HOHOHO_URL, notFound), null);
  const ok = () =>
    Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve("bytes") });
  const ctx = { decodeAudioData: (b) => Promise.resolve("buf:" + b) };
  assert.equal(await A.loadSound(ctx, A.HOHOHO_URL, ok), "buf:bytes");
});
test("izometrikusan a kör kisebb, és a tényleges magassága szerint igazodik", async () => {
  const { ortho } = await import("../src/runtime.js");
  town.fresh(8);
  testHooks.cube = () => {};
  glowHooks.glow = () => {};
  const saved = { mode: G.mode, me: G.me, camAt: G.camAt, ride: G.ride };
  try {
    Object.assign(G, { theme: "on", mode: 2, ride: false, camAt: null });
    G.me = { x: 0, y: -1.54 };
    ortho.position.set(G.me.x - 8, -(G.me.y + 8), 9);
    G.sleighStart = 5000.5;
    S.drawSleigh(5001);
    const { x, y, r } = G.sleighAnchor,
      { approach, circle } = S.SLEIGH_PHASES;
    assert.ok(r < S.CIRCLE_R);
    let h = 0;
    for (let k = 0; k < 20; k++)
      h += S.sleighAt(5000.5 + approach + ((k + 0.5) / 20) * circle).h / 20;
    // a kör közepe a kamera és a szerelő közti egyenesen van
    const f = (h - groundH(G.me.x, G.me.y)) / (9 - groundH(G.me.x, G.me.y));
    assert.ok(Math.abs(x - (G.me.x - 8 * f)) < 0.25, `${x} ${f}`);
    assert.ok(Math.abs(y - (G.me.y + 8 * f)) < 0.25, `${y} ${f}`);
  } finally {
    delete testHooks.cube;
    delete glowHooks.glow;
    delete G.sleighStart;
    delete G.sleighAnchor;
    Object.assign(G, saved, { theme: "off" });
  }
});
