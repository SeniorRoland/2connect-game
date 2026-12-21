// Karácsonyi téma: lábnyomok a hóban, amelyek egy idő után eltűnnek.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const P = await import("../src/prints.js");

// Egy havas és egy úton levő pont keresése az új településen.
function spots() {
  let snow, road;
  for (let x = -12; x < 12 && !(snow && road); x += 0.37)
    for (let y = -12; y < 12; y += 0.41) {
      if (!snow && P.onSnow(x, y) && P.onSnow(x + 1.2, y)) snow = { x, y };
      if (!road && town.roadDistance(x, y, town.roads()[0]) < 0.1)
        road = { x, y };
    }
  return { snow, road };
}
const setup = () => {
  town.fresh(8);
  G.view = "play";
  G.ride = false;
  G.people = [];
  P.resetPrints();
  G.theme = "on";
};
// A szerelő sétája kis lépésekben a +x irányba.
function walk(from, length, step = 0.02) {
  G.me = { ...from };
  P.stepPrints(0);
  for (let s = 0; s < length - 1e-9; s += step) {
    G.me = { x: G.me.x + step, y: G.me.y };
    P.stepPrints(0.016);
  }
}

test("lábnyom: havon lépésenként, felváltva bal és jobb", () => {
  setup();
  const { snow } = spots();
  assert.ok(snow);
  walk(snow, 1);
  assert.ok(G.prints.length >= 10 && G.prints.length <= 12, G.prints.length);
  for (let i = 1; i < G.prints.length; i++)
    assert.equal(G.prints[i].side, -G.prints[i - 1].side);
  // a haladás irányába fordul
  assert.ok(G.prints.every((p) => Math.abs(p.a) < 1e-6));
  G.theme = "off";
});

test("lábnyom: úton, autóban, ugrásnál és kikapcsolt témánál nincs", () => {
  setup();
  const { snow, road } = spots();
  assert.ok(road);
  assert.equal(P.onSnow(road.x, road.y), false);
  G.ride = true;
  walk(snow, 1);
  assert.equal(G.prints.length, 0);
  G.ride = false;
  G.me = { ...snow };
  P.stepPrints(0);
  G.me = { x: snow.x + 0.9, y: snow.y };
  P.stepPrints(0.016);
  assert.equal(G.prints.length, 0);
  G.theme = "off";
  walk(snow, 1);
  assert.equal(G.prints.length, 0);
});

test("lábnyom: a hó színébe fakul, PRINT_LIFE után eltűnik", () => {
  setup();
  const { snow } = spots();
  walk(snow, 0.5);
  assert.ok(G.prints.length > 0);
  assert.equal(P.printColor(0), 0xb9c6d6);
  assert.equal(P.printColor(P.PRINT_LIFE), 0xeef2f6);
  for (let t = 0; t < P.PRINT_LIFE + 0.1; t += 0.5) P.stepPrints(0.5);
  assert.equal(G.prints.length, 0);
  assert.equal(P.PRINT_LIFE, 60);
  G.theme = "off";
});

test("lábnyom: a járókelők is hagynak, a lista korlátos", () => {
  setup();
  const { snow } = spots();
  G.me = { ...snow };
  const o = { x: snow.x, y: snow.y + 0.05 };
  G.people = [o, { x: snow.x, y: snow.y, hidden: true }];
  P.stepPrints(0);
  for (let i = 0; i < 50; i++) {
    o.x += 0.02;
    P.stepPrints(0.016);
  }
  assert.ok(G.prints.length >= 9);
  for (let i = 0; i < 20000; i++) {
    o.x = snow.x + (i % 50) * 0.02;
    P.stepPrints(0.001);
  }
  assert.ok(G.prints.length <= P.MAX_PRINTS);
  G.theme = "off";
});
