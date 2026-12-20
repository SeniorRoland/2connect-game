// A szerelőfurgon modellje: fehér, egyszintes tető, kék fényezés felirattal mindkét oldalon,
// tetőcsomagtartó létrával.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const THREE = await import("three");
const V = await import("../src/vehicle.js");

const box = (o) => new THREE.Box3().setFromObject(o);
V.vehicle.updateMatrixWorld(true);
const scale = V.vehicle.scale.x;

test("a fülke és a raktér teteje egy szintben van", () => {
  const tops = V.roofs.map((m) => box(m).max.z / scale);
  assert.equal(tops.length, 2);
  assert.ok(Math.abs(tops[0] - tops[1]) < 0.005, "tetők: " + tops);
});

test("a fényezés (kék ív, felirat) mindkét oldalon kifelé néz", () => {
  assert.equal(V.livery.length, 2);
  const sides = V.livery.map((m) => Math.sign(m.position.y)).sort();
  assert.deepEqual(sides, [-1, 1]);
  for (const m of V.livery) {
    assert.ok(Math.abs(m.position.y) > 0.205, "a karosszéria előtt");
    // a sík normálja kifelé mutat
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion);
    assert.ok(n.y * Math.sign(m.position.y) > 0.99);
  }
  // a régi türkiz csík nincs meg
  let teal = false;
  V.vehicleParts.traverse((o) => {
    if (o.material?.color?.getHex() == 0x08bda9) teal = true;
  });
  assert.equal(teal, false);
});

test("a tetőcsomagtartón létra fekszik", () => {
  const roofTop = Math.max(...V.roofs.map((m) => box(m).max.z));
  const rack = box(V.roofRack),
    ladder = box(V.ladder);
  assert.ok(rack.min.z >= roofTop - 1e-6, "a csomagtartó a tetőn");
  assert.ok(ladder.min.z >= rack.min.z, "a létra a csomagtartón");
  assert.ok(V.ladder.userData.rungs >= 6, "fokok: " + V.ladder.userData.rungs);
  // a létra a tető hosszának nagy részén végigér, de nem lóg túl a kocsin
  const body = box(V.vehicleParts);
  assert.ok(ladder.max.x - ladder.min.x > 0.55 * scale);
  assert.ok(ladder.min.x > body.min.x - 0.02 && ladder.max.x < body.max.x);
});

// A furgon oldalprofilja a fotó szerint (helyi koordinátákban, x előre, z fel): rövid, előre
// lejtő motorháztető, erősen döntött szélvédő, a tető a szélvédő tetejétől hátra egyenes.
const { WINDSHIELD } = V;
const glassX = (z) =>
  WINDSHIELD.base[0] +
  ((WINDSHIELD.top[0] - WINDSHIELD.base[0]) * (z - WINDSHIELD.base[1])) /
    (WINDSHIELD.top[1] - WINDSHIELD.base[1]);

test("a szélvédő erősen döntött, az alja a motorháztető végén", () => {
  const [bx, bz] = WINDSHIELD.base,
    [tx, tz] = WINDSHIELD.top,
    rake = Math.atan2(bx - tx, tz - bz);
  assert.ok(rake > 0.6 && rake < 1.05, "dőlés a függőlegestől: " + rake);
  assert.ok(bz < 0.33 && tz > 0.46, "alja és teteje");
  // a motorháztető előre lejt, az orr alacsonyabb a szélvédő aljánál
  assert.ok(V.HOOD.front[1] < V.HOOD.back[1] - 0.03);
  assert.ok(Math.abs(V.HOOD.back[0] - bx) < 0.01);
});

test("a szélvédő síkja elé fölül semmi nem lóg ki (nem dobozos a fülke)", () => {
  V.vehicle.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(V.vehicleParts.matrixWorld).invert(),
    skip = new Set([...V.livery]);
  for (const root of [V.vehicleParts, V.vehicleCabin])
    root.traverse((m) => {
      if (!m.isMesh || skip.has(m)) return;
      let up = m.parent;
      while (up && up !== root) {
        if (up === V.roofRack) return;
        up = up.parent;
      }
      if (V.mirrors.includes(m)) return;
      // a csúcspontok a kocsi helyi koordinátáiban
      const to = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld),
        pos = m.geometry.attributes.position,
        p = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(to);
        if (p.z > WINDSHIELD.base[1] + 0.005 && p.z < WINDSHIELD.top[1] - 0.001)
          assert.ok(
            p.x <= glassX(p.z) + 0.012,
            `kilóg: x ${p.x.toFixed(3)} > ${glassX(p.z).toFixed(3)} @ z ${p.z.toFixed(3)}`,
          );
      }
    });
});

test("a tetőcsomagtartó a tető méretéhez igazodik, a létra hosszabb lehet", () => {
  V.vehicle.updateMatrixWorld(true);
  const roof = new THREE.Box3();
  for (const m of V.roofs) roof.union(box(m));
  const rails = new THREE.Box3();
  V.roofRack.traverse((m) => {
    if (m.isMesh && !V.ladder.children.includes(m)) rails.union(box(m));
  });
  assert.ok(
    rails.min.x >= roof.min.x - 1e-6 && rails.max.x <= roof.max.x + 1e-6,
    `csomagtartó ${rails.min.x.toFixed(3)}…${rails.max.x.toFixed(3)} a tetőn ${roof.min.x.toFixed(3)}…${roof.max.x.toFixed(3)}`,
  );
  assert.ok(
    rails.min.y >= roof.min.y - 1e-6 && rails.max.y <= roof.max.y + 1e-6,
  );
  assert.ok(
    rails.max.x - rails.min.x > 0.85 * (roof.max.x - roof.min.x),
    "kitölti a tetőt",
  );
  const lad = box(V.ladder);
  assert.ok(
    lad.max.x - lad.min.x > rails.max.x - rails.min.x,
    "a létra hosszabb",
  );
});

test("a szélvédő melletti elemek nem esnek egy síkba az oldalfallal (nem villódznak)", () => {
  // a karosszéria oldalfala y = ±0,19…0,20; a szélvédő, a motorháztető, a tető és az orr nem
  // nyúlhat bele (a felső lapjuk az oldalfal szélével egy síkban villódzna)
  for (const m of [V.windshield, V.hood, ...V.roofs, ...V.noseParts])
    assert.ok(
      (m.scale.y * m.geometry.parameters.depth) / 2 <= 0.19 + 1e-9,
      "szélesség",
    );
  // az A-oszlop a szélvédő síkja fölött, az oldalfal síkjain kívül
  for (const p of V.aPillars) {
    const half = p.geometry.parameters.depth / 2;
    assert.ok(Math.abs(Math.abs(p.position.y) + half - 0.2) > 0.0005);
    assert.ok(Math.abs(Math.abs(p.position.y) - half - 0.19) > 0.0005);
    assert.ok(
      Math.abs(Math.abs(p.position.y) - half) > 0.18,
      "nem fedi a szélvédőt",
    );
    assert.ok(p.userData.lift >= 0.0015, "a szélvédő fölött");
  }
});
