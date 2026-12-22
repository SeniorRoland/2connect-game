// 10. szakasz: élet a településen (forgalom, galambok, szökőkút) és a hangbeállítás.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { fresh } = town;
const A = await import("../src/ambient.js");
const { readSoundPrefs, distanceGain } = await import("../src/audio.js");
// a régi esetek a karácsonyi téma nélkül (decemberben is)
G.theme = "off";

const setup = () => {
  fresh(8);
  G.view = "play";
  G.ride = false;
  G.me = { x: -14, y: 14 };
  G.van = { x: -13.5, y: 14, a: 0 };
  A.stepAmbient(0);
};

test("forgalom: csak átmenő utakon, a jobb oldali sávban, a menetiránynak megfelelően", () => {
  setup();
  assert.ok(A.throughRoads().length >= 2);
  assert.ok(G.traffic.length > 0);
  const road = [
    [0, 0],
    [4, 0],
  ];
  const east = A.lanePoint(road, 0.5, 1),
    west = A.lanePoint(road, 0.5, -1);
  // a rajzon a világ y tükrözött (three y = −y): kelet felé haladva a jobb
  // oldal a +y irány
  assert.deepEqual([east.x, east.y, east.a], [2, town.roadHalf / 2, 0]);
  assert.equal(west.y, -town.roadHalf / 2);
  assert.ok(Math.abs(Math.abs(west.a) - Math.PI) < 1e-9);
});

test("forgalom: halad, a térkép szélén visszaérkezik, a szerelő előtt megáll", () => {
  setup();
  const car = G.traffic[0],
    start = { x: car.x, y: car.y };
  for (let i = 0; i < 30; i++) A.stepAmbient(1 / 30);
  assert.ok(Math.hypot(car.x - start.x, car.y - start.y) > 0.3, "halad");
  for (let i = 0; i < 2000; i++) A.stepAmbient(1 / 10);
  assert.ok(car.t >= 0 && car.t <= 1, "a szélen visszaérkezik");
  // a szerelő a kocsi előtt a sávban: lefékez és megáll
  G.me = { x: car.x + 0.6 * Math.cos(car.a), y: car.y + 0.6 * Math.sin(car.a) };
  for (let i = 0; i < 60; i++) A.stepAmbient(1 / 30);
  assert.equal(car.speed, 0);
  assert.ok(Math.hypot(car.x - G.me.x, car.y - G.me.y) > 0.3, "nem ütötte el");
  assert.ok(
    A.trafficBlocks({ x: car.x, y: car.y }, 0.05),
    "a kocsiba nem lehet belemenni",
  );
});

test("galambok a szökőkútnál: közeledésre felrebbennek, aztán visszaszállnak", () => {
  setup();
  const f = A.fountains()[0];
  assert.ok(f, "van szökőkút");
  assert.equal(G.birds.length, 7);
  const b = G.birds[0];
  G.me = { x: b.x + 0.2, y: b.y };
  A.stepAmbient(1 / 30);
  assert.equal(b.state, "fly");
  assert.ok(G.soundEvents.some((e) => e.type == "flap"));
  G.me = { x: -14, y: 14 };
  for (let i = 0; i < 600; i++) A.stepAmbient(1 / 30);
  assert.equal(b.state, "idle");
  assert.ok(Math.hypot(b.x - b.home.x, b.y - b.home.y) < 0.25);
});

test("szökőkút: közelben cseppek hullanak, a medencébe érve eltűnnek", () => {
  setup();
  const f = A.fountains()[0];
  G.me = { x: f.x + 2, y: f.y };
  for (let i = 0; i < 60; i++) A.stepAmbient(1 / 30);
  assert.ok(G.drops.length > 10);
  assert.ok(
    G.drops.every(
      (d) => d.z > d.floor && Math.hypot(d.x - f.x, d.y - f.y) < 0.4,
    ),
  );
  G.me = { x: -14, y: 14 };
  for (let i = 0; i < 60; i++) A.stepAmbient(1 / 30);
  assert.equal(G.drops.length, 0, "messziről nem számol");
});

test("hangbeállítás: hibás tárolt érték helyett alapértelmezés, hangerő korlátok között", () => {
  assert.deepEqual(readSoundPrefs(null), { muted: false, vol: 0.6 });
  assert.deepEqual(readSoundPrefs("{rossz"), { muted: false, vol: 0.6 });
  assert.deepEqual(readSoundPrefs('{"muted":true,"vol":3}'), {
    muted: true,
    vol: 1,
  });
  assert.equal(distanceGain(0), 1);
  assert.equal(distanceGain(10), 0);
  assert.ok(distanceGain(2) > distanceGain(4));
});

// 13. szakasz: autóméret, bólintás, ütközés, dudálás.
const { METER } = await import("../src/characters.js");
const { LAYOUT } = await import("../src/layout.js");

test("az autó a szerelőhöz igazodik: kb. 4,1 m hosszú, 1,6 m széles, 1,5 m magas", () => {
  const m = (u) => u / METER;
  assert.ok(m(2 * A.CAR.L) > 3.8 && m(2 * A.CAR.L) < 4.6);
  assert.ok(m(2 * A.CAR.W) > 1.5 && m(2 * A.CAR.W) < 1.85);
  assert.ok(m(A.CAR.ROOF) > 1.35 && m(A.CAR.ROOF) < 1.6);
});

test("az autó a rámpán bólint, a sík úton vízszintes", () => {
  setup();
  const r = LAYOUT.ramps.find((r) => !r.stairs),
    [x0, y0, x1, y1] = r.rect,
    mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 },
    along = r.axis == "y" ? Math.PI / 2 : 0,
    up = A.carPose(mid.x, mid.y, along),
    down = A.carPose(mid.x, mid.y, along + Math.PI);
  assert.ok(Math.abs(up.pitch) > 0.05, "bólint: " + up.pitch);
  assert.ok(
    Math.abs(up.pitch + down.pitch) < 1e-9,
    "ellenkező irányban fordított",
  );
  assert.equal(A.carPose(-14, 14, 0).pitch, 0);
});

test("oldalról a kocsi mellé lépve is megáll, dudál és szól a sofőr", () => {
  setup();
  const car = G.traffic[0];
  car.speed = car.cruise;
  // a kocsi teste mellett, kissé előrébb (nem a sávban előtte)
  G.me = {
    x: car.x + 0.1 * Math.cos(car.a) - 0.24 * Math.sin(car.a),
    y: car.y + 0.1 * Math.sin(car.a) + 0.24 * Math.cos(car.a),
  };
  G.soundEvents = [];
  for (let i = 0; i < 40; i++) A.stepAmbient(1 / 30);
  assert.equal(car.speed, 0);
  assert.ok(G.soundEvents.some((e) => e.type == "honk"));
  assert.ok(A.CURSES.includes(car.say) && car.sayT > 0);
  // elmenve újra elindul
  G.me = { x: -14, y: 14 };
  for (let i = 0; i < 60; i++) A.stepAmbient(1 / 30);
  assert.ok(car.speed > 0);
});

test("a kocsiba nem lehet belépni; aki benne áll, csak kifelé léphet", () => {
  setup();
  const car = G.traffic[0],
    c = { x: car.x, y: car.y },
    side = (d) => ({
      x: c.x - d * Math.sin(car.a),
      y: c.y + d * Math.cos(car.a),
    });
  assert.equal(
    A.trafficBlocks(side(0.2), 0.1, side(0.4)),
    true,
    "kívülről be nem",
  );
  assert.equal(
    A.trafficBlocks(side(0.4), 0.1, side(0.6)),
    false,
    "mellette szabad",
  );
  assert.equal(
    A.trafficBlocks(side(0.15), 0.1, side(0.1)),
    false,
    "bentről kifelé",
  );
  assert.equal(
    A.trafficBlocks(side(0.05), 0.1, side(0.1)),
    true,
    "bentről befelé nem",
  );
});

test("forgalom: a kocsik nagyobb, legalább 1,4-es követési távolságot tartanak", () => {
  setup();
  const [lead, next] = G.traffic;
  // ugyanazon az úton, ugyanabba az irányba, az első áll
  Object.assign(next, { road: lead.road, dir: lead.dir, speed: 0.9 });
  lead.cruise = 0;
  lead.speed = 0;
  next.cruise = 0.9;
  G.traffic.length = 2;
  G.me = { x: -14, y: -14 };
  G.van = { x: -13.5, y: -14, a: 0 };
  // a második 2,2-vel mögötte indul
  next.t = lead.t - lead.dir * 0.05;
  A.stepAmbient(0);
  for (let k = 0; k < 400; k++) {
    const d = Math.hypot(lead.x - next.x, lead.y - next.y);
    if (d > 2.2) next.t += lead.dir * 0.002;
    else if (d < 2.15) next.t -= lead.dir * 0.002;
    else break;
    A.stepAmbient(0);
  }
  lead.speed = 0;
  for (let i = 0; i < 300; i++) A.stepAmbient(1 / 30);
  const gap = Math.hypot(lead.x - next.x, lead.y - next.y);
  assert.ok(gap >= 1.4, "követési távolság: " + gap.toFixed(2));
});

test("forgalom: sofőr és 1–2 hátsó utas, néha rendőrautó", () => {
  let police = 0,
    cars = 0;
  for (let k = 0; k < 40; k++) {
    fresh(8);
    A.stepAmbient(0);
    for (const car of G.traffic) {
      cars++;
      if (car.police) police++;
      assert.ok(car.riders >= 2 && car.riders <= 3, "utasok: " + car.riders);
    }
  }
  assert.ok(police > 0 && police < cars / 2, `rendőrautó: ${police} / ${cars}`);
});

// Karácsonyi téma: varjak a hóban.
const { onSnow } = await import("../src/prints.js");
const crows = () => G.birds.filter((b) => b.kind == "crow");

test("varjak: télen 14 varjú a havon, a galambok maradnak; kikapcsolva nincs", () => {
  G.theme = "on";
  setup();
  assert.equal(crows().length, A.CROWS);
  assert.equal(A.CROWS, 14);
  for (const c of crows()) assert.ok(onSnow(c.x, c.y));
  assert.equal(G.birds.length - crows().length, 7);
  G.theme = "off";
  A.stepAmbient(0.1);
  assert.equal(crows().length, 0);
  assert.equal(G.birds.length, 7);
  G.theme = "on";
  A.stepAmbient(0.1);
  assert.equal(crows().length, A.CROWS);
  G.theme = "off";
});

test("varjak: a régi, sík pályán is vannak télen", () => {
  G.theme = "on";
  setup();
  G.g = { ...G.g };
  delete G.g.townGeometry;
  town.applyGeometry();
  A.stepAmbient(0);
  assert.ok(crows().length > 0);
  for (const c of crows()) assert.ok(onSnow(c.x, c.y));
  G.theme = "off";
  town.fresh(8);
});

test("varjak: a közeledő szerelő elől felrebbennek, másik havas helyre szállnak", () => {
  G.theme = "on";
  setup();
  const c = crows()[0],
    from = { x: c.x, y: c.y };
  G.me = { x: c.x + 0.2, y: c.y };
  A.stepAmbient(0.05);
  assert.equal(c.state, "fly");
  for (let t = 0; t < 30 && c.state != "idle"; t += 0.05) A.stepAmbient(0.05);
  assert.equal(c.state, "idle");
  assert.ok(onSnow(c.x, c.y));
  assert.ok(Math.hypot(c.x - from.x, c.y - from.y) > 1);
  G.theme = "off";
});

test("varjak károgása: csak télen, ritkán, a szerelő közelében levő varjútól", async () => {
  const { CROW_HEAR } = await import("../src/ambient.js");
  const run = (theme) => {
    town.fresh(8);
    G.theme = theme;
    G.view = "play";
    G.ride = false;
    G.me = { x: -5.2, y: 0.4 };
    G.van = { x: 13, y: 13, a: 0 };
    G.soundEvents = [];
    const caws = [];
    for (let i = 0; i < 180 * 20; i++) {
      A.stepAmbient(1 / 20);
      for (const e of G.soundEvents)
        if (e.type == "caw") caws.push({ ...e, t: i / 20 });
      G.soundEvents = [];
    }
    return caws;
  };
  assert.equal(run("off").length, 0, "nyáron nincs varjú");
  const caws = run("on");
  G.theme = "off";
  assert.ok(caws.length >= 6 && caws.length <= 30, "3 perc: " + caws.length);
  for (const [i, e] of caws.entries()) {
    assert.ok(Math.hypot(e.x - G.me.x, e.y - G.me.y) <= CROW_HEAR + 0.5);
    if (i) assert.ok(e.t - caws[i - 1].t > 3, "egymás után sűrűn");
  }
});
