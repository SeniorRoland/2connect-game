// Karácsonyi izzók a légkábeleken: csak téli témában, sűrűn (BULB_STEP-enként),
// váltakozó színekkel; csak akkor világítanak, ha a kábelen jel van.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const R = await import("../src/renderer.js");
const N = await import("../src/network.js");

const A = { t: "O", x: 0, y: 0 },
  B = { t: "O", x: 1.2, y: 0 };

test("izzópontok: sűrűn, a kábel ívén, négy váltakozó színnel", () => {
  const lit = R.cableBulbs(A, B, true);
  assert.ok(R.BULB_STEP <= 0.06);
  assert.ok(lit.length >= Math.floor(1.2 / R.BULB_STEP) - 2, lit.length);
  assert.equal(new Set(lit.map((b) => b.col)).size, 4);
  assert.ok(lit.every((b) => b.lit));
  // belógás: középen lejjebb, mint a végeknél
  const mid = lit[Math.floor(lit.length / 2)];
  assert.ok(mid.h < lit[0].h && mid.h < lit[lit.length - 1].h);
  const dark = R.cableBulbs(A, B, false);
  assert.equal(dark.length, lit.length);
  assert.ok(dark.every((b) => !b.lit && b.col == R.BULB_DARK));
});

test("jel a kábelen: csak ha valamelyik szála élő, és nem szakadt", () => {
  const e = { id: 7, a: "KP", b: "O1", k: 0 };
  const f = N.fib(e);
  G.live = new Set();
  assert.equal(N.cableLit(e), false);
  G.live = new Set([f[0]]);
  assert.equal(N.cableLit(e), true);
  assert.equal(N.cableLit({ ...e, bad: true }), false);
});

test("izzók csak téli témában, csak légkábelen", () => {
  G.theme = "off";
  assert.equal(R.bulbsFor({ t: "O" }, { t: "O" }, false), 0);
  G.theme = "on";
  assert.equal(R.bulbsFor({ t: "O" }, { t: "O" }, true), 2);
  assert.equal(R.bulbsFor({ t: "O" }, { t: "O" }, false), 1);
  assert.equal(R.bulbsFor({ t: "O" }, { t: "H" }, true), 2);
  assert.equal(R.bulbsFor({ t: "A" }, { t: "A" }, true), 0, "föld alatt");
  assert.equal(R.bulbsFor({ t: "O" }, { t: "A" }, true), 0, "oszlop–akna");
  assert.equal(R.bulbsFor({ t: "A" }, { t: "H" }, true), 0, "akna–ház");
  G.theme = "off";
  assert.equal(R.bulbsFor({ t: "O" }, { t: "O" }, true), 0);
});
