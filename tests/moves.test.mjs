// Mozgás az új település terepén: a képkocka lépése (moveTo) rámpán, lépcsőn,
// támfal mellett, valamint az elérés és a beszállás szintfeltétele.
// Determinisztikus: falióra nélkül, közvetlen állapottal lépteti a játékot.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
import { VAN } from "../src/van.js";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT, PROP_FOOTPRINT } = await import("../src/layout.js");
const { groundH, levelAt, rampAt } = await import("../src/terrain.js");
const { moveTo, reach, terrainAllows } = await import("../src/loop.js");
const { updateVehicle, vehicle } = await import("../src/vehicle.js");
const { setupKeyboard } = await import("../src/keyboard.js");

// Új település, járókelők nélkül, a szerelő vagy a kocsi `at`-ban.
function stage(at, heading, ride) {
  town.fresh(8);
  Object.assign(G, {
    view: "play",
    mode: 2,
    people: [],
    start: null,
    ride,
    angle: heading,
    vehicleSpeed: 0,
    me: { ...at },
  });
  G.van = ride ? { ...at, a: heading } : { x: 1.7, y: 12.2, a: -Math.PI / 2 };
  // a véletlen fasor itt nem számít (a fák ütközését a vancollide.test védi)
  G.g.trees = [];
}
// `frames` képkockán át egyenesen halad (`step` lépésközzel) a mostani irányban.
function go(frames, step = 0.02) {
  for (let i = 0; i < frames; i++) {
    const prev = G.angle;
    moveTo(
      {
        x: G.me.x + step * Math.cos(G.angle),
        y: G.me.y + step * Math.sin(G.angle),
      },
      prev,
    );
    if (G.ride) Object.assign(G.van, G.me, { a: G.angle });
  }
  return { ...G.me };
}
const probes = () =>
  // a furgon orra és fara (a kisebb furgonhoz igazodik)
  [VAN.probe, -VAN.probe].map((d) => ({
    x: G.me.x + d * Math.cos(G.angle),
    y: G.me.y + d * Math.sin(G.angle),
  }));
const ramps = LAYOUT.ramps;
const carRamp = (from) => ramps.find((r) => !r.stairs && r.from == from),
  stairs = (from) => ramps.find((r) => r.stairs && r.from == from),
  midX = (r) => (r.rect[0] + r.rect[2]) / 2,
  NORTH = -Math.PI / 2,
  SOUTH = Math.PI / 2;

test("autó fordulása a támfal mellett: az orra nem kerül át a falon", () => {
  // Az 1-es szinten, a y = −5-ös fal mellett, vele párhuzamosan áll (a
  // téglalap sarkai 0,17-re vannak a faltól).
  const at = { x: 13.5, y: -4.66 };
  stage(at, 0, true);
  // A helyben fordulás a régi iránnyal mért orrot is összeveti az újjal.
  assert.equal(terrainAllows(at, at, true, NORTH, 0), false);
  assert.equal(terrainAllows(at, at, true, 0.3, 0), true);
  // FPS-nyilakkal helyben fordul a fal felé (2,35 rad/s, 60 képkocka/s).
  for (let i = 0; i < 90; i++) {
    const prev = G.angle;
    G.angle -= 2.35 / 60;
    moveTo({ ...G.me }, prev);
    Object.assign(G.van, G.me, { a: G.angle });
    for (const p of probes())
      assert.equal(levelAt(p.x, p.y), 1, "szonda a falon túl: " + G.angle);
  }
  assert.ok(G.angle < -0.3, "a fal felé fordulhat, amíg szabad: " + G.angle);
  assert.ok(G.angle > NORTH + 0.3, "a falba nem fordul: " + G.angle);
  updateVehicle(false);
  assert.ok(
    Math.abs(vehicle.rotation.y) < 1e-9,
    "bólintás: " + vehicle.rotation.y,
  );
  // Menet közben a fal felé kormányozva sem kerül át az orra.
  stage({ x: 6.5, y: -4.75 }, 0, true);
  G.me.x = 12.5;
  Object.assign(G.van, G.me);
  for (let i = 0; i < 60; i++) {
    const prev = G.angle;
    G.angle -= 0.03;
    moveTo(
      {
        x: G.me.x + 0.02 * Math.cos(G.angle),
        y: G.me.y + 0.02 * Math.sin(G.angle),
      },
      prev,
    );
    Object.assign(G.van, G.me, { a: G.angle });
    for (const p of probes()) assert.equal(levelAt(p.x, p.y), 1);
  }
  updateVehicle(false);
  assert.ok(Math.abs(vehicle.rotation.y) < 1e-9);
});

test("régi település: a kocsi helyben szabadon fordul", () => {
  town.freshClassic(8);
  Object.assign(G, { people: [], ride: true, angle: 0, me: { x: 0, y: 0 } });
  for (let i = 0; i < 90; i++) {
    const prev = G.angle;
    G.angle -= 2.35 / 60;
    moveTo({ ...G.me }, prev);
  }
  assert.ok(Math.abs(G.angle + 90 * (2.35 / 60)) < 1e-9);
});

test("rámpákon gyalog és autóval fel és le", () => {
  for (const ride of [false, true])
    for (const from of [2, 1]) {
      const r = carRamp(from),
        x = ride ? midX(r) : midX(r) - 0.4,
        [, y0, , y1] = r.rect;
      // Fel: az alsó (nagyobb y) vég elől észak felé.
      stage({ x, y: y1 + 0.5 }, NORTH, ride);
      assert.equal(levelAt(G.me.x, G.me.y), from - 1);
      let end = go(300);
      assert.equal(levelAt(end.x, end.y), from, `fel ${from} ${ride}`);
      // Le: a felső vég elől dél felé.
      stage({ x, y: y0 - 0.5 }, SOUTH, ride);
      assert.equal(levelAt(G.me.x, G.me.y), from);
      end = go(300);
      assert.equal(levelAt(end.x, end.y), from - 1, `le ${from} ${ride}`);
    }
});

test("lépcsőn gyalog fel és le", () => {
  for (const r of ramps.filter((r) => r.stairs)) {
    const from = r.from,
      x = midX(r),
      [, y0, , y1] = r.rect;
    stage({ x, y: y1 + 0.5 }, NORTH, false);
    assert.equal(levelAt(G.me.x, G.me.y), from - 1);
    let end = go(220);
    assert.equal(levelAt(end.x, end.y), from, "lépcsőn fel " + from);
    stage({ x, y: y0 - 0.5 }, SOUTH, false);
    assert.equal(levelAt(G.me.x, G.me.y), from);
    end = go(220);
    assert.equal(levelAt(end.x, end.y), from - 1, "lépcsőn le " + from);
  }
});

test("a parkolóból két lépcsősor vezet le a lakótelepre", () => {
  const p = LAYOUT.props.find((p) => p.type == "parking"),
    [hu, hv] = PROP_FOOTPRINT.parking,
    from = ramps.filter(
      (r) =>
        r.stairs &&
        Math.abs(r.rect[1] - p.y - hv) < 0.1 &&
        r.rect[0] >= p.x - hu &&
        r.rect[2] <= p.x + hu,
    );
  assert.equal(from.length, 2);
  for (const r of from) {
    // a parkoló járósávjától egyenesen lefelé, parkoló autóba nem ütközve
    stage({ x: midX(r), y: p.y }, SOUTH, false);
    assert.equal(levelAt(go(260).x, G.me.y), 0);
  }
  // a két lépcső között továbbra is a támfal állít meg
  stage({ x: 8.5, y: 3.5 }, SOUTH, false);
  assert.equal(levelAt(go(100).x, G.me.y), 1);
  // régi mentés: a lépcső helyén álló fa betöltéskor eltűnik, a távoli marad
  G.g.trees = from
    .map((r) => [midX(r), 4.5, 0.8, 0])
    .concat([[13.6, 5.4, 0.8, 0]]);
  town.upgradeTrees();
  assert.deepEqual(G.g.trees, [[13.6, 5.4, 0.8, 0]]);
});

test("a bevásárlóközpont mellett lépcső vezet fel a kertvárosba", () => {
  const mall = LAYOUT.props.find((p) => p.type == "mall"),
    r = ramps.find(
      (r) =>
        r.stairs && r.from == 2 && r.rect[0] > mall.x + PROP_FOOTPRINT.mall[0],
    );
  assert.ok(r);
  // a pláza előtti járdától az utcáig, egyenesen
  stage({ x: midX(r), y: -2.4 }, NORTH, false);
  const end = go(260);
  assert.equal(levelAt(end.x, end.y), 2);
  assert.ok(end.y < -7, "a felső utcáig elér: " + end.y);
  // közvetlenül mellette a támfal megállít
  stage({ x: 13.7, y: -4 }, NORTH, false);
  assert.equal(levelAt(go(100).x, G.me.y), 1);
});

test("autó lépcsőn nem megy fel és le, de a lépcső felé elindul", () => {
  for (const from of [2, 1]) {
    const r = stairs(from),
      x = midX(r),
      [, y0, , y1] = r.rect;
    for (const [y, heading, level] of [
      [y1 + 1, NORTH, from - 1],
      [y0 - 1, SOUTH, from],
    ]) {
      stage({ x, y }, heading, true);
      const end = go(150);
      assert.ok(Math.abs(end.y - y) > 0.3, `elindul: ${from} ${y} → ${end.y}`);
      assert.equal(levelAt(end.x, end.y), level);
      assert.equal(rampAt(end.x, end.y), undefined);
      for (const p of probes()) assert.ok(!rampAt(p.x, p.y)?.stairs);
    }
  }
});

test("támfal fölötti ház alulról nem érhető el, azonos szintről igen", () => {
  town.fresh(8);
  // Sávbeli ház a felső teraszon, hátával az y = −5-ös falnak.
  const i = LAYOUT.lots.findIndex((l) => l.y == -6.01 && l.x == 12.4),
    lot = LAYOUT.lots[i],
    n = { t: "H", lot: i, x: lot.x, y: lot.y };
  G.me = { x: lot.x, y: -4.9 };
  assert.equal(levelAt(G.me.x, G.me.y), 1);
  // a ház hátsó fala közel van, mégsem érhető el: más szinten áll
  assert.ok(town.lotDistance(i, G.me.x, G.me.y) < 0.4, "a fal mögött közel");
  assert.equal(reach(n), Infinity, "alulról: " + reach(n));
  // A ház előtt, a felső teraszon elérhető.
  const a = town.lotFacing(i),
    d = 0.95;
  G.me = { x: lot.x + d * Math.cos(a), y: lot.y + d * Math.sin(a) };
  assert.equal(levelAt(G.me.x, G.me.y), 2);
  assert.ok(reach(n) < 0.77, "elölről: " + reach(n));
  // Régi településen a távolság marad.
  town.freshClassic(8);
  G.me = { x: 0, y: 0 };
  assert.equal(reach({ t: "H", lot: 3, x: 0.3, y: 0.4 }), 0.5);
});

test("beszállás: a rámpán igen, támfalon és rámpaoldalon át nem", () => {
  setupKeyboard();
  const press = () =>
    window.onkeydown({
      key: "f",
      repeat: false,
      ctrlKey: false,
      preventDefault() {},
    });
  const r = carRamp(2),
    x = midX(r);
  const cases = [
    // Mindketten a rámpán, a beszállási távolságon belül, eltérő szinten.
    [{ x, y: -4.4 }, { x, y: -4.4 - VAN.board + 0.04 }, true],
    // Támfal: a kocsi fent, a szerelő alatta.
    [{ x: 13.5, y: -4.75 }, { x: 13.5, y: -5.4 }, false],
    // A rámpa széle: a szerelő a rámpán, a kocsi mellette az 1-es szinten.
    [{ x: r.rect[0] + 0.1, y: -4.9 }, { x: r.rect[0] - 0.6, y: -4.9 }, false],
  ];
  for (const [me, van, ok] of cases) {
    stage(me, 0, false);
    G.van = { ...van, a: NORTH };
    assert.ok(Math.abs(groundH(me.x, me.y) - groundH(van.x, van.y)) > 0.1);
    press();
    assert.equal(G.ride, ok, JSON.stringify([me, van]));
  }
});

test("gyalog ferdén a támfalnak: a fal mentén csúszik, nem akad el", () => {
  // Az 1-es szinten a y = −5-ös fal mellett, ferdén a fal felé (észak-kelet).
  stage({ x: 13.0, y: -4.85 }, NORTH + 0.6, false);
  const start = { ...G.me };
  go(60);
  assert.equal(levelAt(G.me.x, G.me.y), 1, "a fal innenső oldalán marad");
  assert.ok(
    G.me.x - start.x > 0.3,
    "a fal mentén halad: " + (G.me.x - start.x),
  );
});

test("gyalog szemből a támfalnak: megáll, nem sodródik oldalra", () => {
  stage({ x: 13.0, y: -4.85 }, NORTH, false);
  const start = { ...G.me };
  go(60);
  assert.equal(levelAt(G.me.x, G.me.y), 1);
  assert.ok(
    Math.abs(G.me.x - start.x) < 0.01,
    "oldalra: " + (G.me.x - start.x),
  );
});

test("gyalog egy ház pontjának kissé oldalról: megkerüli", () => {
  town.freshClassic(8);
  const h = G.g.nodes.find((n) => n.t == "H");
  Object.assign(G, {
    view: "play",
    mode: 2,
    people: [],
    start: null,
    ride: false,
    angle: 0,
    me: { x: h.x - 0.6, y: h.y + 0.12 },
  });
  let closest = Infinity;
  for (let i = 0; i < 80; i++) {
    const prev = G.angle;
    moveTo(
      {
        x: G.me.x + 0.02 * Math.cos(G.angle),
        y: G.me.y + 0.02 * Math.sin(G.angle),
      },
      prev,
    );
    closest = Math.min(closest, Math.hypot(G.me.x - h.x, G.me.y - h.y));
  }
  assert.ok(G.me.x > h.x + 0.1, "túljutott rajta: " + (G.me.x - h.x));
  assert.ok(closest > 0.39, "nem ment bele: " + closest);
});

test("épületek a falaik mentén járhatók körbe, nem egy nagy befoglaló téglalap mentén", () => {
  town.fresh(8);
  // a falak (lábazattal) félméretei a rajzolási irányban: u az út felé
  const walls = { house: [0.73, 0.83], flat: [0.77, 1.02], panel: [0.5, 2.32] };
  for (const kind of ["house", "flat", "panel"]) {
    const i = LAYOUT.lots.findIndex((l) => l.kind == kind),
      lot = LAYOUT.lots[i],
      a = town.lotFacing(i),
      [wu, wv] = walls[kind],
      at = (du, dv) => [
        lot.x + du * Math.cos(a) - dv * Math.sin(a),
        lot.y + du * Math.sin(a) + dv * Math.cos(a),
      ];
    // oldalt és hátul a fal mellett 0,15-re szabad
    assert.ok(town.solidDistance(...at(0, wv + 0.15)) > 0.1, kind + " oldalt");
    assert.ok(
      town.solidDistance(...at(-(wu + 0.15), 0)) > 0.1,
      kind + " hátul",
    );
    // a falon belül tömör
    assert.ok(town.solidDistance(...at(0, wv - 0.05)) < 0, kind + " belül");
  }
});
