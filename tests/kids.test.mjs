// Évszakhoz illő játszó gyerekek: télen szánkózás, szánhúzás, hógolyózás,
// nyáron biciklizés és labdázás (kids.js).
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const T = await import("../src/terrain.js");
const P = await import("../src/population.js");
const K = await import("../src/kids.js");
const R = await import("../src/renderer.js");
const NOON = Date.UTC(2026, 5, 21, 10, 0),
  DT = 1 / 20;
const WINTER = ["hill", "pull", "rider", "snowball"],
  SUMMER = ["bike", "ball"];
function setup(theme) {
  town.fresh(8);
  G.theme = theme;
  G.clockOverride = NOON;
  G.quality = { level: 2, forced: true };
  G.view = "play";
  G.ride = false;
  G.me = { x: -14, y: 14 };
  G.van = { x: 1.7, y: 12.2, a: -Math.PI / 2 };
  G.traffic = [];
  G.populationMap = undefined;
  P.walk(0);
}
const kids = () => G.people.filter((o) => o.play && !o.hidden),
  plays = () => new Set(kids().map((o) => o.play)),
  run = (sec, fn = () => {}) => {
    for (let i = 0; i < sec / DT; i++) {
      P.walk(DT);
      fn(i);
    }
  };

test("évszak: télen és nyáron csak a hozzájuk illő gyerekek, témaváltáskor cserélődnek", () => {
  setup("on");
  assert.deepEqual([...plays()].sort(), [...WINTER].sort());
  G.theme = "off";
  run(1);
  assert.deepEqual([...plays()].sort(), [...SUMMER].sort());
  assert.equal(G.snowballs.length, 0);
  G.theme = "on";
  run(1);
  assert.deepEqual([...plays()].sort(), [...WINTER].sort());
  G.theme = "off";
});

test("figurák: mindkét évszakban mindenkinek külön figura jut a kereten belül", () => {
  for (const theme of ["on", "off"]) {
    setup(theme);
    const check = () => {
      const figs = G.people.filter((o) => !o.kind && !o.hidden);
      assert.equal(new Set(figs.map((o) => o.fig)).size, figs.length);
      for (const o of figs) assert.ok(o.fig >= 0 && o.fig < P.MAX_HUMANS);
    };
    check();
    G.theme = theme == "on" ? "off" : "on";
    run(3, check);
  }
  G.theme = "off";
});

test("nem mennek át tárgyon, fán, támfalon, egymáson; az úttól távol, folytonosan mozognak", () => {
  for (const theme of ["on", "off"]) {
    setup(theme);
    let before = new Map();
    run(90, () => {
      const list = kids();
      for (const o of list) {
        const at = theme + " " + o.play + " " + [o.x, o.y];
        for (const road of town.roads())
          assert.ok(
            town.roadDistance(o.x, o.y, road) > town.shoulderHalf,
            "úton: " + at,
          );
        if (o.play != "hill")
          assert.ok(town.solidDistance(o.x, o.y) > 0.05, "tárgyban: " + at);
        for (const [x, y] of G.g.trees)
          assert.ok(Math.hypot(x - o.x, y - o.y) > 0.25, "fában: " + at);
        const q = before.get(o);
        if (q) {
          assert.ok(
            Math.hypot(q.x - o.x, q.y - o.y) < 1.6 * DT,
            "ugrik: " + at,
          );
          assert.ok(Math.abs(q.z - (o.z || 0)) < 0.6 * DT, "z ugrik: " + at);
          assert.ok(T.canMove(q, o, false), "támfal: " + at);
        }
        before.set(o, { x: o.x, y: o.y, z: o.z || 0 });
        for (const r of list)
          if (r !== o)
            assert.ok(
              Math.hypot(r.x - o.x, r.y - o.y) > 0.13,
              "egymásban: " + at + " " + r.play,
            );
      }
    });
  }
  G.theme = "off";
});

test("szánkódomb: lecsúsznak ülve, és visszahúzzák a szánkót", () => {
  setup("on");
  const phases = new Set();
  let top = 0,
    fast = 0;
  run(60, () => {
    for (const o of kids().filter((q) => q.play == "hill")) {
      phases.add(o.phase);
      top = Math.max(top, o.z);
      if (o.phase == "slide") {
        assert.ok(o.sitH > 0 && o.legsOut, "csúszás közben ül");
        fast = Math.max(fast, o.v);
      } else if (o.phase == "walk") assert.ok(!o.sitH, "felfelé gyalogol");
    }
  });
  assert.ok(phases.has("slide") && phases.has("walk"), [...phases].join());
  assert.ok(top > 0.35, "a domb tetejéről: " + top);
  assert.ok(fast > 0.6, "felgyorsul: " + fast);
  G.theme = "off";
});

test("a szánkó kötele a szülő kezétől a szánkóig ér, a gyerek a szánkón ül", () => {
  setup("on");
  run(5);
  const rods = [];
  R.testHooks.rod = (a, b, color) => rods.push({ a, b, color });
  R.testHooks.cube = () => {};
  try {
    K.drawKids(() => true);
  } finally {
    delete R.testHooks.rod;
    delete R.testHooks.cube;
  }
  const parents = kids().filter((o) => o.play == "pull");
  assert.ok(parents.length >= 2);
  for (const o of parents) {
    const c = o.rider;
    assert.ok(c.child && c.sitH > 0);
    const rope = rods.find(
      (r) => r.color == K.ROPE && Math.hypot(r.a.x - o.x, r.a.y - o.y) < 0.12,
    );
    assert.ok(rope, "van kötél a szülőnél");
    assert.ok(Math.hypot(rope.b.x - c.x, rope.b.y - c.y) < 0.14, "a szánkóig");
    assert.ok(rope.a.h > rope.b.h);
  }
  G.theme = "off";
});

test("labda: íven repül kézből kézbe, ugrás nélkül", () => {
  setup("off");
  const games = G.kidGames.filter((g) => g.kind == "ball");
  assert.ok(games.length >= 1);
  const last = new Map(),
    holders = new Set();
  let high = 0;
  run(40, () => {
    for (const g of games) {
      const b = K.ballPoint(g),
        q = last.get(g);
      assert.ok(b && b.h > 0);
      if (q)
        assert.ok(
          Math.hypot(b.x - q.x, b.y - q.y, b.h - q.h) < 0.16,
          "a labda ugrik",
        );
      last.set(g, b);
      high = Math.max(high, b.h);
      if (!g.fly) holders.add(g.holder);
    }
  });
  assert.ok(high > 0.3, "ív: " + high);
  assert.ok(holders.size >= 3, "körbeadják");
});

test("hógolyó: íven repül, és becsapódik", () => {
  setup("on");
  let thrown = 0,
    high = 0,
    puffs = 0;
  run(40, () => {
    for (const b of G.snowballs) {
      if (!b.seen) thrown++;
      b.seen = true;
      high = Math.max(high, b.h);
      assert.ok(b.h > -0.05);
    }
    puffs = Math.max(puffs, G.snowPuffs.length);
  });
  assert.ok(thrown >= 8, "dobások: " + thrown);
  assert.ok(high > 0.2 && puffs > 0);
  G.theme = "off";
});

test("a pályájukon álló szerelő előtt megállnak, utána továbbmennek", () => {
  for (const [theme, play] of [
    ["off", "bike"],
    ["on", "pull"],
  ]) {
    setup(theme);
    const o = kids().find((q) => q.play == play),
      ahead = K.LOOP.at(o.s + 1);
    G.me = { x: ahead.x, y: ahead.y };
    run(20, () => {
      for (const q of kids())
        assert.ok(Math.hypot(q.x - G.me.x, q.y - G.me.y) > 0.12, play);
    });
    assert.ok(!o.moving, play + " vár");
    const s = o.s;
    G.me = { x: -14, y: 14 };
    run(3);
    assert.ok(Math.abs(o.s - s) > 0.2, play + " továbbmegy");
  }
  G.theme = "off";
});

test("a rétre és a labdázóhelyre nem ültetünk fát; régi mentésből is kikerül", () => {
  setup("off");
  const p = K.LOOP.at(1);
  assert.ok(!town.treeAllowed(p.x, p.y, []));
  G.g.trees = [[p.x, p.y, 0.8, 0]];
  town.upgradeTrees();
  assert.equal(G.g.trees.length, 0);
});

test("este hazamennek, egyszerűbb grafikában kevesebben vannak", () => {
  setup("on");
  const full = kids().length;
  G.quality = { level: 0, forced: true };
  run(0.2);
  assert.ok(kids().length < full && kids().length > 0);
  G.quality = { level: 2, forced: true };
  G.clockOverride = Date.UTC(2026, 11, 21, 22, 0);
  run(0.2);
  assert.equal(kids().length, 0);
  G.theme = "off";
});

test("a régi településen nincsenek", () => {
  town.freshClassic(8);
  G.theme = "on";
  G.view = "play";
  G.populationMap = undefined;
  P.walk(0.1);
  assert.equal(kids().length, 0);
  G.theme = "off";
});
