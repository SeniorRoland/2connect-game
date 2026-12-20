// Közlekedési lámpák és zebrák: jelzőciklus, a kocsik a piros lámpánál a
// stopvonal előtt megállnak (sorban a követési távolsággal), zöldnél
// továbbhaladnak; a gyalogosok csak zebrán, szabad jelzésnél kelnek át.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT } = await import("../src/layout.js");
const A = await import("../src/ambient.js");
const S = await import("../src/signals.js");
const P = await import("../src/population.js");

const AVENUE = 4,
  MAIN = 0;
function setup() {
  town.fresh(8);
  G.view = "play";
  G.ride = false;
  G.me = { x: -14, y: 14 };
  G.van = { x: -13.5, y: 14, a: 0 };
  A.stepAmbient(0);
  G.people = [];
  G.populationMap = G.g;
}
const junction = (a, b) =>
  S.junctions().find((j) => j.roads.includes(a) && j.roads.includes(b));
// Az az időpont, amikor az út jelzése `light` (a ciklus elejétől keresve).
function timeWhen(j, road, light, from = 0) {
  for (let t = from; t < from + S.CYCLE; t += 0.05)
    if (S.carSignal(j, road, t) == light) return t;
  throw Error("nincs " + light);
}

test("kereszteződések: a négyágú és a T-elágazások mind megvannak", () => {
  setup();
  const js = S.junctions();
  assert.equal(js.length, 7);
  const m = junction(MAIN, AVENUE);
  assert.ok(Math.hypot(m.x - 2, m.y + 1.4) < 1e-6);
  // régi településen nincs lámpa
  town.freshClassic(8);
  assert.deepEqual(S.junctions(), []);
});

test("jelzőciklus: zöld → sárga → piros, a két irány sosem zöld egyszerre", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    [a, b] = j.roads;
  let order = [];
  for (let t = 0; t < S.CYCLE * 2; t += 0.05) {
    const la = S.carSignal(j, a, t),
      lb = S.carSignal(j, b, t);
    assert.ok(la == "red" || lb == "red", "egyszerre csak egy irány mehet");
    // gyalogos zöld az `a` út fölött csak akkor, ha az `a` piros
    if (S.pedGreen(j, a, t)) assert.equal(la, "red");
    if (order.at(-1) != la) order.push(la);
  }
  // a ciklus sorrendje: zöld után sárga, sárga után piros
  for (let i = 1; i < order.length; i++)
    assert.equal(
      order[i],
      { green: "yellow", yellow: "red", red: "green" }[order[i - 1]],
    );
  // mindkét irányban van piros szakasz a váltásnál
  const allRed = [];
  for (let t = 0; t < S.CYCLE; t += 0.05)
    if (S.carSignal(j, a, t) == "red" && S.carSignal(j, b, t) == "red")
      allRed.push(t);
  assert.ok(allRed.length > 0);
});

test("zebrák: minden ágon az úttest fölött, a járda vonalában", () => {
  setup();
  const zs = S.zebras();
  // négyágú: 4, T-elágazás: 3 zebra
  assert.equal(zs.length, 3 * 4 + 4 * 3);
  for (const z of zs) {
    const R = LAYOUT.roads[z.road];
    assert.ok(town.roadDistance(z.x, z.y, R) < 1e-6, "az út tengelyén");
    // a zebra a másik út járdája vonalában van
    const other = z.j.roads.find((r) => r != z.road);
    assert.ok(
      Math.abs(
        town.roadDistance(z.x, z.y, LAYOUT.roads[other]) - S.SIDEWALK(),
      ) < 0.08,
      "járdavonal",
    );
  }
  // a jelzőoszlopok a járdán, nem az úttesten és nem az oszlopokon
  for (const p of S.signalPoles()) {
    for (const R of LAYOUT.roads)
      assert.ok(town.roadDistance(p.x, p.y, R) > town.roadHalf + 0.1);
    for (const n of G.g.nodes)
      if ("OA".includes(n.t)) assert.ok(Math.hypot(n.x - p.x, n.y - p.y) > 0.2);
  }
});

// Egy kocsi a sugárúton kelet felé, a főút kereszteződése előtt.
function carBefore(d) {
  const R = LAYOUT.roads[AVENUE],
    j = junction(MAIN, AVENUE),
    s = S.roadFrame(R, j.x, j.y).s - d,
    len = S.roadLength(R),
    car = {
      i: 0,
      road: AVENUE,
      dir: 1,
      t: s / len,
      speed: 0.9,
      cruise: 0.9,
      color: 5,
      ...A.lanePoint(R, s / len, 1),
    };
  return car;
}
const front = (car, j) => car.x - j.x + A.CAR.L; // kelet felé: az orr x-e a kereszteződéshez képest

test("piros lámpánál a stopvonal előtt megáll, zöldnél továbbmegy", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    car = carBefore(3);
  G.traffic = [car];
  G.signalT = timeWhen(j, AVENUE, "red") + 0.1;
  const redFrom = G.signalT;
  // a pirosból hátralévő idő alatt
  for (let i = 0; i < 120; i++) {
    G.signalT = redFrom; // a lámpa piros marad
    A.stepTraffic(1 / 30);
    assert.ok(
      front(car, j) < -S.stopLine() + 1e-6,
      "nem hajt át a stopvonalon",
    );
  }
  assert.ok(car.speed < 0.02, "megállt: " + car.speed);
  assert.ok(
    front(car, j) > -S.stopLine() - 0.3,
    "a vonal előtt áll: " + front(car, j),
  );
  // zöldre vált: továbbhalad a kereszteződésen át
  G.signalT = timeWhen(j, AVENUE, "green");
  for (let i = 0; i < 120; i++) A.stepTraffic(1 / 30);
  assert.ok(car.x > j.x + 1, "áthaladt: " + (car.x - j.x));
});

test("zöldnél megállás nélkül halad át, sárgánál a vonal közelében nem fékez", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    car = carBefore(2.5);
  G.traffic = [car];
  const green = timeWhen(j, AVENUE, "green");
  for (let i = 0; i < 90; i++) {
    G.signalT = green;
    A.stepTraffic(1 / 30);
    assert.ok(car.speed > 0.85, "nem lassít");
  }
  // sárga, a kocsi orra már a vonalnál: kihalad
  const c2 = carBefore(S.stopLine() + A.CAR.L + 0.1);
  G.traffic = [c2];
  const yellow = timeWhen(j, AVENUE, "yellow");
  for (let i = 0; i < 60; i++) {
    G.signalT = yellow;
    A.stepTraffic(1 / 30);
  }
  assert.ok(c2.x > j.x, "sárgán a vonal közelében kihaladt");
});

test("pirosnál a sorban állók a követési távolságot tartják", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    first = carBefore(2.2),
    second = { ...carBefore(4.2), i: 1 };
  G.traffic = [first, second];
  const red = timeWhen(j, AVENUE, "red") + 0.1;
  for (let i = 0; i < 300; i++) {
    G.signalT = red;
    A.stepTraffic(1 / 30);
  }
  assert.ok(first.speed < 0.02 && second.speed < 0.02, "mindkettő áll");
  const gap = first.x - second.x;
  assert.ok(gap >= 1.4 && gap < 1.7, "követési távolság: " + gap);
});

test("a zebrán átkelő gyalogost a kocsi megvárja", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    car = carBefore(1.6);
  G.traffic = [car];
  // a gyalogos a kocsi előtt, a zebrán (a főút fölötti zebrán nem, a
  // sugárút fölöttin: x = 2 − 0,73)
  G.people = [{ x: car.x + A.CAR.L + 0.3, y: -1.4, road: MAIN, t: 0.5 }];
  G.signalT = timeWhen(j, AVENUE, "green");
  for (let i = 0; i < 60; i++) A.stepTraffic(1 / 30);
  assert.ok(car.speed < 0.02, "megállt a gyalogos előtt");
});

// Egy járókelő a sugárút déli járdáján kelet felé, a főút előtt.
function walker(gap) {
  const R = LAYOUT.roads[AVENUE],
    j = junction(MAIN, AVENUE),
    len = S.roadLength(R),
    // a főút úttestének széléig `gap`
    s = S.roadFrame(R, j.x, j.y).s - town.roadHalf - gap,
    o = {
      road: AVENUE,
      side: 1,
      dir: 1,
      kind: 0,
      speed: 0.22,
      pause: 0,
      t: s / len,
    };
  Object.assign(o, P.sidewalkPoint(R, o.t, o.side));
  return o;
}

test("gyalogos: pirosnál a zebra előtt vár, az úttestre nem lép", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    o = walker(0.15);
  assert.ok(o.y > -1.4 + 0.5, "a déli járdán");
  G.people = [o];
  const t0 = timeWhen(j, MAIN, "green"); // a főút zöld: a gyalogosnak piros
  for (let i = 0; i < 300; i++) {
    G.signalT = t0;
    P.walk(1 / 30);
    assert.equal(S.onOtherRoad(o, AVENUE), -1, "nem lépett a főútra");
  }
  assert.ok(o.dir == 1, "nem fordult vissza, vár");
  assert.ok(o.x > 2 - town.roadHalf - 0.15, "odaért a zebrához");
});

test("gyalogos: szabad jelzésnél a zebrán átkel a túloldalra", () => {
  setup();
  const j = junction(MAIN, AVENUE),
    o = walker(0.1);
  G.people = [o];
  // a főút piros, a gyalogos zöld eleje
  let t = timeWhen(j, MAIN, "red");
  t = timeWhen(j, AVENUE, "green", t);
  G.signalT = t;
  let onZebra = false;
  for (let i = 0; i < 400; i++) {
    P.walk(1 / 30);
    G.signalT += 1 / 30;
    if (S.onOtherRoad(o, AVENUE) == MAIN) {
      onZebra = true;
      assert.ok(S.zebraAt(o, MAIN), "csak a zebrán");
    }
  }
  assert.ok(onZebra, "átkelt az úttesten");
  assert.ok(o.x > 2 + town.roadHalf, "a túloldalon: " + o.x);
});

test("gyalogosok hosszú távon: úttestre csak zebrán, szabad jelzésnél lépnek", () => {
  setup();
  G.populationMap = undefined;
  P.walk(0);
  assert.ok(G.people.length >= 4);
  const prev = new Map(G.people.map((o) => [o, S.onOtherRoad(o, o.road)]));
  let crossings = 0;
  for (let i = 0; i < 20 * 60 * 4; i++) {
    G.signalT += 1 / 20;
    P.walk(1 / 20);
    for (const o of G.people) {
      if (o.sit || o.area || o.hidden) continue;
      const now = S.onOtherRoad(o, o.road);
      if (now >= 0) {
        const z = S.zebraAt(o, now);
        assert.ok(z, "úttesten csak zebrán");
        if (prev.get(o) != now) {
          crossings++;
          assert.ok(S.pedGreen(z.j, now), "csak szabad jelzésnél lép le");
        }
      }
      prev.set(o, now);
    }
  }
  // 4 perc alatt néhányan át is kelnek
  assert.ok(crossings >= 1, "átkelések: " + crossings);
});

test("a jelzőoszlop a szerelőautónak akadály, a szerelőre a lámpa nem vonatkozik", async () => {
  setup();
  const C = await import("../src/collide.js");
  const p = S.signalPoles()[0];
  assert.ok(C.roundObstacles().some(([x, y]) => x == p.x && y == p.y));
  // a szerelő pirosban is lelép az úttestre
  const { moveTo } = await import("../src/loop.js");
  const j = junction(MAIN, AVENUE);
  G.signalT = timeWhen(j, MAIN, "green");
  Object.assign(G, { ride: false, people: [], traffic: [], angle: 0 });
  G.me = { x: 2 - town.roadHalf - 0.1, y: -0.67 };
  for (let i = 0; i < 20; i++) moveTo({ x: G.me.x + 0.02, y: G.me.y }, 0);
  assert.equal(S.onOtherRoad(G.me, AVENUE), MAIN);
});
