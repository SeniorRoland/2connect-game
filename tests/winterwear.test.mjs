// Téli ruha a járókelőkön: kabát, sál, sapka a csontvázhoz kötve; a test
// sehol nem lóg ki belőle, nyáron a figurák változatlanok.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";
installDom();
globalThis.self ??= globalThis;
const THREE = await import("three");
const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
const { G } = await import("../src/state.js");
const { rigFromSkinned, resetPose, animWalk } = await import("../src/rig.js");
const W = await import("../src/winterwear.js");
const C = await import("../src/characters.js");
const town = await import("../src/town.js");
const { testHooks } = await import("../src/renderer.js");
const { life } = await import("../src/population.js");

const load = async (n) => {
  const b = readFileSync(`public/models/jarokelo${n}.glb`),
    gltf = await new GLTFLoader().parseAsync(
      b.buffer.slice(b.byteOffset, b.byteOffset + b.length),
      "",
    );
  return rigFromSkinned(gltf);
};
const bodyOf = (rig) => {
  let body = null;
  rig.root.traverse((o) => o.isSkinnedMesh && (body ??= o));
  return body;
};
const name = (b) => b.name.replace(/^mixamorig:?/, "");

test("a ruha mindegyik figurán kívül marad a testen, a szemet szabadon hagyja", async () => {
  for (const n of [1, 2, 3, 4]) {
    const body = bodyOf(await load(n)),
      parts = W.winterParts(body, n),
      { position: P, skinIndex: S, color: K } = body.geometry.attributes,
      // csontonként ugyanahhoz a merev testrészhez tartozó ruhadarabok: a
      // gerinccsontok a járásban nem fordulnak el egymáshoz képest
      rigid = (b) => (/^(Hips|Spine)/.test(b) ? "Spine1" : b),
      p = new THREE.Vector3();
    let covered = 0;
    for (let i = 0; i < P.count; i++) {
      const bone = rigid(name(body.skeleton.bones[S.getX(i)]));
      if (!/^(Spine1|(Left|Right)(Arm|ForeArm))$/.test(bone)) continue;
      p.fromBufferAttribute(P, i);
      covered++;
      assert.ok(
        parts.some(
          (q) =>
            q.bone == bone &&
            p
              .toArray()
              .every((v, k) => v >= q.min[k] - 1e-6 && v <= q.max[k] + 1e-6),
        ),
        `${n}. figura: ${bone} kilóg: ${p.toArray()}`,
      );
    }
    assert.ok(covered > 100);
    // sapka: a fejtető fölött, a szem (sötét kockák elöl) alatta marad
    const hat = parts.filter((q) => q.bone == "Head"),
      box = W.boneBoxes(body).Head;
    assert.ok(Math.max(...hat.map((q) => q.max[1])) > box.max.y + 0.05);
    const eyes = [];
    for (let i = 0; i < P.count; i++)
      if (K.getX(i) < 0.02 && P.getZ(i) > 0.09 && P.getY(i) > box.min.y)
        eyes.push(P.getY(i));
    assert.ok(eyes.length, "van szem");
    assert.ok(
      Math.min(...hat.map((q) => q.min[1])) > Math.max(...eyes),
      n + ". figura: a sapka a szemre csúszik",
    );
    // sál: a nyaknál, a szem alatt
    const scarf = parts.find((q) => q.bone == "Neck");
    assert.ok(scarf.max[1] < Math.min(...eyes));
  }
});

test("a ruha a csontokkal mozog járás közben", async () => {
  const rig = await load(2),
    mesh = W.dressWinter(rig.root, 2),
    body = bodyOf(rig),
    box = (m, bone) => {
      rig.root.updateMatrixWorld(true);
      const b = new THREE.Box3(),
        p = new THREE.Vector3(),
        S = m.geometry.attributes.skinIndex;
      for (let i = 0; i < S.count; i++)
        if (name(m.skeleton.bones[S.getX(i)]) == bone)
          b.expandByPoint(
            m.getVertexPosition(i, p).applyMatrix4(m.matrixWorld),
          );
      return b;
    };
  assert.equal(mesh.skeleton, body.skeleton);
  const seen = [];
  for (const phase of [0, 1, 2.5, 4.7]) {
    resetPose(rig);
    animWalk(rig, phase, 1);
    rig.apply();
    const sleeve = box(mesh, "LeftForeArm"),
      arm = box(body, "LeftForeArm");
    assert.ok(sleeve.containsBox(arm), "az alkar kilóg, fázis: " + phase);
    seen.push(sleeve.getCenter(new THREE.Vector3()).z);
    // a kabát alja a combbal lendül, de a földig nem ér
    assert.ok(box(mesh, "LeftUpLeg").min.y > 0.3);
  }
  assert.ok(Math.max(...seen) - Math.min(...seen) > 0.1, "a kar nem lendül");
});

test("változatos színek: a szomszédos figurák öltözete eltér", () => {
  const looks = Array.from({ length: 35 }, (_, i) =>
    JSON.stringify(W.winterColors(i)),
  );
  assert.equal(new Set(looks).size, 35);
});

test("csak télen látszik; nyáron a figura a régi", async () => {
  town.fresh(8);
  const rig = await load(1),
    worker = await load(3),
    before = bodyOf(rig).geometry.attributes.position.array.slice();
  for (const r of [rig, worker]) new THREE.Group().add(r.root);
  rig.winter = W.dressWinter(rig.root, 0);
  assert.deepEqual(bodyOf(rig).geometry.attributes.position.array, before);
  const saved = {
    figures: G.figures,
    people: G.people,
    theme: G.theme,
    me: G.me,
  };
  try {
    G.me = { x: 0.5, y: 0 }; // a kamerától távoli figura nem rajzolódik
    G.figures = { worker, people: [rig], amt: 0, phase: 0, crouch: 0 };
    G.people = [{ x: 0, y: 0, fig: 0, heading: 0, dir: 1, speed: 0.2 }];
    for (const [theme, on] of [
      ["off", false],
      ["on", true],
      ["off", false],
    ]) {
      G.theme = theme;
      C.updateCharacters(1 / 60);
      assert.equal(rig.winter.visible, on, theme);
    }
  } finally {
    Object.assign(G, saved);
  }
});

test("kockás tartalék figurák: télen kabát, sál, sapka; nyáron a régi kép", () => {
  town.fresh(8);
  const saved = { people: G.people, theme: G.theme, failed: G.figuresFailed },
    draw = (theme, extra) => {
      const cubes = [];
      G.theme = theme;
      G.people = [{ x: 0, y: 0, heading: 0, dir: 1, ...extra }];
      testHooks.cube = (...a) => cubes.push(a);
      life(1);
      delete testHooks.cube;
      return cubes;
    };
  try {
    G.figuresFailed = true;
    const { coat, scarf, hat } = W.winterColors(0);
    for (const extra of [{}, { sit: true }, { child: true }]) {
      const summer = draw("off", extra).map((c) => c[6]),
        winter = draw("on", extra).map((c) => c[6]);
      for (const c of [coat, scarf, hat]) {
        assert.ok(winter.includes(c), JSON.stringify(extra));
        assert.ok(!summer.includes(c), JSON.stringify(extra));
      }
      assert.ok(summer.includes(0xd84350), "nyári ing");
    }
  } finally {
    delete testHooks.cube;
    G.people = saved.people;
    G.theme = saved.theme;
    G.figuresFailed = saved.failed;
  }
});
