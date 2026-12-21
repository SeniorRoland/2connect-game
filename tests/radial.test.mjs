import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const R = await import("../src/radial.js");

const base = {
  ride: false,
  start: null,
  hand: "",
  carried: { cables: [2, 0, 1, 0], boxes: [1] },
  near: null,
};
const ids = (st) => R.radialItems({ ...base, ...st }).map((x) => x.id);

test("radiális cikkek: kábelek, doboz, kéz ürítése, helyzeti funkciók", () => {
  assert.deepEqual(ids({}), ["cable0", "cable2", "box"]);
  // kézben levő eszköznél „Kéz üres” is
  assert.deepEqual(ids({ hand: "Kábel 1×1" }), [
    "cable0",
    "cable2",
    "box",
    "empty",
  ]);
  // 0 darabos kábel és elfogyott doboz nem szerepel
  assert.deepEqual(ids({ carried: { cables: [0, 0, 0, 0], boxes: [0] } }), []);
  // pont közelében: kezelés; dobozos oszlopnál tálca és leszerelés; kábelnél törlés
  assert.deepEqual(ids({ near: { id: "O1", t: "O", box: true, cables: 2 } }), [
    "cable0",
    "cable2",
    "box",
    "inspect",
    "tray",
    "cut",
    "unbox",
  ]);
  // a háznál nincs tálca és leszerelés
  assert.deepEqual(ids({ near: { id: "H1", t: "H", box: true, cables: 1 } }), [
    "cable0",
    "cable2",
    "box",
    "inspect",
    "cut",
  ]);
  const cable = R.radialItems(base)[0];
  assert.equal(cable.action, "equip");
  assert.deepEqual(cable.args, ["cable", 0]);
  assert.match(cable.label, /1×1/);
});

test("radiális cikkek: autóban semmi, kábellehelyezés közben csak a megszakítás", () => {
  assert.deepEqual(ids({ ride: true, hand: "Doboz" }), []);
  assert.deepEqual(
    ids({ start: "O1", hand: "Kábel 1×1", near: { id: "O2", t: "O" } }),
    ["cancel"],
  );
});

test("szögből cikk: a 0. felül, óramutató szerint, holt zóna", () => {
  assert.equal(R.sectorAt(0, -100, 4), 0);
  assert.equal(R.sectorAt(100, 0, 4), 1);
  assert.equal(R.sectorAt(0, 100, 4), 2);
  assert.equal(R.sectorAt(-100, 0, 4), 3);
  assert.equal(R.sectorAt(5, 5, 4), -1);
  assert.equal(R.sectorAt(100, 0, 0), -1);
});

test("WASD léptetés körbe", () => {
  assert.equal(R.stepSel(3, "s", 4), 0);
  assert.equal(R.stepSel(3, "d", 4), 0);
  assert.equal(R.stepSel(0, "w", 4), 3);
  assert.equal(R.stepSel(0, "a", 4), 3);
  // kijelölés nélkül az első gomb az irányába eső cikket jelöli ki
  assert.equal(R.stepSel(-1, "w", 4), 0);
  assert.equal(R.stepSel(-1, "d", 4), 1);
  assert.equal(R.stepSel(-1, "s", 4), 2);
  assert.equal(R.stepSel(-1, "a", 4), 3);
  assert.equal(R.stepSel(-1, "s", 5), 3);
  assert.equal(R.stepSel(1, "x", 4), 1);
});

test("E rövid és hosszú nyomás", () => {
  assert.equal(R.HOLD_MS, 300);
  R.pressE(0);
  assert.equal(R.holdDue(200), false);
  assert.equal(R.releaseE(200), "short");
  R.pressE(1000);
  assert.equal(R.holdDue(1310), true);
  assert.equal(R.holdDue(1320), false, "csak egyszer jelez");
  assert.equal(R.releaseE(1400), "none");
  R.pressE(2000);
  R.cancelE();
  assert.equal(R.holdDue(2400), false);
  assert.equal(R.releaseE(2100), "none");
  // lenyomás nélküli felengedés
  assert.equal(R.releaseE(3000), "none");
});
