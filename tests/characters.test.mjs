import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const THREE = await import("three");
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { METER, placeFigure, stepRate, stride, crouchTarget, markWork, poseCrouch, poseSit } = await import("../src/characters.js");
const { resetPose } = await import("../src/rig.js");
const { WALK_SPEED } = await import("../src/movement.js");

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

test("placeFigure: a z argumentum a talp magassága (terasz)", () => {
  const h = new THREE.Object3D();
  placeFigure(h, 1, 2, 0, 0.54);
  assert.equal(h.position.z, 0.54);
  close(h.position.x, 1);
  close(h.position.y, -2);
  placeFigure(h, 1, 2, 0);
  assert.equal(h.position.z, 0);
});

test("METER: a figurák a régi kockás figurák méretében (az autóhoz, oszlopokhoz, állatokhoz illően)", () => {
  assert.equal(METER, 0.18);
  // a régi kockás szerelő sisakteteje 0,34
  assert.ok(Math.abs(1.8 * METER - 0.34) < 0.03);
});

test("stepRate: lépésütem a sebességből, felső korláttal", () => {
  close(stepRate(0.2), (0.2 / METER) * 4.4);
  assert.equal(stepRate(0.95), 16);
});

test("gyaloglás: fürge járás a házakhoz mért léptékben, természetes lépéshossz", () => {
  assert.equal(WALK_SPEED, 0.4);
  // kb. 2,2 m/s: élénk séta, természetes (petike-) lépéshosszal
  close(WALK_SPEED / METER, 2.2222, 1e-3);
  assert.equal(stride(WALK_SPEED), 0.6);
  // a talp legfeljebb 10%-ot csúszik: lépésütem × lépéshossz ≈ sebesség (a petike 4,4 rad/m-e 0,6-os kilengésnél)
  const needed = (WALK_SPEED / METER) * 4.4 * (0.6 / stride(WALK_SPEED));
  assert.ok(Math.abs(needed / stepRate(WALK_SPEED) - 1) < 0.1, String(needed / stepRate(WALK_SPEED)));
  assert.equal(stepRate(0), 0);
});

test("crouchTarget: kötéstálcánál és munka után 1 másodpercig", () => {
  assert.equal(crouchTarget("tray", 0, 5000), 1);
  assert.equal(crouchTarget("play", 5500, 5000), 1);
  assert.equal(crouchTarget("play", 5000, 5000), 0);
  assert.equal(crouchTarget("map", 0, 5000), 0);
  // munka után elindulva feláll, a tálcánál nem
  assert.equal(crouchTarget("play", 5500, 5000, 0.5), 0);
  assert.equal(crouchTarget("play", 5500, 5000, 0.04), 1);
  assert.equal(crouchTarget("tray", 0, 5000, 0.5), 1);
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

test("poseCrouch: képkockáról képkockára ugyanaz a póz, a lábfej vízszintes", () => {
  const o = () => new THREE.Object3D();
  const r = { hip: [o(), o()], knee: [o(), o()], foot: [o(), o()], sh: [o(), o()], inner: o(), elbow: [0, 0], hipH: 0.84, kneeH: 0.52, ankleH: 0.08 };
  const frame = () => {
    resetPose(r);
    poseCrouch(r, 1);
    return [r.hip[0].rotation.x, r.knee[0].rotation.x, r.foot[0].rotation.x, r.inner.position.y, r.inner.rotation.x];
  };
  const first = frame();
  for (let i = 0; i < 5; i++) frame();
  assert.deepEqual(frame(), first);
  close(first[0] + first[1] + first[2] + first[4], 0);
});

test("poseSit: a comb vízszintes, a csípő az ülés fölött, a talp a földön", () => {
  const o = () => new THREE.Object3D();
  const r = { hip: [o(), o()], knee: [o(), o()], foot: [o(), o()], sh: [o(), o()], inner: o(), elbow: [0, 0], hipH: 0.84, kneeH: 0.52, ankleH: 0.08, thighR: 0.07 };
  resetPose(r);
  poseSit(r, 0.53);
  close(r.hip[0].rotation.x, -Math.PI / 2);
  assert.ok(r.knee[0].rotation.x > 1 && r.knee[0].rotation.x <= 1.45);
  // a csípő ízülete az ülés + fél comb magasságában
  close(r.inner.position.y + r.hipH, 0.53 + 0.07 + 0.02);
});
