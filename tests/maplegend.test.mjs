// Térkép (M): jelmagyarázat a jobb felső sarokban, az alsó sávon csak a
// használható funkciók ikonos gombként.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const M = await import("../src/map.js");

test("térkép alsó sáv: P és M, győzelem után R is", () => {
  assert.deepEqual(M.mapFoot(false), [
    ["P", "Tervezés"],
    ["M", "Vissza"],
  ]);
  assert.deepEqual(M.mapFoot(true), [
    ["P", "Tervezés"],
    ["R", "Referenciaterv"],
    ["M", "Vissza"],
  ]);
  assert.deepEqual(M.mapFoot(true, true), [
    ["P", "Tervezés vége"],
    ["M", "Vissza"],
  ]);
});

test("jelmagyarázat: pontok, a rajz színei, szerelő", () => {
  const L = M.mapLegend(false),
    texts = L.map((e) => (e.mark ? e.mark + " " : "") + e.text).join("|"),
    colors = (sw) => L.filter((e) => e.swatch == sw).map((e) => e.color);
  for (const t of [
    "KP központ",
    "O oszlop",
    "A akna",
    "H ház",
    "szerelő",
    "szerelőautó",
  ])
    assert.ok(texts.includes(t), t);
  assert.deepEqual(colors("line").sort(), ["#00a46e", "#d69a16", "#f12035"]);
  for (const c of ["#04785d", "#344960", "#c73541"])
    assert.ok(colors("label").includes(c), c);
  assert.deepEqual(colors("line"), [M.CABLE.live, M.CABLE.dark, M.CABLE.bad]);
  assert.ok(!L.some((e) => e.swatch == "dash" || e.swatch == "box"));
});

test("jelmagyarázat győzelem után: referenciaterv kábeltípusai és doboz", () => {
  const L = M.mapLegend(true);
  assert.deepEqual(
    L.filter((e) => e.swatch == "dash").map((e) => e.color),
    M.PLAN_COLORS,
  );
  assert.ok(L.some((e) => e.swatch == "box"));
});
