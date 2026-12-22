import { COMPANY } from "./name.js";
import * as THREE from "three";
import { VAN_SCALE } from "./van.js";
import { vanPose } from "./vanpose.js";
import { G } from "./state.js";
import { fps, world3 } from "./runtime.js";
import { nearRear } from "./equipment.js";
import { SHADOW_LAYER } from "./layers.js";
import { beamMaterial, beamShape, lightCar } from "./carlights.js";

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
// A karosszéria oldalprofilja a fotó szerint (helyi x előre, z fel): rövid, előre lejtő
// motorháztető, erősen döntött szélvédő, a tető a szélvédő tetejétől hátra egyenes, függőleges far.
export const ROOF_Z = 0.4775,
  HOOD = { front: [0.43, 0.255], back: [0.25, 0.3] },
  WINDSHIELD = { base: HOOD.back, top: [0.08, ROOF_Z] };
const PROFILE = [
    [-0.445, 0.07],
    [0.455, 0.07],
    [0.455, 0.225],
    HOOD.front,
    HOOD.back,
    WINDSHIELD.top,
    [-0.445, ROOF_Z],
  ],
  // az első ajtó ablaka: elöl az A-oszlop a szélvédővel párhuzamosan, hátul a B-oszlop
  SIDE_WINDOW = [
    [-0.05, 0.28],
    [0.232, 0.29],
    [0.077, 0.455],
    [-0.05, 0.455],
  ];
const shapeOf = (points) =>
  new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)));
// Az x–z síkban rajzolt alakzat a kocsi oldalán (y-ban `y`-tól befelé `depth` vastagon).
function vehicleShape(parent, shape, y, depth, color, opacity = 1) {
  const part = new THREE.Mesh(
    depth
      ? new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
      : new THREE.ShapeGeometry(shape),
    vehicleMaterial(color, opacity),
  );
  part.rotation.x = Math.PI / 2; // a helyi y → z, a helyi z → −y
  part.position.y = y;
  part.castShadow = part.receiveShadow = opacity == 1;
  if (opacity == 1) part.layers.enable(SHADOW_LAYER);
  parent.add(part);
  return part;
}
// Ferde lap két x–z pont között (a `b` előrébb), a külső lapja a két pont vonalán.
function vehicleSlab(parent, a, b, width, thick, color, opacity = 1) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    angle = Math.atan2(dz, dx),
    part = vehicleBox(
      parent,
      (a[0] + b[0]) / 2 + (Math.sin(angle) * thick) / 2,
      0,
      (a[1] + b[1]) / 2 - (Math.cos(angle) * thick) / 2,
      Math.hypot(dx, dz),
      width,
      thick,
      color,
      opacity,
    );
  part.rotation.y = -angle;
  return part;
}
// Az A-oszlop 0,002-vel a szélvédő síkja fölött, és az oldalfal síkjain (y = ±0,19, ±0,20)
// kívül: a vele egy síkba eső lapok villództak a szélvédő két szélén.
const PILLAR_LIFT = 0.002,
  lifted = ([x, z]) => {
    const dx = WINDSHIELD.base[0] - WINDSHIELD.top[0],
      dz = WINDSHIELD.base[1] - WINDSHIELD.top[1],
      len = Math.hypot(dx, dz);
    // a szélvédő kifelé (előre-fel) mutató normálja
    return [x - (dz / len) * PILLAR_LIFT, z + (dx / len) * PILLAR_LIFT];
  };
export const aPillars = [];
for (const s of [-1, 1]) {
  const side = shapeOf(PROFILE);
  side.holes.push(
    new THREE.Path(SIDE_WINDOW.map(([x, z]) => new THREE.Vector2(x, z))),
  );
  vehicleShape(vehicleParts, side, s > 0 ? 0.2 : -0.19, 0.01, 0xf0f5f2);
  vehicleShape(
    vehicleParts,
    shapeOf(SIDE_WINDOW),
    s * 0.193,
    0,
    0x2a3a44,
    0.45,
  );
  // az A-oszlop és az ablak alsó éle sötét keret
  const pillar = vehicleSlab(
    vehicleParts,
    lifted(WINDSHIELD.top),
    lifted(WINDSHIELD.base),
    0.02,
    0.012,
    0x22282d,
  );
  pillar.position.y = s * 0.191;
  pillar.userData.lift = PILLAR_LIFT;
  aPillars.push(pillar);
}
// a fülke és a raktér teteje egy szintben
export const roofs = [
  vehicleBox(
    vehicleParts,
    0.005,
    0,
    ROOF_Z - 0.0175,
    0.15,
    0.38,
    0.035,
    0xf5fbff,
  ),
  vehicleBox(
    vehicleParts,
    -0.25,
    0,
    ROOF_Z - 0.0175,
    0.39,
    0.38,
    0.035,
    0xf5fbff,
  ),
];
vehicleBox(vehicleParts, -0.09, 0, 0.3, 0.025, 0.39, 0.32, 0xf0f5f2);
export const hood = vehicleSlab(
  vehicleParts,
  HOOD.back,
  HOOD.front,
  0.38,
  0.02,
  0xf0f5f2,
);
export const windshield = vehicleSlab(
  vehicleParts,
  WINDSHIELD.top,
  WINDSHIELD.base,
  0.36,
  0.006,
  0x2a3a44,
  0.35,
);
// orr: függőleges eleje, ferde átmenet a motorháztetőbe, hűtőrács, fényszórók
// (0,38 széles: az oldalfal y = ±0,19-től kifelé áll, a szélük nem esik egy síkba)
export const noseParts = [
  vehicleBox(vehicleParts, 0.4475, 0, 0.1475, 0.015, 0.38, 0.155, 0xf0f5f2),
  vehicleSlab(vehicleParts, HOOD.front, [0.455, 0.225], 0.38, 0.015, 0xf0f5f2),
];
vehicleBox(vehicleParts, 0.457, 0, 0.17, 0.006, 0.22, 0.045, 0x33434b);
for (let y of [-0.08, -0.04, 0, 0.04, 0.08])
  vehicleBox(vehicleParts, 0.461, y, 0.17, 0.004, 0.022, 0.006, 0xa2adb1);
export const mirrors = [];
// Lámpák: saját anyaggal, mert a takaráskor áttetsző furgonnal együtt
// halványulnak (vehicleMaterials), a többi autó lámpája nem.
const lampMaterial = (key, color) => {
  const m = new THREE.MeshLambertMaterial({ color });
  m.userData.baseOpacity = 1;
  return (vehicleMaterials[key] = m);
};
const HEAD = lampMaterial("headlight", 0xffe6aa),
  TAIL = lampMaterial("taillight", 0xd93628);
export const headlights = [],
  taillights = [];
for (let s of [-1, 1]) {
  const head = vehicleBox(
    vehicleParts,
    0.452,
    s * 0.135,
    0.205,
    0.012,
    0.085,
    0.035,
    0xffe6aa,
  );
  head.material = HEAD;
  headlights.push(head);
  mirrors.push(
    vehicleBox(
      vehicleParts,
      0.215,
      s * 0.215,
      0.33,
      0.035,
      0.05,
      0.045,
      0x22282d,
    ),
  );
  // kerékjárati ívek (sötét műanyag), mint a fotón
  for (const x of [-0.29, 0.29])
    vehicleBox(vehicleParts, x, s * 0.203, 0.222, 0.25, 0.008, 0.024, 0x2b3036);
  vehicleBox(
    vehicleParts,
    0.045,
    s * 0.207,
    0.245,
    0.035,
    0.012,
    0.012,
    0x384b53,
  );
}
vehicleBox(vehicleParts, -0.25, 0, 0.445, 0.4, 0.32, 0.018, 0xe6efeb);
vehicleBox(vehicleParts, 0.46, 0, 0.11, 0.03, 0.41, 0.04, 0x313d45);
vehicleBox(vehicleParts, -0.46, 0, 0.11, 0.03, 0.41, 0.04, 0x313d45);
for (let s of [-1, 1]) {
  let hinge = new THREE.Group();
  hinge.position.set(-0.445, s * 0.19, 0);
  vehicleParts.add(hinge);
  vehicleBox(hinge, 0, -s * 0.095, 0.305, 0.025, 0.19, 0.32, 0xe9f0ee);
  const tail = vehicleBox(
    hinge,
    -0.016,
    -s * 0.02, // a furgon szélén
    0.23,
    0.01,
    0.02,
    0.07,
    0xd93628,
  );
  tail.material = TAIL;
  taillights.push(tail);
  vehicleDoors.push({ hinge, sign: s });
}
// fénykúp az úton a furgon előtt, csak vezetés közben (a forgalomban is csak
// a haladó autóknak van)
const BEAM_D = 0.6;
export const vanBeam = new THREE.Mesh(
  beamShape(BEAM_D, 0.17, 0.34),
  beamMaterial(),
);
vanBeam.position.set(0.47 + BEAM_D, 0, 0.025);
vanBeam.renderOrder = 2;
vehicle.add(vanBeam);
// Fényezés a fotó szerint: a fehér oldalon alul a hátsó rész felé emelkedő kék ív, fekete
// oldalvédő léc, sötét küszöb, a raktér oldalán kék „2Connect” felirat, alatta
// „türelmet kérünk”. Oldalanként egy vászon-matrica a karosszéria előtt; a front mindkét oldalon elöl van,
// a szöveg kívülről olvasható. Az átlátszó részeket az alphaTest dobja el (a fülke ablaka).
const LIVERY = { x0: -0.447, x1: 0.345, z0: 0.07, z1: 0.46, W: 1024, H: 512 };
function drawLivery(ctx, frontLeft) {
  const { x0, x1, z0, z1, W, H } = LIVERY,
    X = (x) => (frontLeft ? (x1 - x) / (x1 - x0) : (x - x0) / (x1 - x0)) * W,
    Z = (z) => ((z1 - z) / (z1 - z0)) * H,
    k = W / (x1 - x0);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#3a4248"; // küszöb
  ctx.fillRect(0, Z(0.085), W, Z(z0) - Z(0.085));
  ctx.fillStyle = "#1838c8"; // kék ív
  ctx.beginPath();
  ctx.moveTo(X(0.14), Z(0.085));
  ctx.quadraticCurveTo(X(-0.17), Z(0.13), X(x0), Z(0.37));
  ctx.lineTo(X(x0), Z(0.085));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#24292e"; // oldalvédő léc
  ctx.fillRect(
    Math.min(X(0.03), X(-0.33)),
    Z(0.18),
    Math.abs(X(0.03) - X(-0.33)),
    Z(0.145) - Z(0.18),
  );
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1a36b4";
  ctx.font = `bold ${Math.round(0.05 * k)}px sans-serif`;
  ctx.fillText(COMPANY, X(-0.215), Z(0.37));
  ctx.font = `bold ${Math.round(0.024 * k)}px sans-serif`;
  ctx.fillText("türelmet kérünk", X(-0.215), Z(0.33));
}
export const livery = [1, -1].map((side) => {
  const { x0, x1, z0, z1, W, H } = LIVERY,
    canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  // a +y oldalon kívülről nézve a front (+x) balra esik
  drawLivery(canvas.getContext("2d"), side > 0);
  const material = new THREE.MeshLambertMaterial({
    map: new THREE.CanvasTexture(canvas),
    alphaTest: 0.5,
  });
  material.userData.baseOpacity = 1;
  vehicleMaterials["livery" + side] = material;
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, z1 - z0),
    material,
  );
  // a sík normálja kifelé, a helyi y felfelé, a helyi x = y × n
  const n = new THREE.Vector3(0, side, 0),
    up = new THREE.Vector3(0, 0, 1);
  decal.quaternion.setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(
      new THREE.Vector3().crossVectors(up, n),
      up,
      n,
    ),
  );
  decal.position.set((x0 + x1) / 2, side * 0.209, (z0 + z1) / 2);
  decal.receiveShadow = true;
  vehicleParts.add(decal);
  return decal;
});
// Tetőcsomagtartó (két hosszanti sín lábakon, három keresztrúd) a tető hosszában és szélességében,
// rajta egy alumínium létra (az lehet hosszabb, előre a szélvédő fölé nyúlik).
const ROOF_TOP = 0.46 + 0.035 / 2;
export const roofRack = new THREE.Group(),
  ladder = new THREE.Group();
vehicleParts.add(roofRack);
roofRack.add(ladder);
for (const y of [-0.17, 0.17]) {
  for (const x of [-0.415, -0.1825, 0.05])
    vehicleBox(roofRack, x, y, ROOF_TOP + 0.0075, 0.03, 0.02, 0.015, 0x22262a);
  vehicleBox(
    roofRack,
    -0.1825,
    y,
    ROOF_TOP + 0.0225,
    0.495,
    0.016,
    0.015,
    0x2b2f33,
  );
}
for (const x of [-0.41, -0.1825, 0.045])
  vehicleBox(roofRack, x, 0, ROOF_TOP + 0.036, 0.022, 0.36, 0.012, 0x2b2f33);
const LADDER_Z = ROOF_TOP + 0.042 + 0.007,
  LADDER_LEN = 0.62,
  LADDER_X = -0.12;
for (const y of [-0.065, 0.065])
  vehicleBox(
    ladder,
    LADDER_X,
    y,
    LADDER_Z + 0.002,
    LADDER_LEN,
    0.016,
    0.018,
    0xb4bcc3,
  );
ladder.userData.rungs = 0;
for (
  let x = LADDER_X - LADDER_LEN / 2 + 0.04;
  x < LADDER_X + LADDER_LEN / 2 - 0.02;
  x += 0.062
) {
  vehicleBox(ladder, x, 0, LADDER_Z, 0.01, 0.13, 0.009, 0xb9bfc5);
  ladder.userData.rungs++;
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
        vehicleMaterial(0xd9dde0), // acélfelni
      ),
    );
    for (let side of [-1, 1]) {
      vehicleBox(wheel, 0, side * 0.039, 0, 0.085, 0.004, 0.009, 0x8e979c);
      vehicleBox(wheel, 0, side * 0.039, 0, 0.009, 0.004, 0.085, 0x8e979c);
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
// műszerfal a szélvédő alatt (a döntött üveg miatt hátrébb és alacsonyabban)
vehicleBox(vehicleCabin, 0.19, 0, 0.265, 0.1, 0.36, 0.07, 0x283c48);
vehicleBox(vehicleCabin, 0.17, 0.09, 0.31, 0.035, 0.1, 0.02, 0x132c38);
export let steeringPivot = new THREE.Group();
steeringPivot.position.set(0.15, 0.09, 0.315);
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
    pose = vanPose(G.van);
  vehicle.position.set(x, -y, pose.h);
  vehicle.rotation.order = "ZYX";
  vehicle.rotation.set(0, -pose.pitch, -a);
  steeringPivot.rotation.x = G.wheelTurn * 2.5;
  vanBeam.visible = lightCar(HEAD, TAIL, vanBeam.material) && !!G.ride;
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
    splitter: G.g.split.some((count) => count > 0),
  };
  for (let [kind, parts] of Object.entries(cargoItems))
    for (let part of parts) part.visible = stocked[kind];
}
