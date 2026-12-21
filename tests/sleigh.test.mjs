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
  assert.ok(S.SLEIGH_FLIGHT >= 15 && S.SLEIGH_FLIGHT <= 20);
  let flights = 0,
    was = false;
  for (let t = 0; t < 2400; t += 0.5) {
    const on = !!S.sleighAt(t);
    if (on && !was) flights++;
    was = on;
  }
  assert.equal(flights, 10);
});

test("útvonal: a pálya egyik széléről a másikra, magasan, a település fölött", () => {
  town.fresh(8);
  for (let cycle = 0; cycle < 6; cycle++) {
    let first = null,
      last = null,
      closest = Infinity;
    for (let t = cycle * 240; t < (cycle + 1) * 240; t += 0.25) {
      const p = S.sleighAt(t);
      if (!p) continue;
      first ??= p;
      last = p;
      closest = Math.min(closest, Math.hypot(p.x, p.y));
      assert.ok(p.h >= 2.5, "magasan");
      assert.ok(Number.isFinite(p.a));
    }
    assert.ok(Math.max(Math.abs(first.x), Math.abs(first.y)) > town.mapHalf);
    assert.ok(Math.max(Math.abs(last.x), Math.abs(last.y)) > town.mapHalf);
    assert.ok(closest < town.mapHalf / 2, "a település fölött");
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
