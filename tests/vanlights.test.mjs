// A furgon lámpái (vehicle.js): szürkülettől világítanak, mint a többi autóé.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { freshLevel } = await import("../src/town.js");
const V = await import("../src/vehicle.js");
const C = await import("../src/cars.js");

const at = (lamps, ride = false, fade = false) => {
  G.lamps = lamps;
  G.ride = ride;
  V.updateVehicle(fade);
};
const glows = (mesh) => mesh.material.emissive.getHex() != 0;

test("két fényszóró elöl, két hátsó lámpa a hátsó ajtókon", () => {
  freshLevel("easy");
  G.view = "play";
  assert.equal(V.headlights.length, 2);
  assert.equal(V.taillights.length, 2);
  at(0);
  V.vehicle.updateMatrixWorld(true);
  const x = (m) =>
    V.vehicle.worldToLocal(m.getWorldPosition(m.position.clone())).x;
  assert.ok(V.headlights.every((m) => x(m) > 0.4));
  assert.ok(V.taillights.every((m) => x(m) < -0.4));
  // a hátsó lámpák a furgon két szélén, nem az ajtók közepén
  const y = V.taillights.map(
    (m) => V.vehicle.worldToLocal(m.getWorldPosition(m.position.clone())).y,
  );
  assert.ok(y[0] * y[1] < 0 && y.every((v) => Math.abs(v) > 0.14), String(y));
});

test("nappal sötét, szürkülettől világít; fénykúp csak vezetés közben", () => {
  const all = [...V.headlights, ...V.taillights];
  at(0, true);
  assert.ok(!all.some(glows));
  assert.equal(V.vanBeam.visible, false);
  at(1);
  assert.ok(all.every(glows), "leállítva is ég");
  assert.equal(V.vanBeam.visible, false);
  at(1, true);
  assert.equal(V.vanBeam.visible, true);
  assert.ok(V.vanBeam.material.opacity > 0);
  at(0);
  assert.ok(!all.some(glows));
});

test("az áttetsző furgon lámpája a többi autóét nem halványítja", () => {
  at(1, false, true);
  assert.ok(V.headlights[0].material.opacity < 1);
  assert.equal(C.HEAD_MAT.opacity, 1);
  assert.notEqual(V.headlights[0].material, C.HEAD_MAT);
  at(0);
});
