const vehicle = new THREE.Group(),
  vehicleParts = new THREE.Group(),
  vehicleCabin = new THREE.Group(),
  vehicleCargo = new THREE.Group(),
  vehicleWheels = [],
  vehicleDoors = [];
world3.add(vehicle);
vehicle.add(vehicleParts, vehicleCabin, vehicleCargo);
const vehicleMaterials = {};
function vehicleMaterial(color, opacity = 1) {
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
function vehicleBox(parent, x, y, z, w, d, h, color, opacity = 1) {
  let part = new THREE.Mesh(
    new THREE.BoxGeometry(w, d, h),
    vehicleMaterial(color, opacity),
  );
  part.position.set(x, y, z);
  parent.add(part);
  return part;
}
function vehicleTorus(parent, x, y, z, radius, tube, color) {
  let part = new THREE.Mesh(
    new THREE.TorusGeometry(radius, tube, 8, 24),
    vehicleMaterial(color),
  );
  part.position.set(x, y, z);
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
  vehicleBox(vehicleParts, 0.14, s * 0.19, 0.36, 0.39, 0.006, 0.18, 0x9bd5ed, 0.22);
  vehicleBox(vehicleParts, 0.43, s * 0.14, 0.17, 0.025, 0.08, 0.04, 0xffe6aa);
}
vehicleBox(vehicleParts, 0.35, 0, 0.36, 0.008, 0.35, 0.17, 0x9bd5ed, 0.22);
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
let steeringWheel = vehicleTorus(vehicleCabin, 0.19, 0.09, 0.32, 0.052, 0.008, 0x17232b);
steeringWheel.rotation.y = Math.PI / 2;
vehicleBox(vehicleCabin, 0.19, 0.09, 0.32, 0.018, 0.09, 0.009, 0x17232b);
let cargoCable = vehicleTorus(vehicleCargo, -0.28, 0.1, 0.23, 0.055, 0.02, 0x202f37);
cargoCable.rotation.x = Math.PI / 2;
let cargoBox = vehicleBox(vehicleCargo, -0.31, -0.1, 0.23, 0.1, 0.1, 0.1, 0x12a998);
let cargoSplitter = vehicleBox(vehicleCargo, -0.17, -0.08, 0.205, 0.1, 0.08, 0.055, 0xd5a04d);
function updateVehicle(fade) {
  vehicle.position.set(van.x, -van.y, 0);
  vehicle.rotation.z = -van.a;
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
    pivot.rotation.z = front ? -wheelTurn : 0;
    wheel.rotation.y = wheelSpin;
  }
  for (let { hinge, sign } of vehicleDoors)
    hinge.rotation.z = doorOpen ? -sign * Math.PI * 0.62 : 0;
  cargoCable.visible = g.stock.some((count) => count > 0);
  cargoBox.visible = g.boxes > 0;
  cargoSplitter.visible = g.split.some((count) => count > 0) || g.splitFBT.some((count) => count > 0);
}
