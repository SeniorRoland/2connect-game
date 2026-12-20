// A szerelőfurgon modellje: fehér, egyszintes tető, kék fényezés felirattal mindkét oldalon,
// tetőcsomagtartó létrával.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const THREE = await import("three");
const V = await import("../src/vehicle.js");

const box = (o) => new THREE.Box3().setFromObject(o);
V.vehicle.updateMatrixWorld(true);
const scale = V.vehicle.scale.x;

test("a fülke és a raktér teteje egy szintben van", () => {
  const tops = V.roofs.map((m) => box(m).max.z / scale);
  assert.equal(tops.length, 2);
  assert.ok(Math.abs(tops[0] - tops[1]) < 0.005, "tetők: " + tops);
});

test("a fényezés (kék ív, felirat) mindkét oldalon kifelé néz", () => {
  assert.equal(V.livery.length, 2);
  const sides = V.livery.map((m) => Math.sign(m.position.y)).sort();
  assert.deepEqual(sides, [-1, 1]);
  for (const m of V.livery) {
    assert.ok(Math.abs(m.position.y) > 0.205, "a karosszéria előtt");
    // a sík normálja kifelé mutat
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion);
    assert.ok(n.y * Math.sign(m.position.y) > 0.99);
  }
  // a régi türkiz csík nincs meg
  let teal = false;
  V.vehicleParts.traverse((o) => {
    if (o.material?.color?.getHex() == 0x08bda9) teal = true;
  });
  assert.equal(teal, false);
});

test("a tetőcsomagtartón létra fekszik", () => {
  const roofTop = Math.max(...V.roofs.map((m) => box(m).max.z));
  const rack = box(V.roofRack),
    ladder = box(V.ladder);
  assert.ok(rack.min.z >= roofTop - 1e-6, "a csomagtartó a tetőn");
  assert.ok(ladder.min.z >= rack.min.z, "a létra a csomagtartón");
  assert.ok(V.ladder.userData.rungs >= 6, "fokok: " + V.ladder.userData.rungs);
  // a létra a tető hosszának nagy részén végigér, de nem lóg túl a kocsin
  const body = box(V.vehicleParts);
  assert.ok(ladder.max.x - ladder.min.x > 0.55 * scale);
  assert.ok(ladder.min.x > body.min.x - 0.02 && ladder.max.x < body.max.x);
});
