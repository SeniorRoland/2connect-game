// Járókelők: kutyát sétáltatók és padon ülők (a petike-a-parkban npcs.js mintájára).
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT, PROP_FOOTPRINT } = await import("../src/layout.js");
const { walk } = await import("../src/population.js");

const setup = () => {
  town.fresh(8);
  G.clockOverride = Date.UTC(2026, 5, 21, 10, 0); // nyári dél: mindenki kint van
  G.view = "play";
  G.ride = false;
  G.me = { x: -14, y: -14 };
  G.van = { x: -13.5, y: -14, a: 0 };
  walk(0);
};

test("padon ülők: a pad ülőlapján, a háttámlának háttal, nem mozdulnak", () => {
  setup();
  const sitters = G.people.filter((o) => o.sit);
  assert.ok(sitters.length >= 2, "ülők: " + sitters.length);
  for (const o of sitters) {
    const bench = LAYOUT.props.find(
      (p) => p.type == "bench" && Math.hypot(p.x - o.x, p.y - o.y) < 0.15,
    );
    assert.ok(bench, "padon ül");
    // a háttámla a pad helyi +v oldalán: arccal a −v felé néz
    const fx = Math.cos(o.heading),
      fy = Math.sin(o.heading);
    assert.ok(fx * Math.sin(bench.a) - fy * Math.cos(bench.a) > 0.99);
    const at = { x: o.x, y: o.y };
    for (let i = 0; i < 60; i++) walk(1 / 30);
    assert.deepEqual({ x: o.x, y: o.y }, at);
    assert.equal(o.moving, false);
  }
});

test("kutyasétáltató: egy-két járókelő pórázon vezet kutyát, és halad", () => {
  setup();
  const walkers = G.people.filter((o) => !o.kind && !o.sit && o.dog);
  assert.ok(
    walkers.length >= 1 && walkers.length <= 2,
    "sétáltatók: " + walkers.length,
  );
  const o = walkers[0],
    at = { x: o.x, y: o.y };
  for (let i = 0; i < 90; i++) walk(1 / 30);
  assert.ok(Math.hypot(o.x - at.x, o.y - at.y) > 0.05 || o.pause > 0, "halad");
  assert.ok(o.dog.color, "a kutyának színe van");
});
