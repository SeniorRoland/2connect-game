// Karácsonyi téma: időnként enyhe hóesés a kamera körül.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const S = await import("../src/snowfall.js");
const { testHooks } = await import("../src/renderer.js");

const drawn = () => {
  let n = 0;
  testHooks.cube = () => n++;
  try {
    S.drawSnowfall(() => true);
  } finally {
    delete testHooks.cube;
  }
  return n;
};
const setup = (level = 2) => {
  town.fresh(8);
  G.me = { x: -5, y: 1 };
  G.look = null;
  G.ride = false;
  G.quality = { level };
  S.resetSnowfall();
  G.theme = "on";
};

test("hóesés: a pelyhek száma a minőségi szinthez illik, a dobozban maradnak", () => {
  assert.deepEqual(S.FLAKES, [120, 250, 400]);
  for (const level of [0, 1, 2]) {
    setup(level);
    S.stepSnowfall(0.016);
    assert.equal(G.snow.flakes.length, S.FLAKES[level]);
  }
  for (let i = 0; i < 100; i++) {
    G.me.x += 0.01;
    S.stepSnowfall(0.05);
  }
  for (const f of G.snow.flakes) {
    assert.ok(Math.abs(f.x - G.me.x) <= S.SNOW_BOX + 1e-9);
    assert.ok(Math.abs(f.y - G.me.y) <= S.SNOW_BOX + 1e-9);
  }
  assert.equal(drawn(), S.FLAKES[2]);
  G.theme = "off";
});

test("hóesés: szünetben elfogynak a pelyhek, kikapcsolt témánál nincs", () => {
  setup();
  S.stepSnowfall(0.016);
  G.snow.falling = false;
  G.snow.t = 1e9;
  for (let i = 0; i < 400; i++) S.stepSnowfall(0.1);
  assert.equal(S.shownFlakes(), 0);
  assert.equal(drawn(), 0);
  G.theme = "off";
  S.stepSnowfall(0.016);
  assert.equal(drawn(), 0);
});

test("hóesés: a havazás és a szünet váltakozik", () => {
  setup();
  S.stepSnowfall(0.016);
  const first = G.snow.falling;
  for (let i = 0; i < 1000 && G.snow.falling == first; i++) S.stepSnowfall(0.2);
  assert.notEqual(G.snow.falling, first);
  G.theme = "off";
});
