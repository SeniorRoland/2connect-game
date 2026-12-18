// Grafikai minőség (petike mintájára): szintek, címbeli felülírás, lassú
// gépen automatikus visszaváltás.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();

const { G } = await import("../src/state.js");
const { initialLevel, shadowSize, watchFrame, resetWatch, onQualityChange } =
  await import("../src/quality.js");

test("a szint asztalon 2, telefonon 1, a cím felülírja", () => {
  assert.deepEqual(initialLevel("", false), { level: 2, forced: false });
  assert.deepEqual(initialLevel("", true), { level: 1, forced: false });
  assert.deepEqual(initialLevel("?quality=low", false), {
    level: 0,
    forced: true,
  });
  assert.deepEqual(initialLevel("?quality=high", true), {
    level: 2,
    forced: true,
  });
  assert.deepEqual(initialLevel("?quality=xyz", false), {
    level: 2,
    forced: false,
  });
  assert.deepEqual([2, 1, 0].map(shadowSize), [2048, 1024, 0]);
});

const run = (seconds, dt, active = true) => {
  let changed = false;
  for (let t = 0; t < seconds; t += dt)
    changed = watchFrame(dt, active) || changed;
  return changed;
};

test("tartósan 25 kép/mp alatt egy szinttel lejjebb vált", () => {
  const seen = [];
  G.quality = { level: 2, forced: false };
  onQualityChange((l) => seen.push(l));
  resetWatch();
  assert.equal(run(20, 1 / 60), false, "gyors gépen marad");
  assert.equal(G.quality.level, 2);
  assert.equal(run(12, 1 / 15), true, "lassú gépen vált");
  assert.equal(G.quality.level, 1);
  assert.deepEqual(seen, [2, 1]);
});

test("rövid akadás, szünet vagy kényszerített szint nem vált", () => {
  G.quality = { level: 2, forced: false };
  resetWatch();
  run(5, 1 / 60);
  assert.equal(run(1, 1 / 10), false, "egy másodperces akadás");
  assert.equal(run(20, 1 / 10, false), false, "nem játék közben");
  G.quality = { level: 2, forced: true };
  resetWatch();
  assert.equal(run(20, 1 / 10), false, "?quality=");
  G.quality = { level: 0, forced: false };
  resetWatch();
  assert.equal(run(20, 1 / 10), false, "0 alá nem megy");
  assert.equal(G.quality.level, 0);
});
