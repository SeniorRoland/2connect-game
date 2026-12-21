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
  const { groundH } = await import("../src/terrain.js");
  const { buildingHeight } = await import("../src/props.js");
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
      circling = 0,
      low = 0;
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
        // a kör a tetők fölötti köríven jár (csak a hullámzás tér el)
        assert.ok(p.h <= S.circleHeight(p.x, p.y) + 0.07, "a köríven");
        if (p.h < S.CROSS_H - 0.3) low++;
        for (const n of houses)
          if (S.footprintDistance(n, p.x, p.y) < 0.1)
            assert.ok(
              p.h > groundH(n.x, n.y) + buildingHeight(n) + 0.15,
              "tető fölött: " + n.id,
            );
      }
    }
    assert.ok(circling > 100, "van kör szakasz");
    // a kör nagy része az átrepülés magassága alatt, a házak között
    assert.ok(low > circling * 0.7, `alacsonyan: ${low} / ${circling}`);
    assert.ok(Math.abs(turned) > 1.8 * Math.PI, "egy teljes kör: " + turned);
    // a kör után a végén magasan, a település fölött repül át
    assert.equal(S.sleighPhase(b), "cross");
    assert.ok(last.h >= 2.5, "átrepülés magasan");
    assert.equal(S.sleighPhase(a), "approach");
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
  const { glowHooks } = await import("../src/streetlights.js");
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
