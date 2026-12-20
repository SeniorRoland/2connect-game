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
import { lampsLit } from "./streetlights.js";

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
// A fényszóró és a hátsó lámpa minden kocsin közös anyag: szürkülettől
// (az utcai lámpák küszöbével) világít (emissive), így egy beállítás elég.
export const HEAD_MAT = new THREE.MeshLambertMaterial({ color: 0xf5f2e8 }),
  TAIL_MAT = new THREE.MeshLambertMaterial({ color: 0xc0262a });
// A közlekedő kocsik előtt halvány fénykúp az úttesten (fényforrás nélkül,
// additív, átlátszó lap: nem kell hozzá árnyaló-újrafordítás).
const BEAM_MAT = new THREE.MeshBasicMaterial({
  color: 0xffe9b0,
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  side: THREE.DoubleSide,
});
export function updateCarLights(lamps = G.lamps) {
  const on = lampsLit(lamps),
    k = Math.min(1, lamps);
  HEAD_MAT.emissive.setHex(on ? 0xfff4d0 : 0);
  HEAD_MAT.emissiveIntensity = 0.6 + 0.6 * k;
  TAIL_MAT.emissive.setHex(on ? 0xd01818 : 0);
  TAIL_MAT.emissiveIntensity = 0.5 + 0.5 * k;
  BEAM_MAT.opacity = on ? 0.3 * k : 0;
  BEAM_MAT.visible = on;
  return on;
}
const boxGeometry = new THREE.BoxGeometry(1, 1, 1),
  tyreGeometry = new THREE.CylinderGeometry(1, 1, 1, 20),
  rimGeometry = new THREE.CylinderGeometry(1, 1, 1, 12),
  // fénykúp: trapéz a kocsi előtt (keskeny vége a lámpánál); első
  // használatkor épül (a CAR az ambient.js körkörös importja miatt később él)
  beamGeometry = () =>
    (beamGeo ??= (() => {
      const g = new THREE.BufferGeometry(),
        w0 = CAR.W * 0.8,
        w1 = CAR.W * 1.5,
        d = 0.42;
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [-d, -w0, 0, -d, w0, 0, d, w1, 0, -d, -w0, 0, d, w1, 0, d, -w1, 0],
          3,
        ),
      );
      return g;
    })());
let beamGeo;
// Doboz a kocsi helyi koordinátáiban: u előre, v balra, h a talaj fölött;
// félméretek (hu, hv) és teljes magasság (l), mint a cube-nál.
function part(group, u, v, h, hu, hv, l, color, opacity = 1) {
  const mesh = new THREE.Mesh(
    boxGeometry,
    color?.isMaterial ? color : material(color, opacity),
  );
  mesh.position.set(u, -v, h + l / 2);
  mesh.scale.set(2 * hu, 2 * hv, l);
  if (opacity == 1) {
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(SHADOW_LAYER);
  }
  group.add(mesh);
}
// Ülő utas (törzs, fej, haj) a kocsi helyi koordinátáiban; v balra a
// világban, ami a rajzon (tükrözve) jobbra esik: a sofőr v < 0.
const SHIRTS = [0x3a6ea5, 0xb5473a, 0x4f7f4a, 0xd8c9a3, 0x55505a, 0xe0a030],
  SKINS = [0xf1c9a5, 0xd9a47a, 0x9c6b4a],
  HAIRS = [0x2b211b, 0x6b4a2b, 0xc9a25a, 0x8a8a8a];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function rider(group, u, v) {
  const person = new THREE.Group();
  person.position.set(u, -v, 0);
  part(person, 0, 0, 0.1, 0.03, 0.04, 0.09, pick(SHIRTS)); // törzs
  part(person, 0.004, 0, 0.19, 0.024, 0.022, 0.045, pick(SKINS)); // fej
  part(person, -0.004, 0, 0.226, 0.026, 0.024, 0.014, pick(HAIRS)); // haj
  group.add(person);
  return person;
}
// Rendőrautó: fehér test kék csíkkal, a tetőn kék villogó (a fény anyaga
// kocsinként saját, hogy villoghasson).
function policeKit(group) {
  const { L, W, BELT, ROOF } = CAR,
    blue = 0x1f4fa8;
  for (const s of [-1, 1]) {
    part(group, 0, s * (W + 0.002), BELT - 0.05, L * 0.97, 0.002, 0.03, blue);
    part(
      group,
      L * 0.79,
      s * (W * 0.5),
      BELT + 0.002,
      L * 0.2,
      0.01,
      0.004,
      blue,
    );
  }
  part(group, -L * 0.1, 0, ROOF + 0.016, 0.03, W * 0.6, 0.012, 0x2a2d33);
  return [-1, 1].map((s) => {
    const lamp = new THREE.Mesh(
      boxGeometry,
      new THREE.MeshLambertMaterial({ color: 0x2f6dff, emissive: 0x0a2a90 }),
    );
    lamp.position.set(-L * 0.1, -s * W * 0.32, ROOF + 0.028 + 0.012);
    lamp.scale.set(0.05, W * 0.5, 0.024);
    group.add(lamp);
    return lamp;
  });
}
// `riders`: a sofőrrel együtt (0: üres, parkoló kocsi); `police`: rendőrautó.
export function buildCar(color, { riders = 0, police = false } = {}) {
  if (police) color = 0xf4f4f2;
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
      HEAD_MAT,
    ); // fényszóró
    part(
      group,
      -L - 0.001,
      s * (W * 0.72),
      BELT - 0.05,
      0.005,
      W * 0.16,
      0.03,
      TAIL_MAT,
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
  // az utastér üvege: elöl a szélvédő, oldalt az ablakok, mind egy vékony
  // üvegfelület (a külön, vastag szélvédő-tömb túl vastagnak látszott)
  part(group, -L * 0.1, 0, BELT, L * 0.63, W - 0.012, ROOF - BELT, glass, 0.75);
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
  group.userData.riders = [];
  if (riders > 0) {
    group.userData.riders.push(rider(group, L * 0.1, -W * 0.45));
    const rear = riders > 2 ? [-1, 1] : [Math.random() < 0.5 ? -1 : 1];
    for (const s of rear)
      group.userData.riders.push(rider(group, -L * 0.33, s * W * 0.45));
  }
  group.userData.lights = police ? policeKit(group) : [];
  if (riders > 0) {
    const beam = new THREE.Mesh(beamGeometry(), BEAM_MAT);
    beam.position.set(L + 0.42, 0, 0.02);
    beam.renderOrder = 2;
    group.add(beam);
  }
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
  updateCarLights();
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
  // a közlekedő kocsi a kinézete (utasok, rendőr) változásakor újraépül
  const blink = Math.floor(performance.now() / 260) % 2;
  G.traffic.forEach((t, i) => {
    let car = moving[i];
    if (car?.userData.look !== t.look) {
      if (car) {
        world3.remove(car);
        for (const lamp of car.userData.lights) lamp.material.dispose();
      }
      car = moving[i] = buildCar(CAR_COLORS[5 + (i % 4)], t);
      car.userData.look = t.look;
      world3.add(car);
    }
    car.userData.lights.forEach((lamp, k) =>
      lamp.material.emissive.setHex(k == blink ? 0x3f7fff : 0x061640),
    );
  });
  moving.forEach((car, i) => {
    const t = G.traffic[i];
    car.visible = !!t;
    if (t) place(car, t.x, t.y, t.a, t.spin || 0);
  });
}
