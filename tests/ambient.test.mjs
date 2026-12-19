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
  assert.deepEqual([east.x, east.y, east.a], [2, -town.roadHalf / 2, 0]);
  assert.equal(west.y, town.roadHalf / 2);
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
