import test from "node:test";
import assert from "node:assert/strict";
import { trayLayout } from "../src/tray3dlayout.js";
import { fiberColor } from "../src/traydraw.js";
import * as THREE from "three";
import {
  buildTrayScene,
  hitAction,
  disposeScene,
  pickTarget,
  canvasSize,
  dragAction,
  dblAction,
  linkCurve,
} from "../src/tray3d.js";

const fibers = (c, ps, per) => {
  const a = [];
  for (let p = 1; p <= ps; p++)
    for (let s = 1; s <= per; s++) a.push(`K${c}·P${p}·Sz${s}`);
  return a;
};
// 2 pászma × 12 bal, 12 jobb, egy S1 1:4, 2 kötés
const sample = {
  left: { id: "1", fibers: fibers("1", 2, 12) },
  right: { id: "2", fibers: fibers("2", 1, 12) },
  splitters: [{ id: "S1", size: 4, tech: "PLC", level: 1 }],
  links: [
    ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
    ["K1·P1·Sz2", "S1", "Csatlakozó"],
  ],
  collapsed: [],
  chosen: "",
};

test("jelenet: szálvégenként és portonként egy kattintható elem, kötésenként egy", () => {
  const layout = trayLayout(sample);
  const scene = buildTrayScene(layout),
    tags = [];
  scene.traverse((o) => o.userData.kind && tags.push(o.userData));
  assert.equal(
    tags.filter((t) => t.kind == "fiber").length,
    layout.ends.length,
  );
  assert.equal(
    tags.filter((t) => t.kind == "port").length,
    layout.ports.length,
  );
  assert.equal(
    tags.filter((t) => t.kind == "link").length,
    layout.links.length,
  );
  assert.equal(layout.links.length, 2);
});
test("találat → a meglévő tálcaművelet", () => {
  assert.deepEqual(hitAction({ kind: "fiber", id: "K1·P1·Sz1", side: 0 }), [
    "trayPort",
    "K1·P1·Sz1",
    0,
  ]);
  assert.deepEqual(hitAction({ kind: "port", id: "S1·2" }), [
    "trayPort",
    "S1·2",
    2,
  ]);
  assert.deepEqual(hitAction({ kind: "link", index: 3 }), [
    "trayRemoveLink",
    3,
  ]);
  assert.equal(hitAction({}), null);
  assert.equal(hitAction(null), null);
});
test("kijelölt szálvég kiemelt", () => {
  const scene = buildTrayScene(trayLayout({ ...sample, chosen: "K1·P1·Sz3" })),
    ends = [];
  scene.traverse((o) => o.userData.kind == "fiber" && o.isMesh && ends.push(o));
  const chosen = ends.filter((o) => o.userData.chosen);
  assert.equal(chosen.length, 1);
  assert.equal(chosen[0].userData.id, "K1·P1·Sz3");
});
test("összecsukott pászma: nincs szálvég, a kötés megmarad kattinthatónak", () => {
  const layout = trayLayout({ ...sample, collapsed: ["0-P1"] });
  const scene = buildTrayScene(layout),
    tags = [];
  scene.traverse((o) => o.userData.kind && tags.push(o.userData));
  assert.equal(tags.filter((t) => t.kind == "fiber").length, 12 + 12);
  assert.deepEqual(
    tags.filter((t) => t.kind == "link").map((t) => t.index),
    [0, 1],
  );
});
test("felszabadítás: minden geometria és anyag dispose-t kap, egyszer", () => {
  const scene = buildTrayScene(trayLayout(sample));
  const seen = new Set();
  let count = 0;
  scene.traverse((o) => {
    for (const r of [o.geometry, o.material])
      if (r && !seen.has(r)) {
        seen.add(r);
        r.addEventListener("dispose", () => count++);
      }
  });
  assert.ok(seen.size > 0);
  disposeScene(scene);
  assert.equal(count, seen.size);
});
test("találat: a szálvég és a port megelőzi az előtte húzódó kötést", () => {
  const obj = (userData, parent = null) => ({ userData, parent });
  const link = obj({ kind: "link", index: 1 }),
    fiber = obj({ kind: "fiber", id: "K1·P1·Sz3", side: 0 }),
    inner = obj({}, fiber), // a látható gömb a cél gyermeke
    jacket = obj({});
  const hits = (...os) => os.map((object, i) => ({ object, distance: i }));
  assert.equal(pickTarget(hits(link, jacket, inner)), fiber);
  assert.equal(pickTarget(hits(jacket, link)), link);
  assert.equal(pickTarget(hits(jacket)), null);
  assert.equal(pickTarget([]), null);
});
test("vászonméret: a magasság a szélességből jön, korlátok között; kért magasság elsőbb", () => {
  assert.deepEqual(canvasSize(600), { w: 600, h: 360 });
  assert.deepEqual(canvasSize(1000), canvasSize(1000)); // determinisztikus
  assert.equal(canvasSize(2000).h, 560, "felső korlát");
  assert.equal(canvasSize(100).h, 200, "alsó korlát");
  assert.deepEqual(canvasSize(500, 420), { w: 500, h: 420 });
  assert.deepEqual(
    canvasSize(0),
    { w: 600, h: 360 },
    "0 szélesség → alapérték",
  );
  // szűkítéskor a magasság is csökken (nincs beragadó régi magasság)
  assert.ok(canvasSize(400).h < canvasSize(800).h);
});

test("pászmacső: kattintható cél, egy kattintásra nincs művelet, duplára nyit/csuk", () => {
  const scene = buildTrayScene(trayLayout(sample)),
    tubes = [];
  scene.traverse((o) => o.userData.kind == "tube" && tubes.push(o.userData));
  assert.deepEqual(tubes.map((t) => t.key).sort(), ["0-P1", "0-P2", "1-P1"]);
  const t = tubes.find((x) => x.key == "0-P2");
  assert.equal(hitAction(t), null);
  assert.deepEqual(dblAction(t), ["trayPaszma", "0-P2"]);
  assert.equal(dblAction({ kind: "fiber", id: "K1·P1·Sz1", side: 0 }), null);
  assert.equal(dblAction(null), null);
});
test("húzás: szál–szál és szál–port kötés, pászma–pászma 1:1, azonos oldal nem", () => {
  const f = (id, side) => ({ kind: "fiber", id, side });
  const tube = (side, p) => ({ kind: "tube", key: side + "-P" + p, side, p });
  assert.deepEqual(dragAction(f("K1·P1·Sz3", 0), f("K2·P1·Sz4", 1)), [
    "trayLink",
    "K1·P1·Sz3",
    0,
    "K2·P1·Sz4",
    1,
  ]);
  assert.deepEqual(
    dragAction({ kind: "port", id: "S1·2" }, f("K2·P1·Sz1", 1)),
    ["trayLink", "S1·2", 2, "K2·P1·Sz1", 1],
  );
  assert.deepEqual(dragAction(tube(1, 2), tube(0, 1)), [
    "trayPaszmaPair",
    1,
    2,
    0,
    1,
  ]);
  assert.equal(dragAction(tube(0, 1), tube(0, 2)), null);
  assert.equal(dragAction(f("K1·P1·Sz3", 0), f("K1·P1·Sz3", 0)), null);
  assert.equal(dragAction(f("K1·P1·Sz3", 0), null), null);
  assert.equal(dragAction(f("K1·P1·Sz3", 0), tube(1, 1)), null);
  assert.equal(dragAction(f("K1·P1·Sz3", 0), { kind: "link", index: 0 }), null);
});

test("vágott szálvég: fektetett T lezáró (függőleges lap a szál végén), nem gömb", () => {
  const scene = buildTrayScene(
    trayLayout({ ...sample, links: [["K1·P1·Sz4", "CUT", "Vágott"]] }),
  );
  let cut = null,
    free = null;
  scene.traverse((o) => {
    if (o.userData.kind != "fiber") return;
    if (o.userData.id == "K1·P1·Sz4") cut = o.children[0];
    if (o.userData.id == "K1·P1·Sz5") free = o.children[0];
  });
  assert.equal(cut.userData.terminator, true);
  assert.equal(cut.geometry.type, "BoxGeometry");
  const p = cut.geometry.parameters;
  assert.ok(p.height > p.width * 2, "függőleges keresztléc");
  assert.equal(free.geometry.type, "SphereGeometry");
});

test("a kerülő kötés megrajzolt görbéje sem metszi az osztót", () => {
  const l = trayLayout({
    ...sample,
    splitters: [{ id: "S1", size: 8, tech: "PLC", level: 1 }],
    links: [
      ["K1·P1·Sz6", "S1", "Csatlakozó"],
      ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
    ],
  });
  const k = l.links.find((x) => x.index == 1),
    s = l.splitters[0];
  assert.ok(k.via.length >= 2, "van kerülés");
  const curve = linkCurve(k);
  for (let i = 0; i <= 200; i++) {
    const p = curve.getPoint(i / 200);
    if (p.x >= s.x0 && p.x <= s.x1)
      assert.ok(p.y > s.top || p.y < s.bottom, "a görbe az osztón kívül");
  }
});

test("3D kötés: a két végpont színe közti átmenet, mint 2D-ben", () => {
  const scene = buildTrayScene(
    trayLayout({ ...sample, links: [["K1·P1·Sz2", "K2·P1·Sz5", "Átmenő"]] }),
  );
  let look = null;
  scene.traverse((o) => {
    if (o.userData.kind == "link" && o.userData.index == 0)
      look = o.children[0];
  });
  assert.ok(look.material.vertexColors, "csúcsszínek");
  const c = look.geometry.attributes.color,
    at = (i) => new THREE.Color(c.getX(i), c.getY(i), c.getZ(i)),
    near = (a, b) =>
      Math.abs(a.r - b.r) + Math.abs(a.g - b.g) + Math.abs(a.b - b.b) < 0.02;
  assert.ok(near(at(0), new THREE.Color(fiberColor("K1·P1·Sz2"))), "eleje");
  assert.ok(
    near(at(c.count - 1), new THREE.Color(fiberColor("K2·P1·Sz5"))),
    "vége",
  );
});
