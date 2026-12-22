// Járókelők napszak szerint, kutyák mérete és zebránál várakozása,
// a játszótér eszközeinek használata, autólámpák.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT } = await import("../src/layout.js");
const S = await import("../src/signals.js");
const P = await import("../src/population.js");
const PG = await import("../src/playground.js");
const { METER } = await import("../src/characters.js");
const { dayLight } = await import("../src/daytime.js");
const C = await import("../src/cars.js");
const SL = await import("../src/streetlights.js");

// nyári dél és éjfél (helyi idő, CEST), az időzónától függetlenül
const NOON = Date.UTC(2026, 5, 21, 10, 0),
  MIDNIGHT = Date.UTC(2026, 5, 21, 22, 0);
const AVENUE = 4,
  MAIN = 0;
function setup(clock = NOON) {
  town.fresh(8);
  G.clockOverride = clock;
  G.view = "play";
  G.ride = false;
  G.me = { x: -14, y: 14 };
  G.van = { x: -13.5, y: 14, a: 0 };
  G.quality = { level: 2, forced: true };
  G.populationMap = undefined;
  P.walk(0);
}
const shown = () => G.people.filter((o) => !o.hidden);
const inArea = (o, type) => {
  const p = LAYOUT.props.find((q) => q.type == type);
  return Math.abs(o.x - p.x) < 4 && Math.abs(o.y - p.y) < 1.8;
};

test("kutya: valós arányban kisebb a GLB-szereplőknél", () => {
  let top = 0;
  const rec = (u, v, h, a, b, l) => (top = Math.max(top, h + l));
  P.animal(rec, P.DOG_H, 0, 0, 0, 0, P.DOG_SCALE);
  const human = 1.75 * METER;
  assert.ok(top < human * 0.42 && top > human * 0.25, "kutya: " + top);
});

test("kutya: pirosnál a gazdájával a járdán vár, nem lóg be az úttestre", () => {
  setup();
  const R = LAYOUT.roads[AVENUE],
    j = S.junctions().find(
      (q) => q.roads.includes(MAIN) && q.roads.includes(AVENUE),
    ),
    s = S.roadFrame(R, j.x, j.y).s - town.roadHalf - 0.4,
    o = { road: AVENUE, side: 1, dir: 1, kind: 0, speed: 0.22, pause: 0 };
  o.t = s / S.roadLength(R);
  o.dog = { color: [0xc68642, 0x8a5a2b] };
  Object.assign(o, P.sidewalkPoint(R, o.t, o.side));
  G.people = [o];
  G.populationMap = G.g;
  let t0 = 0;
  while (S.carSignal(j, MAIN, t0) != "green") t0 += 0.05;
  for (let i = 0; i < 300; i++) {
    G.signalT = t0;
    P.walk(1 / 30);
    const d = P.dogPoint(o);
    for (const road of LAYOUT.roads)
      assert.ok(
        town.roadDistance(d.x, d.y, road) > town.roadHalf,
        "a kutya az úttesten: " + i,
      );
  }
  assert.ok(o.waiting, "a gazdi a zebránál vár");
});

test("nappal több járókelő van, mint éjjel; nappal a főtéren és a játszótéren is", () => {
  setup(NOON);
  const day = shown();
  setup(MIDNIGHT);
  const night = shown();
  assert.ok(
    day.length >= night.length + 6,
    `nappal ${day.length}, éjjel ${night.length}`,
  );
  assert.ok(day.length <= P.MAX_HUMANS + 4);
  setup(NOON);
  assert.ok(shown().filter((o) => inArea(o, "plaza")).length >= 4, "főtér");
  assert.ok(
    shown().filter((o) => inArea(o, "playground")).length >= 4,
    "játszótér",
  );
  assert.ok(
    shown().some((o) => o.child),
    "gyerekek is",
  );
});

test("estére a főtér és a játszótér kiürül", () => {
  setup(NOON);
  const before = shown().length;
  G.clockOverride = MIDNIGHT;
  for (let i = 0; i < 40 * 10; i++) P.walk(1 / 10);
  const area = shown().filter((o) => o.area);
  assert.equal(area.length, 0, "a téren maradtak: " + area.length);
  assert.ok(shown().length < before);
});

test("egyszerűbb grafikában kevesebb a járókelő", () => {
  setup(NOON);
  const full = shown().length;
  G.quality = { level: 0, forced: true };
  G.populationMap = undefined;
  P.walk(0);
  assert.ok(shown().length < full);
  G.quality = { level: 2, forced: true };
});

test("játszótér: a gyerekek használják az eszközöket, a hinta leng", () => {
  setup(NOON);
  const used = new Set(),
    swings = [];
  // az eszközt véletlenül választják: 90 s-on túl addig megy (legfeljebb
  // 10 percig), amíg a hinta és a csúszda is sorra kerül
  for (
    let i = 0;
    i < 90 * 20 || (i < 600 * 20 && !(used.has("swing") && used.has("slide")));
    i++
  ) {
    G.signalT += 1 / 20;
    P.walk(1 / 20);
    for (const o of G.people)
      if (o.child && o.station && o.playing) {
        used.add(o.station.kind);
        if (o.station.kind == "swing") {
          const seat = PG.swingSeat(o.station.index);
          assert.ok(
            Math.hypot(seat.x - o.x, seat.y - o.y) < 1e-6,
            "a hinta ülésén",
          );
          swings.push(G.playground.swing[o.station.index].angle);
        }
        if (o.station.kind == "slide" && o.phase == "slide")
          assert.ok(o.sitH > 0, "csúszás közben ül");
      }
  }
  assert.ok(used.size >= 3, "használt eszközök: " + [...used]);
  assert.ok(used.has("swing") && used.has("slide"), [...used].join());
  assert.ok(Math.max(...swings) - Math.min(...swings) > 0.3, "a hinta leng");
});

test("játszótér: a szerelő meglöki az üres hintát", () => {
  setup(NOON);
  G.people = [];
  G.populationMap = G.g;
  G.playground = undefined;
  P.walk(0);
  const seat = PG.swingSeat(1);
  G.me = { x: seat.x, y: seat.y - 0.05 };
  P.walk(1 / 30);
  for (let i = 0; i < 30; i++) {
    G.me = { x: -14, y: 14 };
    P.walk(1 / 30);
  }
  assert.ok(Math.abs(G.playground.swing[1].amp) > 0.2, "meglendült");
});

test("autólámpák: este világítanak, nappal nem; a küszöb az utcai lámpáké", () => {
  const car = C.buildCar(0x2e6fb7),
    heads = car.children.filter((m) => m.material === C.HEAD_MAT),
    tails = car.children.filter((m) => m.material === C.TAIL_MAT);
  assert.equal(heads.length, 2);
  assert.equal(tails.length, 2);
  C.updateCarLights(dayLight(new Date(NOON)).lamps);
  assert.equal(C.HEAD_MAT.emissive.getHex(), 0);
  assert.equal(C.TAIL_MAT.emissive.getHex(), 0);
  C.updateCarLights(dayLight(new Date(MIDNIGHT)).lamps);
  assert.ok(C.HEAD_MAT.emissive.getHex() > 0);
  assert.ok(C.TAIL_MAT.emissive.getHex() > 0);
  for (const l of [0.02, SL.LAMPS_ON + 0.01]) {
    C.updateCarLights(l);
    assert.equal(C.HEAD_MAT.emissive.getHex() > 0, SL.lampsLit(l));
  }
});

test("póráz: egyetlen összefüggő szakasz a gazdi kezétől a kutya nyakörvéig", async () => {
  setup();
  const R = await import("../src/renderer.js");
  const o = G.people.find((q) => q.dog);
  assert.ok(o, "van kutyás sétáló");
  G.people = [o];
  const rods = [],
    leashCubes = [];
  R.testHooks.rod = (a, b, color) => rods.push({ a, b, color });
  R.testHooks.cube = (x, y, h, a, b, l, col) => {
    if (col == 0x7a2e2e) leashCubes.push(x);
  };
  try {
    P.life(0);
  } finally {
    delete R.testHooks.rod;
    delete R.testHooks.cube;
  }
  assert.equal(leashCubes.length, 0, "nincs darabokból rakott póráz");
  const leash = rods.filter((r) => r.color == 0x7a2e2e);
  assert.equal(leash.length, 1, "egyetlen pórázszakasz");
  const { a, b } = leash[0],
    d = P.dogPoint(o);
  // a kéz a gazdi mellett, a nyakörv a kutya feje fölött, a talaj fölött
  assert.ok(Math.hypot(a.x - o.x, a.y - o.y) < 0.1, "a kéz a gazdinál");
  assert.ok(Math.hypot(b.x - d.x, b.y - d.y) < 0.08, "a nyakörv a kutyánál");
  assert.ok(a.h > b.h, "a kéz magasabban van a nyakörvnél");
  const { groundH } = await import("../src/terrain.js");
  assert.ok(b.h > groundH(d.x, d.y) + 0.03, "a nyakörv a talaj fölött");
});
