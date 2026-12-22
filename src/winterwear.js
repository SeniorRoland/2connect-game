// Téli ruha a járókelőkön (GLB-figurák): kabát, sál és bojtos sapka. A darabok
// a betöltött modell csontonkénti befoglaló dobozaiból készülnek, és ugyanahhoz
// a csontvázhoz kötött, egyetlen hálóba kerülnek, így járás, ülés és guggolás
// közben is együtt mozognak a testtel, és minden irányban kívül maradnak rajta.
// A GLB-k nem változnak; nyáron a háló rejtve van. Mellékhatás nélküli.
import * as THREE from "three";

// Visszafogott kabátszínek, élénkebb sálak és sapkák; a hosszuk relatív prím,
// így a figurák öltözete ritkán ismétlődik.
const COATS = [
    0x2f4a6d, 0x7a3b3b, 0x3f5d4a, 0x8a6a45, 0x4b4458, 0x59626b, 0x9a5a2e,
  ],
  SCARVES = [0xd8433f, 0xf2c14e, 0x3fa7a0, 0xe9e3d5, 0x7d5ba6],
  HATS = [0xb8323a, 0x2f6f8f, 0xe0a030, 0x4f7f55, 0xe6e1d8, 0x5a4a78];
export const winterColors = (i) => ({
  coat: COATS[i % COATS.length],
  scarf: SCARVES[i % SCARVES.length],
  hat: HATS[i % HATS.length],
});
export const COAT = 0.024; // a kabát ráhagyása a testen (méter)

const boneName = (b) => b.name.replace(/^mixamorig:?/, "");
// Csontonként a hozzá tartozó csúcsok doboza a modell kötött pózában.
export function boneBoxes(body) {
  const { position, skinIndex } = body.geometry.attributes,
    names = body.skeleton.bones.map(boneName),
    boxes = {},
    p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++)
    (boxes[names[skinIndex.getX(i)]] ??= new THREE.Box3()).expandByPoint(
      p.fromBufferAttribute(position, i),
    );
  return boxes;
}
// A ruha dobozai: { bone, min: [x, y, z], max: [x, y, z], color }.
export function winterParts(body, i) {
  const { coat, scarf, hat } = winterColors(i),
    boxes = boneBoxes(body),
    parts = [],
    add = (bone, x0, x1, y0, y1, z0, z1, color) =>
      parts.push({ bone, min: [x0, y0, z0], max: [x1, y1, z1], color }),
    shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex(),
    torso = new THREE.Box3();
  for (const n of ["Hips", "Spine", "Spine1", "Spine2"])
    if (boxes[n]) torso.union(boxes[n]);
  const w = torso.max.x + COAT,
    d = torso.max.z + COAT,
    hip = torso.min.y,
    top = torso.max.y,
    front = d + 0.006;
  // kabát: törzs, elöl sötétebb gombolás, gombok
  add("Spine1", -w, w, hip, top + 0.008, -d, d, coat);
  add("Spine1", -0.012, 0.012, hip, top - 0.02, d, front, shade(coat, 0.6));
  for (let k = 0; k < 3; k++) {
    const y = hip + 0.07 + k * 0.11;
    add("Spine1", 0.022, 0.042, y, y + 0.02, d, front + 0.004, 0xe8dcc0);
  }
  for (const [side, s] of [
    ["Left", 1],
    ["Right", -1],
  ]) {
    // a kabát alja a combokkal együtt lendül
    const leg = boxes[side + "UpLeg"],
      x = [0, s * (w - 0.004)].sort((a, b) => a - b);
    if (leg)
      add(
        side + "UpLeg",
        ...x,
        hip - 0.15,
        hip + 0.02,
        0.006 - d,
        d - 0.006,
        coat,
      );
    // ujjak a csuklóig, sötétebb mandzsettával
    for (const n of [side + "Arm", side + "ForeArm"]) {
      const b = boxes[n];
      if (!b) continue;
      const g = COAT - 0.004;
      add(
        n,
        b.min.x - 0.004,
        b.max.x + 0.004,
        b.min.y - g,
        b.max.y + g,
        b.min.z - g,
        b.max.z + g,
        coat,
      );
      if (n.endsWith("ForeArm")) {
        const wrist = s > 0 ? b.max.x : b.min.x,
          cuff = [wrist - s * 0.03, wrist + s * 0.008].sort((a, c) => a - c);
        add(
          n,
          ...cuff,
          b.min.y - g - 0.006,
          b.max.y + g + 0.006,
          b.min.z - g - 0.006,
          b.max.z + g + 0.006,
          shade(coat, 0.7),
        );
      }
    }
  }
  // sál a nyak körül (a hosszú hajat is átfogja), elöl lelógó, csíkos véggel
  const head = boxes.Head,
    chin = head.min.y;
  add("Neck", -0.135, 0.135, top - 0.012, chin + 0.045, -0.155, 0.135, scarf);
  const end = top - 0.24;
  add("Spine2", 0.05, 0.115, end, top, d, d + 0.022, scarf);
  for (const y of [end + 0.02, end + 0.055])
    add("Spine2", 0.05, 0.115, y, y + 0.016, d, d + 0.025, shade(scarf, 0.55));
  // sapka: a szem fölött felhajtott perem, kötött fejrész, bojt
  const r = head.max.x + 0.022,
    crown = head.max.y + 0.04,
    brim = Math.max(chin + 0.172, head.max.y - 0.13);
  add("Head", -r, r, brim + 0.02, crown, -r, r, hat);
  add("Head", 0.03 - r, r - 0.03, crown, crown + 0.03, 0.03 - r, r - 0.03, hat);
  const e = r + 0.012;
  add("Head", -e, e, brim, brim + 0.055, -e, e, shade(hat, 0.65));
  const b = 0.035;
  add("Head", -b, b, crown + 0.03, crown + 0.095, -b, b, 0xf6f3ee);
  return parts;
}
// A ruha hálója a figura testéhez kötve (egy rajzolási hívás figuránként).
export function dressWinter(root, i) {
  let body = null;
  root.traverse((o) => {
    if (o.isSkinnedMesh) body ??= o;
  });
  const names = body.skeleton.bones.map(boneName),
    position = [],
    normal = [],
    color = [],
    skinIndex = [],
    skinWeight = [],
    c = new THREE.Color();
  for (const { bone, min, max, color: hex } of winterParts(body, i)) {
    const box = new THREE.BoxGeometry(
        max[0] - min[0],
        max[1] - min[1],
        max[2] - min[2],
      )
        .translate(...min.map((v, k) => (v + max[k]) / 2))
        .toNonIndexed(),
      count = box.attributes.position.count,
      at = names.indexOf(bone);
    position.push(...box.attributes.position.array);
    normal.push(...box.attributes.normal.array);
    c.setHex(hex);
    for (let k = 0; k < count; k++) {
      color.push(c.r, c.g, c.b);
      skinIndex.push(at, 0, 0, 0);
      skinWeight.push(1, 0, 0, 0);
    }
    box.dispose();
  }
  const g = new THREE.BufferGeometry(),
    set = (name, list, size) =>
      g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  set("position", position, 3);
  set("normal", normal, 3);
  set("color", color, 3);
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(skinIndex, 4));
  set("skinWeight", skinWeight, 4);
  const mesh = new THREE.SkinnedMesh(g, body.material);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.layers.mask = body.layers.mask;
  mesh.frustumCulled = false;
  mesh.position.copy(body.position);
  mesh.quaternion.copy(body.quaternion);
  mesh.scale.copy(body.scale);
  mesh.visible = false;
  body.parent.add(mesh);
  mesh.bind(body.skeleton, body.bindMatrix);
  return mesh;
}
