// Fák rajza fajta szerint (scenery.js tree): lombos, kis, közepes és
// óriásfenyő; közelről részletes, távolról kevés kockából; télen havas.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const { testHooks } = await import("../src/renderer.js");
const { tree, treeHeight, garden } = await import("../src/scenery.js");
const { LEAFY, SMALL_PINE, PINE, GIANT } = await import("../src/town.js");

function draw(fn) {
  const cubes = [];
  testHooks.cube = (...a) => cubes.push(a);
  try {
    fn();
  } finally {
    delete testHooks.cube;
  }
  return cubes;
}
const top = (cubes) => Math.max(...cubes.map((c) => c[2] + c[5]));

test("a fenyők mérete fajta szerint nő, az óriás igazán nagy", () => {
  G.theme = "off";
  const h = [SMALL_PINE, PINE, GIANT].map((k) =>
    top(draw(() => tree(0, 0, 1, 0, k, false))),
  );
  assert.ok(h[0] < h[1] && h[1] < h[2], h.join(" "));
  assert.ok(h[2] > 2.5 * h[1], "óriás: " + h.join(" "));
  for (const k of [LEAFY, SMALL_PINE, PINE, GIANT])
    assert.ok(
      Math.abs(treeHeight(1, k) - top(draw(() => tree(0, 0, 1, 0, k, false)))) <
        0.25,
    );
});

test("közelről részletes, távolról kevés kocka", () => {
  G.theme = "off";
  for (const k of [LEAFY, PINE]) {
    const near = draw(() => tree(0, 0, 1, 3, k, false)).length,
      far = draw(() => tree(0, 0, 1, 3, k, true)).length;
    assert.ok(near >= 60, `${k} közel: ${near}`);
    assert.ok(far <= 12, `${k} távol: ${far}`);
  }
});

test("télen hó a fenyőágakon, nyáron nincs fehér kocka", () => {
  const white = (cubes) => cubes.filter((c) => c[6] == 0xf4f8fb).length;
  G.theme = "off";
  assert.equal(white(draw(() => tree(0, 0, 1, 0, PINE, false))), 0);
  G.theme = "on";
  assert.ok(white(draw(() => tree(0, 0, 1, 0, PINE, false))) > 5);
  assert.ok(white(draw(() => tree(0, 0, 1, 0, PINE, true))) > 0);
  G.theme = "off";
});

test("fajta nélküli (régi) fa rajza változatlan", () => {
  G.theme = "off";
  const a = draw(() => garden(1, 2, 0.8, 4)),
    b = draw(() => tree(1, 2, 0.8, 4, undefined, false));
  assert.deepEqual(b, a);
});
