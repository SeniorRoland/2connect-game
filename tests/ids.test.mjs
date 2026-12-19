// 7b: új azonosítók (kábel K, osztó S, passzív berendezés P, központ KP) és a
// régi field3 mentés visszafelé kompatibilis átalakítása.
import test from "node:test";
import assert from "node:assert/strict";
import {
  HUB,
  cableName,
  fiberCable,
  isFiber,
  isSplitter,
  isSplitterInput,
  splitterId,
  splitterIndex,
  migrateIds,
} from "../src/ids.js";

test("azonosító-segédek: K kábel, S osztó, KP központ", () => {
  assert.equal(HUB, "KP");
  assert.equal(cableName(7), "K7");
  assert.equal(fiberCable("K12·P2·Sz3"), "12");
  assert.equal(fiberCable("KP"), null);
  assert.ok(isFiber("K1·P1·Sz1"));
  assert.ok(!isFiber("KP") && !isFiber("CUT") && !isFiber("S1·2"));
  assert.ok(isSplitter("S2") && isSplitter("S2·3") && !isSplitter("Sz1"));
  assert.ok(isSplitterInput("S2") && !isSplitterInput("S2·3"));
  assert.equal(splitterId(0), "S1");
  assert.equal(splitterIndex("S3"), 2);
  assert.equal(splitterIndex("S3·1"), 2);
});

// Régi minta (a 7b előtti field3 szerkezet): K központ, C kábelek, D osztók.
const oldSave = () => ({
  g: {
    serial: 3,
    nodes: [
      { id: "K", t: "K", x: -5, y: 0, links: [], sp: [] },
      {
        id: "O2",
        t: "O",
        x: 0,
        y: 0,
        box: true,
        boxType: "Kötődoboz",
        sp: [4],
        splitters: [{ id: "D1", tech: "PLC", size: 4 }],
        links: [
          ["C1·P1·Sz1", "C2·P1·Sz1", "Átmenő"],
          ["C1·P1·Sz2", "D1", "Csatlakozó"],
          ["D1·1", "C3·P1·Sz1", "Csatlakozó"],
          ["C1·P1·Sz3", "CUT", "Vágott"],
        ],
        history: [
          { links: [["C1·P1·Sz1", "C2·P1·Sz1"]], sp: [], splitters: [] },
        ],
        tray: { left: 1, right: 2, filter: "all", collapsed: ["0-P1"] },
      },
      { id: "A1", t: "A", x: 1, y: 0, box: true, links: [], sp: [] },
      { id: "H1", t: "H", x: 2, y: 0, links: [], sp: [] },
    ],
    edges: [
      { id: 1, a: "K", b: "O2", k: 2 },
      { id: 2, a: "O2", b: "H1", k: 0 },
      { id: 3, a: "O2", b: "A1", k: 0 },
    ],
  },
  start: "K",
  hand: "Kábel 2×6",
});

test("régi mentés: a központ KP, a végpontok és a félkész kábel is", () => {
  const data = migrateIds(oldSave());
  assert.equal(data.g.nodes[0].id, "KP");
  assert.equal(data.g.edges[0].a, "KP");
  assert.equal(data.start, "KP");
  assert.equal(data.g.edges[1].a, "O2");
});
test("régi mentés: a kötések C→K és D→S, a vágott jelölés marad", () => {
  const n = migrateIds(oldSave()).g.nodes[1];
  assert.deepEqual(n.links, [
    ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
    ["K1·P1·Sz2", "S1", "Csatlakozó"],
    ["S1·1", "K3·P1·Sz1", "Csatlakozó"],
    ["K1·P1·Sz3", "CUT", "Vágott"],
  ]);
  assert.deepEqual(n.history[0].links, [["K1·P1·Sz1", "K2·P1·Sz1"]]);
  assert.equal(n.splitters[0].id, "S1");
  assert.deepEqual(n.tray.collapsed, ["0-P1"]);
});
test("régi mentés: a felszerelt kötődobozok P azonosítót kapnak", () => {
  const data = migrateIds(oldSave());
  assert.deepEqual(
    data.g.nodes.filter((n) => n.box).map((n) => n.boxId),
    ["P1", "P2"],
  );
  assert.equal(data.g.boxSerial, 2);
});
test("az új mentés változatlan marad (ismételt betöltés)", () => {
  const once = migrateIds(oldSave()),
    twice = migrateIds(structuredClone(once));
  assert.deepEqual(twice, once);
});
