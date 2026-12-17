import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const THREE = await import("three");
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { METER, placeFigure, stepRate, crouchTarget, markWork } = await import("../src/characters.js");

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test("placeFigure: talp a talajon, a modell előre-iránya a játékbeli heading", () => {
  const h = new THREE.Object3D();
  for (const a of [0, Math.PI / 2, 2.5]) {
    placeFigure(h, 1, 2, a);
    h.updateMatrixWorld(true);
    const o = new THREE.Vector3(0, 0, 0).applyMatrix4(h.matrixWorld);
    const f = new THREE.Vector3(0, 0, 1).applyMatrix4(h.matrixWorld).sub(o).normalize();
    const up = new THREE.Vector3(0, 1, 0).applyMatrix4(h.matrixWorld).sub(o);
    close(o.x, 1); close(o.y, -2); close(o.z, 0);
    close(f.x, Math.cos(a)); close(f.y, -Math.sin(a)); close(f.z, 0);
    close(up.z, METER); close(up.x, 0); close(up.y, 0);
  }
});

test("stepRate: lépésütem a sebességből, felső korláttal", () => {
  close(stepRate(0.2), (0.2 / 0.18) * 4.4);
  assert.equal(stepRate(0.95), 9);
  assert.equal(stepRate(0), 0);
});

test("crouchTarget: kötéstálcánál és munka után 1 másodpercig", () => {
  assert.equal(crouchTarget("tray", 0, 5000), 1);
  assert.equal(crouchTarget("play", 5500, 5000), 1);
  assert.equal(crouchTarget("play", 5000, 5000), 0);
  assert.equal(crouchTarget("map", 0, 5000), 0);
});

test("markWork: csak állapotváltoztató művelet után", () => {
  town.fresh(8);
  G.workUntil = 0;
  markWork(() => {}, 100);
  assert.equal(G.workUntil, 0);
  markWork(() => { G.hand = "Kábel 1×1"; }, 100);
  assert.equal(G.workUntil, 1100);
  assert.equal(markWork(() => 7, 200), 7);
});
