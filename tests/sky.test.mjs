// Ég: a napárnyék kerete a kamera fókuszát követi, a felhők sodródnak.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { CLOUD_H, SHADOW_MAP, cloudPuffs, driftClouds, shadowFrame } =
  await import("../src/sky.js");

test("az árnyékkeret a kirajzolt körzetet fedi, és képponthoz illeszkedik", () => {
  const iso = shadowFrame({ x: 1.234, y: -2.345 }, true, 2.05);
  assert.ok(
    Math.abs(iso.half - (2.05 * 1.6 + 2)) < 1e-9,
    "izometrikus fél méret",
  );
  const texel = (2 * iso.half) / SHADOW_MAP;
  for (const k of ["x", "y"]) {
    const q = iso[k] / texel;
    assert.ok(Math.abs(q - Math.round(q)) < 1e-6, k + " a képpontrácson");
  }
  assert.ok(Math.abs(iso.x - 1.234) <= texel / 2 + 1e-9);
  assert.equal(shadowFrame({ x: 0, y: 0 }, false, 2.05).half, 12);
});

test("a felhők a pálya fölött, magasan, kockákból állnak", () => {
  const clouds = cloudPuffs();
  assert.ok(clouds.length >= 6 && clouds.length <= 12, "felhőszám");
  for (const c of clouds) {
    assert.ok(Math.abs(c.x) <= 25 && Math.abs(c.y) <= 25);
    assert.ok(c.puffs.length >= 3, "több kockából");
    for (const p of c.puffs)
      assert.ok(p.h >= CLOUD_H - 0.5 && p.h <= CLOUD_H + 1);
  }
  assert.deepEqual(cloudPuffs(), clouds, "minden játékban ugyanígy indul");
});

test("a felhők a széllel sodródnak, és a túloldalon visszatérnek", () => {
  const c = [
    { x: 24.9, y: 3, puffs: [] },
    { x: 0, y: 0, puffs: [] },
  ];
  driftClouds(c, 1);
  assert.ok(c[0].x < -24, "a szélen átbukott: " + c[0].x);
  assert.ok(c[1].x > 0 && c[1].x < 1, "lassan sodródik: " + c[1].x);
  assert.equal(c[1].y, 0);
});

test("a felhő FPS-ben az égen látszik, felülnézetben nem takarja a pályát", async () => {
  const { cloudFade } = await import("../src/sky.js");
  assert.equal(cloudFade(false), 0.9);
  assert.equal(cloudFade(true), 0);
});
