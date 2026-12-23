import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";

const NAMES = [
  "szerelo",
  "jarokelo1",
  "jarokelo2",
  "jarokelo3",
  "jarokelo4",
  "glincs",
  "rendor",
];
function readGlb(path) {
  const b = readFileSync(path);
  assert.equal(b.toString("latin1", 0, 4), "glTF");
  assert.equal(b.readUInt32LE(4), 2);
  const len = b.readUInt32LE(12);
  assert.equal(b.readUInt32LE(16), 0x4e4f534a);
  return { json: JSON.parse(b.toString("utf8", 20, 20 + len)) };
}

test("a figurák GLB-i 27 csontos, színezett, skinnelt modellek", () => {
  for (const name of NAMES) {
    const { json } = readGlb(`public/models/${name}.glb`);
    assert.equal(json.skins.length, 1);
    assert.equal(json.skins[0].joints.length, 27);
    const names = json.skins[0].joints.map((i) => json.nodes[i].name);
    for (const b of [
      "Hips",
      "Head",
      "LeftUpLeg",
      "RightLeg",
      "LeftArm",
      "RightForeArm",
      "LeftFoot",
    ])
      assert.ok(names.includes("mixamorig:" + b), name + ": " + b);
    const attrs = json.meshes[0].primitives[0].attributes;
    for (const a of ["POSITION", "NORMAL", "COLOR_0", "JOINTS_0", "WEIGHTS_0"])
      assert.ok(a in attrs, name + ": " + a);
    const pos = json.accessors[attrs.POSITION];
    assert.ok(Math.abs(pos.min[1]) < 0.001, name + " talpa y=0: " + pos.min[1]);
  }
});

test("a figurák magassága eltér, a szerelő 1,80 m", () => {
  const h = NAMES.map((n) => {
    const { json } = readGlb(`public/models/${n}.glb`);
    return json.accessors[json.meshes[0].primitives[0].attributes.POSITION]
      .max[1];
  });
  assert.ok(Math.abs(h[0] - 1.8) < 0.05, "szerelő: " + h[0]);
  assert.equal(new Set(h.slice(1, 5).map((v) => v.toFixed(2))).size, 4);
  for (const v of h.slice(1, 5)) assert.ok(v > 1.55 && v < 1.95, String(v));
  // Glincs Titkos Akciója: a Glincs és a rendőr sapkával együtt
  for (const v of h.slice(5)) assert.ok(v > 1.75 && v < 2, String(v));
});

test("a GLB-k együtt 1 MB alatt maradnak", () => {
  const total = NAMES.reduce(
    (s, n) => s + statSync(`public/models/${n}.glb`).size,
    0,
  );
  assert.ok(total < 1_000_000, total + " bájt");
});

// A csúcsok helyzete (POSITION) a GLB bináris részéből.
function positions(name) {
  const b = readFileSync(`public/models/${name}.glb`);
  const len = b.readUInt32LE(12),
    json = JSON.parse(b.toString("utf8", 20, 20 + len)),
    bin = 20 + len + 8,
    acc = json.accessors[json.meshes[0].primitives[0].attributes.POSITION],
    view = json.bufferViews[acc.bufferView],
    start = bin + (view.byteOffset || 0) + (acc.byteOffset || 0),
    stride = view.byteStride || 12,
    out = [];
  for (let i = 0; i < acc.count; i++)
    out.push([0, 4, 8].map((o) => b.readFloatLE(start + i * stride + o)));
  return out;
}

test("a szerelő törzse nem vékony: legalább 0,34 m széles, 0,26 m mély", () => {
  // derékmagasság (1,00–1,25 m): itt csak a törzs van, a kar T-pózban fent.
  const torso = positions("szerelo").filter(([, y]) => y > 1.0 && y < 1.25),
    span = (i) =>
      Math.max(...torso.map((p) => p[i])) - Math.min(...torso.map((p) => p[i]));
  assert.ok(span(0) >= 0.34, "szélesség " + span(0).toFixed(3));
  assert.ok(span(2) >= 0.26, "mélység " + span(2).toFixed(3));
});
