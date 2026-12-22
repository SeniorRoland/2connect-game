// Autólámpák közös része: a forgalom (cars.js) és a szerelő furgonja
// (vehicle.js) ugyanúgy, szürkülettől (az utcai lámpák küszöbével) világít.
// Fényforrás nincs: az anyag fénylik, az út fénykúpja additív, átlátszó lap,
// ezért nem kell hozzá árnyaló-újrafordítás.
import * as THREE from "three";
import { G } from "./state.js";
import { lampsLit } from "./streetlights.js";

export const beamMaterial = () =>
  new THREE.MeshBasicMaterial({
    color: 0xffe9b0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
// Trapéz a kocsi előtt: fél hossza d, a félszélessége a lámpánál w0, elöl w1.
export function beamShape(d, w0, w1) {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-d, -w0, 0, -d, w0, 0, d, w1, 0, -d, -w0, 0, d, w1, 0, d, -w1, 0],
      3,
    ),
  );
  return g;
}
// Beállítja egy kocsifajta anyagait; visszaadja, hogy ég-e a lámpa.
export function lightCar(head, tail, beam, lamps = G.lamps) {
  const on = lampsLit(lamps),
    k = Math.min(1, lamps);
  head.emissive.setHex(on ? 0xfff4d0 : 0);
  head.emissiveIntensity = 0.6 + 0.6 * k;
  tail.emissive.setHex(on ? 0xd01818 : 0);
  tail.emissiveIntensity = 0.5 + 0.5 * k;
  beam.opacity = on ? 0.3 * k : 0;
  beam.visible = on;
  return on;
}
