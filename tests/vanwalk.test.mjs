// A gyalogos szerelő nem megy át a parkoló saját furgonján: oldalról
// nekimenve megáll, ferdén a karosszéria mentén csúszik, mellette szabadon
// elmegy; kiszállás után szabadon mozog, a hátsó ajtó elérhető marad.
// Determinisztikus, falióra nélkül.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { moveTo } = await import("../src/loop.js");
const { exitPoint } = await import("../src/keyboard.js");
const { nearRear } = await import("../src/equipment.js");
const C = await import("../src/collide.js");
const { VAN } = await import("../src/van.js");

// Szabad úttest az új településen (a vancollide teszt egyenes útja).
const SPOT = { x: -2, y: -1.54 };
function stage(me, vanA = 0, van = SPOT) {
  town.fresh(8);
  G.g.trees = [];
  Object.assign(G, {
    view: "play",
    mode: 2,
    people: [],
    start: null,
    ride: false,
    angle: 0,
    vehicleSpeed: 0,
    me: { ...me },
  });
  G.van = { ...van, a: vanA };
}
// `frames` képkocka gyaloglás `dir` irányban; a legkisebb távolság a furgon
// (ráhagyás nélküli) téglalapjától.
function walk(dir, frames, step = 0.01) {
  let closest = Infinity;
  for (let i = 0; i < frames; i++) {
    G.angle = dir;
    moveTo(
      { x: G.me.x + step * Math.cos(dir), y: G.me.y + step * Math.sin(dir) },
      dir,
    );
    closest = Math.min(closest, C.vanDistance(G.me.x, G.me.y));
  }
  return closest;
}

test("oldalról nekimenve a szerelő megáll a furgon mellett", () => {
  // a furgon kelet felé áll; a szerelő délről (−y) merőlegesen jön
  stage({ x: SPOT.x, y: SPOT.y - 0.6 }, 0);
  const closest = walk(Math.PI / 2, 120);
  assert.ok(closest > 0, `behatolt a furgonba (${closest.toFixed(3)})`);
  assert.ok(G.me.y < SPOT.y - VAN.half[1], "átjutott a furgon túloldalára");
});

test("elforgatott furgonba sem lép bele, ferdén a fal mentén csúszik", () => {
  stage({ x: SPOT.x - 0.6, y: SPOT.y - 0.45 }, Math.PI / 4);
  const x0 = G.me.x,
    closest = walk(Math.PI / 2 - 0.5, 150);
  assert.ok(closest > 0, `behatolt a furgonba (${closest.toFixed(3)})`);
  assert.ok(G.me.x - x0 > 0.2, "nem csúszott a karosszéria mentén");
});

test("a furgon mellett szabadon elmegy", () => {
  stage({ x: SPOT.x - 0.8, y: SPOT.y - VAN.half[1] - 0.15 }, 0);
  walk(0, 160);
  assert.ok(G.me.x > SPOT.x + 0.7, "elakadt a furgon mellett");
});

test("az ütközés mindig a furgon aktuális helyzetével számol", () => {
  stage({ x: SPOT.x, y: SPOT.y - 0.6 }, 0);
  G.van.x += 1.5; // a furgon elállt: a régi helyén szabad az út
  walk(Math.PI / 2, 120);
  assert.ok(G.me.y > SPOT.y + 0.5, "a régi furgonhelyen elakadt");
});

test("kiszállás után a szerelő szabadon mozog minden irányba", () => {
  stage(SPOT, 0);
  Object.assign(G, { ride: true, angle: 0, me: { ...SPOT } });
  const exit = exitPoint();
  assert.ok(exit, "nincs kiszállási pont");
  assert.ok(C.vanDistance(exit.x, exit.y) > C.WALK_VAN_CLEAR);
  Object.assign(G, { ride: false, me: exit });
  // a bal oldalon szállt ki: el tud menni oldalra, előre és hátra
  for (const dir of [Math.PI / 2, 0, Math.PI]) {
    G.me = { ...exit };
    const p0 = { ...G.me };
    walk(dir, 30);
    assert.ok(Math.hypot(G.me.x - p0.x, G.me.y - p0.y) > 0.25, `irány ${dir}`);
  }
});

test("a furgonba szorult szerelő kijöhet, de beljebb nem mehet", () => {
  stage({ x: SPOT.x, y: SPOT.y - VAN.half[1] + 0.02 }, 0);
  const d0 = C.vanDistance(G.me.x, G.me.y);
  walk(Math.PI / 2, 5);
  assert.ok(C.vanDistance(G.me.x, G.me.y) >= d0, "beljebb ment");
  walk(-Math.PI / 2, 20);
  assert.ok(C.vanDistance(G.me.x, G.me.y) > C.WALK_VAN_CLEAR, "nem jött ki");
});

test("a hátsó ajtó az autó mögött továbbra is elérhető", () => {
  // hátulról közelít a furgon felé, amíg meg nem áll
  stage({ x: SPOT.x - 1.2, y: SPOT.y }, 0);
  walk(0, 150);
  assert.ok(C.vanDistance(G.me.x, G.me.y) > 0, "behatolt hátul");
  assert.ok(nearRear(), "a hátsó ajtó nem érhető el");
  // beszállási távolságon belül marad
  assert.ok(Math.hypot(G.me.x - SPOT.x, G.me.y - SPOT.y) < VAN.board);
});

test("vezetés közben a saját furgon nem akadály", () => {
  stage(SPOT, 0);
  Object.assign(G, { ride: true, angle: 0, me: { ...SPOT } });
  moveTo({ x: SPOT.x + 0.02, y: SPOT.y }, 0);
  assert.ok(G.me.x > SPOT.x, "a furgon a saját téglalapjában elakadt");
});
