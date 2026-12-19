import * as THREE from "three";
import { VAN_SCALE } from "./van.js";
import { G } from "./state.js";
import { fps, world3 } from "./runtime.js";
import { nearRear } from "./equipment.js";
import { groundH } from "./terrain.js";
import { SHADOW_LAYER } from "./layers.js";

export const vehicle = new THREE.Group(),
  vehicleParts = new THREE.Group(),
  vehicleCabin = new THREE.Group(),
  vehicleCargo = new THREE.Group(),
  vehicleWheels = [],
  vehicleDoors = [];
world3.add(vehicle);
vehicle.add(vehicleParts, vehicleCabin, vehicleCargo);
// kisebb furgon: egy sávba kényelmesen befér (lásd van.js)
vehicle.scale.setScalar(VAN_SCALE);
export const vehicleMaterials = {};
export function vehicleMaterial(color, opacity = 1) {
  let key = color + ":" + opacity;
  if (!vehicleMaterials[key]) {
    vehicleMaterials[key] = new THREE.MeshLambertMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity == 1,
      side: THREE.DoubleSide,
    });
    vehicleMaterials[key].userData.baseOpacity = opacity;
  }
  return vehicleMaterials[key];
}
export function vehicleBox(parent, x, y, z, w, d, h, color, opacity = 1) {
  let part = new THREE.Mesh(
    new THREE.BoxGeometry(w, d, h),
    vehicleMaterial(color, opacity),
  );
  part.position.set(x, y, z);
  // a tömör elemek árnyékot vetnek és kapnak; az üveg nem
  part.castShadow = part.receiveShadow = opacity == 1;
  if (opacity == 1) part.layers.enable(SHADOW_LAYER);
  parent.add(part);
  return part;
}
export function vehicleTorus(parent, x, y, z, radius, tube, color) {
  let part = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 8, 24),
    vehicleMaterial(color),
  );
  part.position.set(x, y, z);
  part.castShadow = true;
  part.layers.enable(SHADOW_LAYER);
  parent.add(part);
  return part;
}
vehicleBox(vehicleParts, 0, 0, 0.13, 0.9, 0.39, 0.12, 0xf0f5f2);
vehicleBox(vehicleParts, 0.33, 0, 0.23, 0.24, 0.39, 0.12, 0xf0f5f2);
vehicleBox(vehicleParts, -0.25, 0, 0.39, 0.39, 0.39, 0.04, 0xf5fbff);
vehicleBox(vehicleParts, 0.16, 0, 0.46, 0.33, 0.39, 0.035, 0xf5fbff);
vehicleBox(vehicleParts, -0.09, 0, 0.3, 0.025, 0.39, 0.32, 0xf0f5f2);
for (let s of [-1, 1]) {
  vehicleBox(vehicleParts, -0.25, s * 0.19, 0.29, 0.39, 0.025, 0.24, 0xf0f5f2);
  vehicleBox(vehicleParts, -0.25, s * 0.205, 0.18, 0.4, 0.01, 0.045, 0x08bda9);
  vehicleBox(vehicleParts, 0.35, s * 0.19, 0.31, 0.025, 0.025, 0.27, 0xf5fbff);
  vehicleBox(vehicleParts, -0.07, s * 0.19, 0.31, 0.025, 0.025, 0.27, 0xf5fbff);
  vehicleBox(vehicleParts, 0.14, s * 0.195, 0.22, 0.4, 0.02, 0.08, 0xf0f5f2);
  vehicleBox(
    vehicleParts,
    0.14,
    s * 0.19,
    0.36,
    0.39,
    0.006,
    0.18,
    0x9bd5ed,
    0.22,
  );
  vehicleBox(vehicleParts, 0.43, s * 0.14, 0.17, 0.025, 0.08, 0.04, 0xffe6aa);
}
vehicleBox(vehicleParts, 0.35, 0, 0.36, 0.008, 0.35, 0.17, 0x9bd5ed, 0.22);
export let windshield = vehicleParts.children[vehicleParts.children.length - 1];
windshield.rotation.y = -0.22;
vehicleBox(vehicleParts, 0.43, 0, 0.205, 0.035, 0.29, 0.075, 0x33434b);
for (let y of [-0.12, -0.06, 0, 0.06, 0.12])
  vehicleBox(vehicleParts, 0.45, y, 0.205, 0.008, 0.025, 0.008, 0xa2adb1);
for (let s of [-1, 1]) {
  vehicleBox(vehicleParts, 0.24, s * 0.215, 0.34, 0.035, 0.055, 0.05, 0x2d3d45);
  vehicleBox(
    vehicleParts,
    0.045,
    s * 0.207,
    0.245,
    0.065,
    0.012,
    0.012,
    0x384b53,
  );
  vehicleBox(
    vehicleParts,
    -0.24,
    s * 0.205,
    0.31,
    0.28,
    0.012,
    0.012,
    0xd9e4e0,
  );
}
vehicleBox(vehicleParts, -0.25, 0, 0.415, 0.4, 0.32, 0.018, 0xe6efeb);
vehicleBox(vehicleParts, 0.46, 0, 0.11, 0.03, 0.41, 0.04, 0x313d45);
vehicleBox(vehicleParts, -0.46, 0, 0.11, 0.03, 0.41, 0.04, 0x313d45);
for (let s of [-1, 1]) {
  let hinge = new THREE.Group();
  hinge.position.set(-0.445, s * 0.19, 0);
  vehicleParts.add(hinge);
  vehicleBox(hinge, 0, -s * 0.095, 0.28, 0.025, 0.19, 0.27, 0xe9f0ee);
  vehicleBox(hinge, -0.016, -s * 0.16, 0.23, 0.01, 0.02, 0.07, 0xd93628);
  vehicleDoors.push({ hinge, sign: s });
}
for (let x of [-0.29, 0.29])
  for (let y of [-0.21, 0.21]) {
    let pivot = new THREE.Group(),
      wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.105, 0.07, 24),
        vehicleMaterial(0x202a30),
      );
    pivot.position.set(x, y, 0.105);
    wheel.add(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.055, 0.055, 0.075, 16),
        vehicleMaterial(0xa4b4bb),
      ),
    );
    for (let side of [-1, 1]) {
      vehicleBox(wheel, 0, side * 0.039, 0, 0.085, 0.004, 0.009, 0x45535b);
      vehicleBox(wheel, 0, side * 0.039, 0, 0.009, 0.004, 0.085, 0x45535b);
    }
    vehicle.add(pivot);
    pivot.add(wheel);
    vehicleWheels.push({ pivot, wheel, front: x > 0 });
  }
for (let y of [-0.09, 0.09]) {
  vehicleBox(vehicleCabin, 0.035, y, 0.22, 0.13, 0.13, 0.065, 0x344452);
  vehicleBox(vehicleCabin, -0.025, y, 0.3, 0.04, 0.13, 0.19, 0x344452);
  vehicleBox(vehicleCabin, -0.025, y, 0.41, 0.035, 0.075, 0.045, 0x344452);
}
vehicleBox(vehicleCabin, 0.285, 0, 0.285, 0.11, 0.36, 0.09, 0x283c48);
vehicleBox(vehicleCabin, 0.23, 0.09, 0.337, 0.035, 0.1, 0.02, 0x132c38);
export let steeringPivot = new THREE.Group();
steeringPivot.position.set(0.19, 0.09, 0.32);
vehicleCabin.add(steeringPivot);
export let steeringWheel = vehicleTorus(
  steeringPivot,
  0,
  0,
  0,
  0.052,
  0.008,
  0x17232b,
);
steeringWheel.rotation.y = Math.PI / 2;
vehicleBox(steeringPivot, 0, 0, 0, 0.018, 0.09, 0.009, 0x17232b);
export const cargoGroups = {};
export function cargoGroup(kind, y) {
  let group = new THREE.Group();
  group.position.set(-0.3, y, 0.22);
  group.userData.cargo = kind;
  vehicleCargo.add(group);
  cargoGroups[kind] = group;
  vehicleBox(group, 0, 0, -0.025, 0.16, 0.105, 0.02, 0x59676c);
  return group;
}
export let cargoCable = cargoGroup("cable", -0.12);
export let spool = new THREE.Mesh(
  new THREE.CylinderGeometry(0.047, 0.047, 0.07, 20),
  vehicleMaterial(0x26373e),
);
spool.rotation.x = Math.PI / 2;
cargoCable.add(spool);
for (let y of [-0.04, 0.04]) {
  let flange = new THREE.Mesh(
    new THREE.CylinderGeometry(0.057, 0.057, 0.008, 20),
    vehicleMaterial(0xb59065),
  );
  flange.rotation.x = Math.PI / 2;
  flange.position.y = y;
  cargoCable.add(flange);
}
export let cargoBox = cargoGroup("box", 0);
vehicleBox(cargoBox, 0, 0, 0.025, 0.12, 0.085, 0.09, 0xc3cbc7);
vehicleBox(cargoBox, -0.061, 0, 0.025, 0.004, 0.07, 0.07, 0x879a97);
export let cargoSplitter = cargoGroup("splitter", 0.12);
vehicleBox(cargoSplitter, 0, 0, 0.015, 0.12, 0.075, 0.045, 0x4d6370);
for (let y of [-0.025, 0, 0.025])
  vehicleBox(cargoSplitter, -0.065, y, 0.016, 0.02, 0.008, 0.008, 0x41bca4);
export const cargoItems = Object.fromEntries(
  Object.entries(cargoGroups).map(([kind, group]) => [
    kind,
    group.children.slice(1),
  ]),
);
export const cargoLabels = {
  cable: "Kábelek",
  box: "Kötődobozok",
  splitter: "Osztók",
};
export function cargoLabel(kind) {
  return cargoLabels[kind];
}
for (let [kind, group] of Object.entries(cargoGroups)) {
  let canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  let ctx = canvas.getContext("2d");
  ctx.fillStyle = "#163746";
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(cargoLabel(kind), 128, 42);
  let sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      depthTest: false,
    }),
  );
  sprite.scale.set(0.13, 0.033, 1);
  sprite.position.set(-0.09, 0, 0.1);
  sprite.visible = false;
  group.add(sprite);
  group.userData.label = sprite;
  let target = vehicleBox(group, 0, 0, 0.025, 0.16, 0.1, 0.12, 0xffffff, 0.001);
  target.userData.cargo = kind;
  group.userData.target = target;
}
export const cargoRay = new THREE.Raycaster();
export function cargoTarget() {
  if (!G.doorOpen || G.ride || G.mode != 1 || !nearRear()) return null;
  fps.updateMatrixWorld();
  vehicle.updateMatrixWorld(true);
  cargoRay.setFromCamera(new THREE.Vector2(0, 0), fps);
  let hit = cargoRay.intersectObjects(
    Object.values(cargoGroups).map((g) => g.userData.target),
  )[0];
  return hit && hit.distance < 1.2 ? hit.object.userData.cargo : null;
}
export function updateVehicle(fade) {
  // A terep magassága a kocsi közepén; a bólintás az elöl és hátul ±0,3-re
  // mért magasság különbségéből (a three-beli +y körül a negatív szög emeli
  // az orrot). A forgatások sorrendje: előbb az irány (z), aztán a bólintás.
  const { x, y, a } = G.van,
    dh =
      groundH(x + 0.3 * Math.cos(a), y + 0.3 * Math.sin(a)) -
      groundH(x - 0.3 * Math.cos(a), y - 0.3 * Math.sin(a));
  vehicle.position.set(x, -y, groundH(x, y));
  vehicle.rotation.order = "ZYX";
  vehicle.rotation.set(0, dh ? -Math.atan2(dh, 0.6) : 0, -a);
  steeringPivot.rotation.x = G.wheelTurn * 2.5;
  for (let material of Object.values(vehicleMaterials)) {
    let opacity = material.userData.baseOpacity * (fade ? 0.22 : 1);
    if (material.opacity != opacity) {
      material.opacity = opacity;
      material.transparent = opacity < 1;
      material.depthWrite = opacity == 1;
      material.needsUpdate = true;
    }
  }
  for (let { pivot, wheel, front } of vehicleWheels) {
    pivot.rotation.z = front ? -G.wheelTurn : 0;
    wheel.rotation.y = G.wheelSpin;
  }
  for (let { hinge, sign } of vehicleDoors)
    hinge.rotation.z = G.doorOpen ? -sign * Math.PI * 0.62 : 0;
  for (let group of Object.values(cargoGroups))
    group.userData.label.visible = G.doorOpen && !G.ride;
  let stocked = {
    cable: G.g.stock.some((count) => count > 0),
    box: G.g.boxes > 0,
    splitter:
      G.g.split.some((count) => count > 0) ||
      G.g.splitFBT.some((count) => count > 0),
  };
  for (let [kind, parts] of Object.entries(cargoItems))
    for (let part of parts) part.visible = stocked[kind];
}
