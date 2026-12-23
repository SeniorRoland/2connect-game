// A szerelőautó nem megy át a település tárgyain: épület, pad, szökőkút,
// parkoló autó, fa, oszlop; a fal mentén ferdén nekimenve csúszik, szabad
// úton akadálytalanul halad. Determinisztikus, falióra nélkül.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT } = await import("../src/layout.js");
const { moveTo } = await import("../src/loop.js");
const C = await import("../src/collide.js");

// `keep`: a már felépített település (a véletlen fasorral) marad; különben új
// település, fák nélkül, hogy az eset determinisztikus legyen.
function stage(at, heading, keep = false) {
  if (!keep) {
    town.fresh(8);
    G.g.trees = [];
  }
  Object.assign(G, {
    view: "play",
    mode: 2,
    people: [],
    start: null,
    ride: true,
    angle: heading,
    vehicleSpeed: 0,
    me: { ...at },
  });
  G.van = { ...at, a: heading };
}
// `frames` képkockán át halad a mostani irányban; minden lépés után
// ellenőrzi, hogy a furgon (ráhagyás nélküli) téglalapja nem hatol tárgyba.
function drive(frames, step = 0.02) {
  let worst = -Infinity;
  for (let i = 0; i < frames; i++) {
    const prev = G.angle;
    moveTo(
      {
        x: G.me.x + step * Math.cos(G.angle),
        y: G.me.y + step * Math.sin(G.angle),
      },
      prev,
    );
    Object.assign(G.van, G.me, { a: G.angle });
    worst = Math.max(worst, bodyPenetration());
  }
  return worst;
}
function bodyPenetration() {
  const box = C.vanBox(G.me, G.angle);
  let worst = -Infinity;
  for (const s of town.solidBoxes())
    worst = Math.max(worst, C.boxPenetration(box, s));
  for (const [x, y, r] of C.roundObstacles())
    worst = Math.max(worst, C.circlePenetration(box, x, y, r));
  return worst;
}

test("téglalapok és kör átfedése (szétválasztó tengelyek)", () => {
  const a = [0, 0, 0, 1, 0.5];
  assert.ok(C.boxPenetration(a, [1.8, 0, 0, 1, 0.5]) > 0.19);
  assert.ok(C.boxPenetration(a, [2.1, 0, 0, 1, 0.5]) < 0);
  // 45°-ban elforgatva a sarka ér hozzá
  assert.ok(C.boxPenetration(a, [1.6, 0, Math.PI / 4, 0.5, 0.5]) > 0);
  assert.ok(C.boxPenetration(a, [1.8, 0, Math.PI / 4, 0.5, 0.5]) < 0);
  assert.ok(C.circlePenetration(a, 1.05, 0, 0.1) > 0);
  assert.ok(C.circlePenetration(a, 1.2, 0, 0.1) < 0);
});

test("szabad úton (sugárút) a furgon akadálytalanul halad", () => {
  stage({ x: -2, y: -1.4 - 0.14 }, 0);
  assert.ok(C.vanPenetration(G.me, 0) <= 0, "szabad kezdőhely");
  drive(100);
  assert.ok(G.me.x > -2 + 1.99 - 1e-9, "végig haladt: " + G.me.x);
});

test("parkoló autó, pad, szökőkút, épület: szemből nekihajtva megáll", () => {
  const targets = [
    ...LAYOUT.props.filter((p) =>
      ["car", "bench", "fountain"].includes(p.type),
    ),
    ...LAYOUT.lots.slice(0, 3).map((l, i) => ({ ...l, a: town.lotFacing(i) })),
  ];
  let tested = 0;
  for (const t of targets)
    for (const dir of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      // a tárgy felé, 1,5-ről (vagy a lehető legközelebbi szabad helyről)
      let start = null;
      for (let d = 3; d > 0.4 && !start; d -= 0.05) {
        const p = { x: t.x - d * Math.cos(dir), y: t.y - d * Math.sin(dir) };
        if (d >= 1.6) continue; // ilyen messziről nem indul: ne épüljön pálya
        town.fresh(8);
        if (C.vanPenetration(p, dir) <= 0) start = p;
      }
      if (!start) continue;
      stage(start, dir, true);
      const worst = drive(150);
      assert.ok(worst <= 1e-9, `${t.type || t.kind} ${dir}: ${worst}`);
      tested++;
    }
  assert.ok(tested >= 10, "elég eset: " + tested);
});

test("fa és oszlop: a furgon nem megy át rajtuk", () => {
  town.fresh(8);
  const rounds = C.roundObstacles();
  let tested = 0;
  for (const [x, y] of rounds.slice(0, 40))
    for (const dir of [0, Math.PI / 2]) {
      const p = { x: x - 0.7 * Math.cos(dir), y: y - 0.7 * Math.sin(dir) };
      if (C.vanPenetration(p, dir) > 0) continue;
      stage(p, dir, true);
      assert.ok(drive(60) <= 1e-9, `${x},${y}`);
      // nem ugrott át rajta
      const along = (G.me.x - x) * Math.cos(dir) + (G.me.y - y) * Math.sin(dir);
      assert.ok(along < 0, "előtte maradt: " + along);
      tested++;
    }
  assert.ok(tested >= 10, "elég eset: " + tested);
});

test("épület oldala: a régi orr-far szondák között sem súrolja (oldalsó átfedés)", () => {
  // A furgon a ház fala mellett párhuzamosan halad, oldala a fal vonalába lógna.
  const i = 0,
    lot = LAYOUT.lots[i],
    a = town.lotFacing(i),
    [hu, hv] = [0.73, 0.83],
    // a ház sarka előtt, a fal síkjától befelé 0,05-tel lógó oldallal
    off = hv + 0.17 - 0.05,
    start = {
      x: lot.x + (hu + 0.6) * Math.cos(a) - off * Math.sin(a),
      y: lot.y + (hu + 0.6) * Math.sin(a) + off * Math.cos(a),
    };
  stage(start, a + Math.PI);
  assert.ok(C.vanPenetration(start, a + Math.PI) <= 0, "kezdőhely szabad");
  assert.ok(drive(120) <= 1e-9, "nem súrolja a falat");
});

test("ferdén a falnak: a fal mentén csúszik tovább", () => {
  // a templom déli fala (y = 1,8 + 1,05) alatt, kelet felé kissé a fal felé;
  // szabad úton 120 képkocka alatt 2,4-et haladna, a fal mentén lassabban
  const ch = LAYOUT.props.find((p) => p.type == "church");
  stage({ x: ch.x - 0.6, y: ch.y + 1.05 + 0.32 }, -0.35);
  if (C.vanPenetration(G.me, G.angle) > 0) assert.fail("kezdőhely foglalt");
  const x0 = G.me.x;
  assert.ok(drive(120) <= 1e-9);
  assert.ok(G.me.x > x0 + 0.6, "továbbcsúszott: " + (G.me.x - x0));
});

test("ütközésben álló furgon kitolathat, de beljebb nem mehet", () => {
  const car = LAYOUT.props.find((p) => p.type == "car");
  stage({ x: car.x, y: car.y + 0.25 }, Math.PI / 2);
  const before = C.vanPenetration(G.me, G.angle);
  assert.ok(before > 0);
  assert.equal(
    C.vanAllows(G.me, { x: G.me.x, y: G.me.y - 0.02 }, G.angle),
    false,
  );
  assert.equal(
    C.vanAllows(G.me, { x: G.me.x, y: G.me.y + 0.02 }, G.angle),
    true,
  );
});

test("régi településen a furgon mozgása változatlan", () => {
  town.freshClassic(8);
  assert.equal(C.vanPenetration({ x: 0, y: 0 }, 0), -Infinity);
});
