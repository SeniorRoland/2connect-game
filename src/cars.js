// Parkoló és közlekedő autók térbeli teste (13. szakasz): kombi a
// petike-a-parkban autója szerint, kerek (henger) kerekekkel, a lejtőn
// bólintva. A testek az első rajzoláskor épülnek (mellékhatás csak a
// renderer képkockájából), a helyzetük az ambient.js carPose-ából jön.
import * as THREE from "three";
import { G } from "./state.js";
import { LAYOUT } from "./layout.js";
import { world3 } from "./runtime.js";
import { SHADOW_LAYER } from "./layers.js";
import { CAR, carPose } from "./ambient.js";
import { isNewTown } from "./terrain.js";

export const CAR_COLORS = [
  0xc0392b, 0x2e6fb7, 0xe8e4da, 0x3d4450, 0xd4a017, 0x2f7d5b, 0x8e8e93,
  0x6b2737, 0x1d1f24,
];
const materials = {};
const material = (color, opacity = 1) =>
  (materials[color + ":" + opacity] ??= new THREE.MeshLambertMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity == 1,
  }));
const boxGeometry = new THREE.BoxGeometry(1, 1, 1),
  tyreGeometry = new THREE.CylinderGeometry(1, 1, 1, 20),
  rimGeometry = new THREE.CylinderGeometry(1, 1, 1, 12);
// Doboz a kocsi helyi koordinátáiban: u előre, v balra, h a talaj fölött;
// félméretek (hu, hv) és teljes magasság (l), mint a cube-nál.
function part(group, u, v, h, hu, hv, l, color, opacity = 1) {
  const mesh = new THREE.Mesh(boxGeometry, material(color, opacity));
  mesh.position.set(u, -v, h + l / 2);
  mesh.scale.set(2 * hu, 2 * hv, l);
  if (opacity == 1) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(SHADOW_LAYER);
  }
  group.add(mesh);
}
export function buildCar(color) {
  const group = new THREE.Group(),
    { L, W, BELT, ROOF, R } = CAR,
    trim = 0x16181c,
    chrome = 0xb9bec4,
    glass = 0x9cc3d5;
  part(group, 0, 0, R * 0.55, L, W, BELT - R * 0.55, color); // karosszéria
  for (const s of [-1, 1]) {
    part(group, s * (L - 0.005), 0, R * 0.5, 0.014, W - 0.008, 0.04, trim); // lökhárító
    part(
      group,
      L + 0.001,
      s * (W * 0.62),
      BELT - 0.05,
      0.005,
      W * 0.2,
      0.024,
      0xf5f2e8,
    ); // fényszóró
    part(
      group,
      -L - 0.001,
      s * (W * 0.72),
      BELT - 0.05,
      0.005,
      W * 0.16,
      0.03,
      0xc0262a,
    ); // hátsó lámpa
    part(
      group,
      L * 0.42,
      s * (W + 0.014),
      BELT - 0.012,
      0.014,
      0.014,
      0.018,
      color,
    ); // tükör
    part(
      group,
      -L * 0.13,
      s * (W - 0.024),
      ROOF + 0.004,
      L * 0.6,
      0.005,
      0.008,
      chrome,
    ); // tetősín
    for (const u of [0.53, 0.09, -0.34, -0.72]) // A, B, C, D oszlop
      part(
        group,
        u * L,
        s * (W - 0.007),
        BELT,
        0.009,
        0.008,
        ROOF - BELT,
        color,
      );
    part(group, s * (L + 0.003), 0, R * 0.62, 0.003, 0.05, 0.022, 0xf2f2f2); // rendszám
  }
  part(
    group,
    L * 0.56,
    0,
    BELT,
    0.025,
    W - 0.016,
    (ROOF - BELT) * 0.85,
    glass,
    0.75,
  ); // szélvédő
  part(group, -L * 0.1, 0, BELT, L * 0.63, W - 0.012, ROOF - BELT, glass, 0.75); // utastér üvege
  part(group, -L * 0.1, 0, ROOF, L * 0.66, W - 0.005, 0.016, color); // tető
  part(group, L * 0.79, 0, BELT - 0.006, L * 0.21, W - 0.005, 0.008, color); // motorháztető
  part(group, L + 0.002, 0, R * 0.95, 0.003, W * 0.42, 0.03, trim); // hűtőrács
  const wheels = [];
  for (const u of [CAR.AXLE, -CAR.AXLE])
    for (const s of [-1, 1]) {
      const hub = new THREE.Group();
      hub.position.set(u, -s * (W - 0.012), R);
      const tyre = new THREE.Mesh(tyreGeometry, material(0x1a1a1a)),
        rim = new THREE.Mesh(rimGeometry, material(0x8d939a));
      tyre.scale.set(R, 0.05, R); // a henger tengelye a helyi y (a kocsi v-je)
      rim.scale.set(R * 0.58, 0.056, R * 0.58);
      tyre.castShadow = true;
      tyre.layers.enable(SHADOW_LAYER);
      hub.add(tyre, rim);
      group.add(hub);
      wheels.push(hub);
    }
  group.userData.wheels = wheels;
  group.rotation.order = "ZYX";
  return group;
}
let parked = null,
  moving = [],
  builtFor;
function place(group, x, y, a, spin = 0) {
  const { z, pitch } = carPose(x, y, a);
  group.position.set(x, -y, z);
  group.rotation.set(0, pitch, -a);
  for (const w of group.userData.wheels) w.rotation.y = spin;
}
// Képkockánként a renderer hívja: a parkoló autók egyszer kerülnek a
// helyükre, a közlekedők a G.traffic szerint.
export function updateCars() {
  if (builtFor !== G.g) {
    builtFor = G.g;
    for (const g of [...(parked || []), ...moving]) world3.remove(g);
    parked = [];
    moving = [];
    if (isNewTown())
      LAYOUT.props.forEach((p, i) => {
        if (p.type != "car") return;
        const car = buildCar(CAR_COLORS[i % 5]);
        place(car, p.x, p.y, p.a);
        world3.add(car);
        parked.push(car);
      });
  }
  while (moving.length < G.traffic.length) {
    const car = buildCar(CAR_COLORS[5 + (moving.length % 4)]);
    world3.add(car);
    moving.push(car);
  }
  moving.forEach((car, i) => {
    const t = G.traffic[i];
    car.visible = !!t;
    if (t) place(car, t.x, t.y, t.a, t.spin || 0);
  });
}
