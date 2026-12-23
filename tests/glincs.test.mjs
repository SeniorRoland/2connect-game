// Glincs Titkos Akciója: a bontás sorrendje, az észlelés és a körözés szabályai, a rendőrök
// útkeresése, és hogy az eredeti pálya, a mentés és az eredmények érintetlenek.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";

installDom();
const store = new Map();
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => void store.set(k, String(v)),
  get field3() {
    return store.get("field3");
  },
  set field3(v) {
    store.set("field3", String(v));
  },
};
globalThis.fetch = async () => ({ ok: false, status: 404 });
console.warn = () => {};
const { G, ui } = await import("../src/state.js");
const town = await import("../src/town.js");
const planner = await import("../src/planner.js");
const network = await import("../src/network.js");
const start = await import("../src/start.js");
const runtime = await import("../src/runtime.js");
const savefile = await import("../src/savefile.js");
const D = await import("../src/dismantle.js");
const W = await import("../src/wanted.js");
const T = await import("../src/disguise.js");
const nav = await import("../src/nav.js");
const police = await import("../src/police.js");
const H = await import("../src/glincs.js");
const { touchButtons } = await import("../src/touch.js");
const { helpEntries, touchEntries } = await import("../src/help.js");
const { vehicleStep } = await import("../src/vehicle-physics.js");
const { walkTarget } = await import("../src/movement.js");

function ready(level = "easy") {
  G.heist = null;
  town.freshLevel(level);
  planner.applyPlan(G.g, planner.ensurePlan(G.g).plan);
  network.trace();
  G.g.recorded = true;
  G.view = "play";
  ui.hidden = true;
  G.soundEvents = [];
  G.traffic = [];
  G.people = [];
}
const node = (id) => G.g.nodes.find((n) => n.id == id);

test("bontás: a kábel előtt a kötései, a doboz csak az összes kábel után", () => {
  ready();
  const g = structuredClone(G.g),
    at = (id) => g.nodes.find((n) => n.id == id),
    drop = g.edges.find((e) => at(e.b).t == "H"),
    house = at(drop.b),
    pole = at(drop.a);
  // a háznál a kábel még nem vihető: a túlsó végén kötve van
  const no = D.nodeTask(g, house);
  assert.equal(no.kind, undefined);
  assert.match(no.why, new RegExp("K" + drop.id + ".*" + pole.id));
  assert.equal(D.dismantle(g, house), false);
  assert.ok(g.edges.includes(drop), "az elutasított bontás nem változtat");
  // a KP-nál sem: onnan továbbmegy kábel
  assert.match(D.nodeTask(g, at("KP")).why, /továbbmegy/);
  // az oszlopnál előbb kötés, aztán kábel
  const first = D.nodeTask(g, pole);
  assert.equal(first.kind, "splice");
  assert.ok(first.count > 0);
  assert.equal(D.dismantle(g, pole), null);
  const cable = g.edges.find((e) => e.id == first.edge);
  assert.equal(D.splicesAt(pole, cable).length, 0);
  // a kötés nélküli kábel már a háznál is levehető, a ház doboza vele megy
  const far = at(cable.b);
  assert.equal(D.nodeTask(g, far).kind, "cable");
  assert.equal(D.dismantle(g, far).kind, "cable");
  assert.equal(g.edges.includes(cable), false);
  assert.equal(far.box, false);
  // doboz: kábel mellett tiltott
  const lone = {
    ...at("KP"),
    id: "O99",
    t: "O",
    box: true,
    links: [],
    sp: [2],
  };
  g.nodes.push(lone);
  assert.match(D.nodeTask(g, lone).why, /összes kábel/);
  assert.equal(D.dismantle(g, lone), false);
  g.edges = [];
  assert.deepEqual(D.dismantle(g, lone).splitters, [2]);
  assert.equal(lone.box, false);
  assert.match(D.nodeTask(g, lone).why, /nincs mit/);
});

test("bontás: minden szint végigbontható, és minden darab meglesz", () => {
  for (const level of ["easy", "normal", "hard"]) {
    ready(level);
    const g = structuredClone(G.g),
      total = D.itemsLeft(g);
    let items = 0,
      boxAt = null;
    for (let k = 0; k < 2000 && D.itemsLeft(g); k++) {
      const n = g.nodes.find((n) => D.nodeTask(g, n).kind);
      assert.ok(n, level + ": elakadt");
      const item = D.dismantle(g, n);
      if (item?.kind == "box") boxAt ??= g.edges.length;
      if (item) items++;
    }
    assert.equal(items, total);
    assert.equal(boxAt, 0, "a dobozok a kábelek után");
  }
});

test("bontás: régi mentés körbe érő kábelei sem akasztják meg", () => {
  const g = {
    nodes: ["O1", "O2"].map((id) => ({ id, t: "O", links: [], box: false })),
    edges: [
      { id: 1, a: "O1", b: "O2", k: 0 },
      { id: 2, a: "O2", b: "O1", k: 0 },
    ],
  };
  assert.ok(D.dismantle(g, g.nodes[0]));
  assert.ok(D.dismantle(g, g.nodes[0]));
  assert.equal(g.edges.length, 0);
});

test("munkaidő: a kötések számával nő", () => {
  assert.equal(D.workTime({ kind: "splice", count: 4 }), 1.6);
  assert.equal(D.workTime({ kind: "cable" }), 2);
  assert.equal(D.workTime({ kind: "box" }), 3);
});

const eye = (kind = "cop") => ({ kind, x: 0, y: 0, a: 0 });
test("látás: hatótáv, látószög, guggolás, takarás", () => {
  const at = (m, a = 0, crouch = false) => ({
    x: W.units(m) * Math.cos(a),
    y: W.units(m) * Math.sin(a),
    crouch,
  });
  assert.ok(W.sees(eye(), at(21)) != null);
  assert.equal(W.sees(eye(), at(23)), null);
  assert.ok(W.sees(eye("car"), at(26)) != null);
  assert.equal(W.sees(eye("car"), at(28)), null);
  assert.ok(W.sees(eye(), at(10, 0.8)) != null, "46° még a látószögben");
  assert.equal(W.sees(eye(), at(10, 1)), null, "57° már nem");
  assert.equal(W.sees(eye(), at(10, Math.PI)), null, "mögötte nem lát");
  assert.ok(W.sees(eye(), at(10, 0, true)) != null);
  assert.equal(
    W.sees(eye(), at(12, 0, true)),
    null,
    "guggolva fele olyan messze",
  );
  assert.equal(
    W.sees(eye(), at(10), () => false),
    null,
    "takarásban",
  );
});

test("kutya: futásra messzebbről, guggolásra alig ugat", () => {
  const m = (v) => W.units(v);
  assert.ok(W.dogHears(m(13), "run"));
  assert.ok(!W.dogHears(m(15), "run"));
  assert.ok(W.dogHears(m(5), "walk"));
  assert.ok(!W.dogHears(m(7), "walk"));
  assert.ok(W.dogHears(m(2), "crouch"));
  assert.ok(!W.dogHears(m(4), "crouch"));
});

const here = { x: 0, y: 0 },
  run = (w, seconds, look, p = here) => {
    const events = [];
    for (let t = 0; t < seconds - 1e-9; t += 0.05) {
      const e = W.stepWanted(w, 0.05, look, p);
      if (e) events.push(e);
    }
    return events;
  };
test("észlelés: közelről 0,6 s, a látótáv szélén 1,5 s", () => {
  let w = W.freshWanted();
  assert.deepEqual(run(w, 0.5, 0), []);
  assert.deepEqual(run(w, 0.2, 0), ["spotted"]);
  w = W.freshWanted();
  assert.deepEqual(run(w, 1.4, 1), []);
  assert.deepEqual(run(w, 0.2, 1), ["spotted"]);
  // rövid felbukkanás nem elég, takarásban ürül
  w = W.freshWanted();
  run(w, 0.4, 0);
  run(w, 2, null);
  assert.equal(w.notice, 0);
  assert.equal(w.spotted, 0);
});

test("körözés: a kék kör nő, a lecsengés lassul, és csak a körön kívül halad", () => {
  const w = W.freshWanted(),
    out = { x: 40, y: 0 };
  let zone = 0,
    cool = 0;
  for (let n = 1; n <= 6; n++) {
    assert.deepEqual(run(w, 0.7, 0), ["spotted"]);
    const stars = Math.min(5, n);
    assert.equal(w.stars, stars);
    assert.ok(Math.abs(w.zone.r - W.units(W.STARS[stars].zone)) < 1e-9);
    if (n < 6) {
      assert.ok(w.zone.r > zone && w.cool > cool);
      [zone, cool] = [w.zone.r, w.cool];
    }
    // folyamatos látás nem új észlelés
    assert.deepEqual(run(w, 5, 0.5), []);
    assert.equal(w.spotted, n);
    // a körön belül nem cseng le
    assert.deepEqual(run(w, 200, null), []);
    assert.equal(w.stars, stars);
    // kívül igen, de a szintnek megfelelő idő alatt
    assert.deepEqual(run(w, W.STARS[stars].cool - 0.5, null, out), []);
    assert.deepEqual(run(w, 1, null, out), ["cleared"]);
    assert.equal(w.zone, null);
  }
  assert.equal(W.STARS[5].zone, 100, "a legmagasabb szinten 100 m");
});

test("körözés: keresés közben újra észrevéve magasabb szint", () => {
  const w = W.freshWanted();
  run(w, 0.7, 0);
  // 2 másodpercre eltűnt: még ugyanaz az üldözés
  run(w, 2, null);
  assert.deepEqual(run(w, 0.5, 0), []);
  assert.equal(w.stars, 1);
  run(w, 4, null);
  assert.deepEqual(run(w, 0.7, 0), ["spotted"]);
  assert.equal(w.stars, 2);
});

test("a Glincs futva gyorsabb a gyalogos rendőrnél és a szerelőnél", () => {
  assert.ok(H.SPEED.run > police.PACE.chase * 2);
  assert.ok(H.SPEED.run > police.PACE.carChase * 1.5, "a járőrautónál is");
  assert.ok(H.SPEED.van > H.SPEED.run, "az autója a leggyorsabb");
  // a szerelő furgonja változatlan, a Glincsé eléri a saját végsebességét
  const drive = (top) => {
    let v = 0;
    for (let i = 0; i < 200; i++) v = vehicleStep(v, 0, 1, 0, 0.02, top).speed;
    return v;
  };
  assert.equal(drive(), 1.35);
  assert.equal(drive(H.SPEED.van), H.SPEED.van);
  assert.ok(H.SPEED.run > walkTarget({ shift: true }));
});

test("útkeresés: támfalon és házon át nem vezet, a pályán minden elérhető", () => {
  ready();
  const grid = nav.buildGrid();
  assert.ok(grid.cells.length > 5000, "cellák: " + grid.cells.length);
  // felső és alsó szint között is van út (rámpán, lépcsőn)
  const path = grid.path({ x: -6, y: -8 }, { x: 3, y: 13 });
  assert.ok(path.length > 20);
  for (const p of path) assert.ok(nav.walkable(p.x, p.y));
  const lot = nav.clearSight(
    { x: -2.6, y: 0.3 },
    { x: -2.6, y: 3.3 }, // a templom két oldalán
  );
  assert.equal(lot, false, "a templom takar");
  assert.equal(
    nav.clearSight({ x: -5, y: 0.4 }, { x: -7, y: 0.4 }),
    true,
    "a téren átlátni",
  );
  assert.equal(
    nav.clearSight({ x: 0.7, y: 4.8 }, { x: 0.7, y: 2.6 }),
    false,
    "a támfal takarja a felső szintet",
  );
  const net = nav.buildRoads();
  for (let k = 0; k < 20; k++)
    assert.ok(
      net.path(0, Math.floor((k / 20) * net.points.length)),
      "minden út elérhető",
    );
});

test("rendőrök és járőrautók: járható helyen maradnak, üldözéskor közelednek", () => {
  ready();
  assert.ok(H.startHeist());
  const h = G.heist,
    p = { x: 3.2, y: 13.9 };
  assert.equal(h.cops.length, 2);
  assert.equal(h.cars.length, 1);
  G.van = { x: 14, y: 14, a: 0 };
  const inside = () => {
    for (const c of h.cops)
      assert.ok(
        town.solidDistance(c.x, c.y) > 0,
        "épületben: " + c.x + "," + c.y,
      );
    for (const c of h.cars)
      assert.ok(town.solidDistance(c.x, c.y) > 0, "autó épületben");
  };
  for (let t = 0; t < 600; t++) {
    police.stepCops(h, 0.05);
    police.stepCars(h, 0.05, p);
    inside();
  }
  // üldözés: a zóna közepéhez érnek
  Object.assign(h.wanted, {
    stars: 1,
    lost: 0,
    zone: { ...p, r: W.units(40) },
  });
  for (let t = 0; t < 1600; t++) {
    police.stepCops(h, 0.05);
    police.stepCars(h, 0.05, p);
    inside();
  }
  for (const c of h.cops)
    assert.ok(Math.hypot(c.x - p.x, c.y - p.y) < 0.3, "nem ért oda");
  assert.ok(
    Math.hypot(h.cars[0].x - p.x, h.cars[0].y - p.y) < 2.2,
    "az autó messze maradt: " + JSON.stringify([h.cars[0].x, h.cars[0].y]),
  );
  // az ugatás csak a közeli járőröket hívja
  Object.assign(h.wanted, { stars: 0, zone: null, lost: Infinity });
  Object.assign(h.cops[0], { x: 0, y: 0, call: null });
  Object.assign(h.cops[1], { x: 12, y: 0, call: null });
  police.callCops(h, { x: 1, y: 0 }, W.DOG.call);
  assert.ok(h.cops[0].call);
  assert.equal(h.cops[1].call, null);
  H.stopHeist();
});

test("indítás: csak kész, hibátlan pályán", () => {
  ready();
  assert.equal(H.canHeist(), true);
  const e = G.g.edges.find((e) => node(e.b).t == "H");
  e.bad = true;
  network.trace();
  assert.equal(H.canHeist(), false, "sötét háznál nem");
  assert.equal(H.startHeist(), false);
  assert.equal(G.heist, null);
  e.bad = false;
  network.trace();
  G.g.ticket = { house: e.b };
  assert.equal(H.canHeist(), false, "nyitott hibajeggyel nem");
  delete G.g.ticket;
  town.freshLevel("easy");
  network.trace();
  assert.equal(H.canHeist(), false, "félkész pályán nem");
});

// Végigjátssza a bontást: a Glincs ott áll, ahol kell, és nyomva tartja az E-t.
function playThrough() {
  const h = G.heist;
  h.cops = [];
  h.cars = [];
  const still = () => {
    h.cops = [];
    h.cars = [];
    H.stepHeist(0.05);
  };
  G.keys = { e: true };
  G.mode = 2;
  for (let k = 0; k < 40000 && G.heist; k++) {
    const n = G.g.nodes.find((n) => D.nodeTask(G.g, n).kind);
    if (h.sack.length == H.SACK || (h.sack.length && !n)) {
      const a = G.van.a;
      G.near = null;
      G.me = { x: G.van.x - 0.6 * Math.cos(a), y: G.van.y - 0.6 * Math.sin(a) };
    } else if (n) {
      G.near = n;
      G.me = { x: n.x, y: n.y };
    }
    still();
  }
}
test("a mód másolaton fut: pálya, mentés, XP és eredmények sértetlenek", () => {
  store.clear();
  ready();
  Object.assign(G, { me: { x: 1, y: 2 }, angle: 0.5, hand: "Doboz", mode: 1 });
  runtime.save();
  const original = G.g,
    before = JSON.stringify(G.g),
    saved = store.get("field3");
  start.writeResults([{ date: "2026-01-01", percent: 90 }]);
  const results = store.get("2connect.eredmenyek");
  let event = null;
  G.onHeist = (kind, r) => (event = [kind, r]);
  assert.ok(H.startHeist());
  assert.notEqual(G.g, original);
  assert.equal(H.startHeist(), false, "kétszer nem indul");
  // bontás közben sem íródik a mentés, és a fájlba mentés is az eredeti
  G.near = G.g.nodes.find((n) => D.nodeTask(G.g, n).kind);
  D.dismantle(G.g, G.near);
  runtime.save();
  assert.equal(store.get("field3"), saved);
  const file = savefile.parseFile(savefile.exportJson());
  assert.equal(file.save.g.edges.length, original.edges.length);
  assert.equal(JSON.stringify(original), before);
  playThrough();
  assert.equal(event?.[0], "won");
  assert.equal(G.heist, null);
  assert.equal(G.g, original);
  assert.deepEqual(
    [G.me, G.angle, G.hand, G.mode],
    [{ x: 1, y: 2 }, 0.5, "Doboz", 1],
  );
  assert.equal(JSON.stringify(G.g), before);
  assert.equal(store.get("2connect.eredmenyek"), results);
  assert.deepEqual(JSON.parse(store.get("field3")).g, JSON.parse(before));
  const best = H.readHeists();
  assert.equal(best.length, 1);
  assert.equal(best[0].level, "easy");
  assert.ok(best[0].ms > 0);
  H.startHeist();
  H.stopHeist();
  assert.equal(JSON.stringify(G.g), before, "feladás után is");
  assert.equal(H.readHeists().length, 1, "a feladás nem eredmény");
});

test("zsák: telve több tárgy nem fér bele, az autónál ürül", () => {
  ready();
  H.startHeist();
  const h = G.heist;
  G.mode = 2;
  G.van = { x: 14, y: 14, a: 0 };
  h.sack = [{}, {}, {}];
  const n = G.g.nodes.find((n) => D.nodeTask(G.g, n).kind == "splice");
  G.near = n;
  G.me = { x: n.x, y: n.y };
  assert.equal(H.heistTask().kind, "splice", "kötést teli zsákkal is bont");
  // amíg kötés jön sorra, bontja; a kábelt teli zsákkal már nem viszi
  while (D.nodeTask(G.g, G.near).kind != "cable")
    D.dismantle(
      G.g,
      (G.near = G.g.nodes.find((n) => D.nodeTask(G.g, n).kind == "splice")),
    );
  assert.match(H.heistTask().why, /Tele a zsák/);
  G.near = null;
  assert.equal(H.heistTask(), null, "az autótól távol nem ürít");
  G.me = { x: 14 - 0.6, y: 14 };
  assert.equal(H.heistTask().kind, "unload");
  G.ride = true;
  assert.equal(H.heistTask(), null, "autóból nem dolgozik");
  H.stopHeist();
});

test("munka: csak nyomva tartva, állva halad", () => {
  ready();
  H.startHeist();
  const h = G.heist,
    n = G.g.nodes.find((n) => D.nodeTask(G.g, n).kind == "splice"),
    edge = D.nodeTask(G.g, n).edge;
  G.near = n;
  G.me = { x: n.x, y: n.y };
  h.cops = h.cars = [];
  const step = () => {
    h.cops = [];
    h.cars = [];
    H.stepHeist(0.05);
  };
  G.keys = {};
  step();
  step();
  assert.equal(h.work, null);
  G.keys = { e: true };
  step();
  step();
  assert.ok(h.work.t > 0);
  G.me = { x: n.x + 0.1, y: n.y };
  step();
  assert.equal(h.work, null, "elmozdulva megszakad");
  G.keys = {};
  step();
  assert.ok(D.splicesAt(n, { id: edge }).length);
  H.stopHeist();
});

test("elkapás: büntetés, a zsák ott marad, a harmadik a vége", () => {
  store.delete(H.RESULTS_KEY);
  ready();
  const original = G.g;
  let event = null;
  G.onHeist = (kind, r) => (event = [kind, r]);
  H.startHeist();
  const h = G.heist;
  const caught = () => {
    G.near = null;
    G.keys = {};
    G.me = { x: 3.4, y: 11 };
    G.ride = false;
    Object.assign(h.wanted, {
      stars: 1,
      lost: 0,
      spotted: 2,
      cool: 10,
      zone: { ...G.me, r: 5 },
    });
    h.cops[0].x = G.me.x + 0.15;
    h.cops[0].y = G.me.y;
    for (let i = 0; i < 40 && !event; i++) H.stepHeist(0.02);
  };
  h.sack = [{ kind: "cable" }, { kind: "cable" }];
  caught();
  assert.deepEqual([event[0], event[1].left], ["caught", 2]);
  assert.equal(h.penalty, 60000);
  assert.equal(h.sack.length, 0);
  assert.equal(h.piles[0].items.length, 2);
  assert.equal(h.wanted.stars, 0);
  assert.equal(h.wanted.spotted, 2, "az észlelések megmaradnak");
  assert.ok(h.cops.every((c) => Math.hypot(c.x - G.me.x, c.y - G.me.y) > 3));
  // felvehető, és addig nincs győzelem
  G.g.edges = [];
  for (const n of G.g.nodes) n.box = false;
  assert.equal(H.heistDone(h), false);
  G.me = { ...h.piles[0] };
  assert.equal(H.heistTask().kind, "pick");
  event = null;
  caught();
  event = null;
  caught();
  assert.equal(event[0], "lost");
  assert.equal(G.heist, null);
  assert.equal(G.g, original);
  assert.deepEqual(H.readHeists(), [], "a vereség nem eredmény");
});

test("elkapás: körözés nélkül és mozgó autóban nem", () => {
  ready();
  let event = null;
  G.onHeist = (kind) => (event = kind);
  H.startHeist();
  const h = G.heist,
    step = () => {
      for (let i = 0; i < 25; i++) {
        // háttal áll, így nem is látja
        Object.assign(h.cops[0], { x: G.van.x + 0.4, y: G.van.y, a: 0 });
        H.stepHeist(0.02);
      }
    };
  G.van = { x: 3.2, y: 13.1, a: -Math.PI / 2 };
  G.me = { x: 3.2, y: 13.1 };
  G.ride = true;
  G.vehicleSpeed = 1;
  Object.assign(h.wanted, {
    stars: 1,
    lost: 0,
    zone: { ...G.me, r: 5 },
    cool: 9,
  });
  step();
  assert.equal(event, null);
  G.vehicleSpeed = 0;
  Object.assign(h.wanted, { stars: 0, zone: null, lost: Infinity });
  step();
  assert.equal(event, null);
  H.stopHeist();
});

test("eredmények: a mód régi nevén tároltak is megmaradnak", () => {
  store.clear();
  store.set("2connect.gta7", JSON.stringify([{ ms: 5, level: "easy" }]));
  assert.equal(H.readHeists().length, 1);
  store.set(H.RESULTS_KEY, "[]");
  assert.equal(H.readHeists().length, 0, "az új tár az elsődleges");
  store.clear();
});
test("eredmények: nehézségenként a tíz legjobb, sérült tárnál üres", () => {
  let list = [];
  for (let i = 0; i < 12; i++)
    list = H.addHeist(list, { level: "easy", ms: 1000 * (20 - i), spotted: 0 });
  list = H.addHeist(list, { level: "hard", ms: 99999, spotted: 1 });
  assert.equal(list.filter((r) => r.level == "easy").length, 10);
  assert.equal(list.find((r) => r.level == "easy").ms, 9000);
  assert.equal(list.filter((r) => r.level == "hard").length, 1);
  assert.deepEqual(H.readHeists({ getItem: () => "{rossz" }), []);
  assert.deepEqual(H.readHeists({ getItem: () => '[1,null,{"ms":5}]' }), [
    { ms: 5 },
  ]);
});

test("régi mentések: a kész régi pálya is indítható, és változatlanul visszajön", () => {
  for (const [name, build] of [
    [
      "field3-noplan",
      () =>
        JSON.parse(
          readFileSync(
            new URL("./fixtures/field3-noplan.json", import.meta.url),
          ),
        ),
    ],
    [
      "klasszikus",
      () => {
        G.heist = null;
        town.freshClassic(8);
        return { ...JSON.parse(JSON.stringify(runtime.saveData())) };
      },
    ],
  ]) {
    const raw = build();
    assert.ok(start.loadSaved(JSON.stringify(raw)), name + ": betölt");
    planner.applyPlan(G.g, planner.ensurePlan(G.g).plan);
    network.trace();
    // kész pályaként elmentve és újra betöltve
    assert.ok(start.loadSaved(JSON.stringify(runtime.saveData())));
    G.view = "play";
    ui.hidden = true;
    G.people = [];
    G.traffic = [];
    G.soundEvents = [];
    G.start = null;
    runtime.save();
    const before = store.get("field3");
    let event = null;
    G.onHeist = (kind) => (event = kind);
    assert.ok(H.canHeist(), name + ": indítható");
    assert.ok(H.startHeist());
    for (let i = 0; i < 100; i++) H.stepHeist(0.05);
    if (!G.heist) assert.fail(name + ": magától véget ért");
    playThrough();
    assert.equal(event, "won", name);
    assert.equal(store.get("field3"), before, name + ": a mentés azonos");
  }
});

// ------------------------------------------------------- karácsonyfa-alak
test("fa alak: 15 másodpercig tart, 30 alatt töltődik fel", () => {
  const t = T.freshTree(),
    run = (s) => {
      let out = 0;
      for (let i = 0; i < Math.round(s * 20); i++) out += T.stepTree(t, 0.05);
      return out;
    };
  assert.ok(T.switchTree(t));
  assert.equal(run(14.5), 0);
  assert.equal(t.on, true);
  assert.equal(run(1), 1, "elfogyva egyszer jelez");
  assert.equal(t.on, false, "magától visszaváltozik");
  assert.equal(T.switchTree(t), false, "üres erővel nem megy");
  assert.equal(t.on, false);
  run(28);
  assert.ok(t.left > 0.9 && t.left < 1);
  run(2);
  assert.equal(t.left, 1);
  // bármikor vissza, a maradék megmarad
  T.switchTree(t);
  run(5);
  assert.ok(T.switchTree(t));
  assert.equal(t.on, false);
  assert.ok(Math.abs(t.left - 2 / 3) < 0.01);
});
test("fa alak: csak mozdulatlanul, látás és üldözés nélkül rejt", () => {
  const free = { moved: false, seen: false, chased: false },
    on = { on: true };
  assert.equal(T.disguised(on, free), true);
  assert.equal(T.disguised({ on: false }, free), false);
  for (const k of ["moved", "seen", "chased"])
    assert.equal(T.disguised(on, { ...free, [k]: true }), false, k);
});
// Egy rendőr 8 méterre, a Glincs felé fordulva; `dog`: egy kutya 1 méterre.
function watched(dog = false) {
  ready();
  H.startHeist();
  const h = G.heist;
  G.near = null;
  G.keys = {};
  G.me = { x: 3.4, y: 11 };
  h.cars = [];
  if (dog)
    G.people = [{ dog: true, x: G.me.x + 0.15, y: G.me.y, dir: 1, heading: 0 }];
  const step = (n = 1, dx = 0) => {
    for (let i = 0; i < n; i++) {
      h.cars = [];
      const c = h.cops[0];
      h.cops = [c];
      Object.assign(c, {
        x: G.me.x + W.units(8),
        y: G.me.y,
        a: Math.PI,
        path: [],
        pause: 99,
        look: 0,
      });
      G.me = { x: G.me.x + dx, y: G.me.y };
      H.stepHeist(0.05);
    }
  };
  return { h, step };
}
test("fa alak: a mozdulatlan fát nem veszi észre a rendőr, a mozgót igen", () => {
  const { h, step } = watched();
  assert.ok(H.toggleTree());
  step(60);
  assert.equal(h.tree.hid, true);
  assert.equal(h.wanted.notice, 0);
  assert.equal(h.wanted.spotted, 0);
  step(40, 0.01);
  assert.equal(h.wanted.spotted, 1, "mozogva észreveszik");
  H.stopHeist();
});
test("fa alak: ha épp látják vagy üldözik, nem segít; elvesztve igen", () => {
  const { h, step } = watched();
  step(3);
  assert.ok(h.wanted.notice > 0 && !h.wanted.stars, "a jelző még csak telik");
  H.toggleTree();
  step(40);
  assert.equal(h.wanted.stars, 1, "az átváltozást látta");
  assert.equal(h.tree.hid, false);
  // szem elől tévesztve, az üldözés után már fának nézik
  h.cops[0].sight = null;
  h.wanted.lost = W.LOST_AFTER + 1;
  step(20);
  assert.equal(h.tree.hid, true);
  assert.equal(h.wanted.spotted, 1);
  H.stopHeist();
});
test("fa alak: a kutya a mozdulatlan fát nem ugatja meg", () => {
  let { h, step } = watched(true);
  step(1);
  assert.equal(h.barked, 1, "fa alak nélkül ugat");
  H.stopHeist();
  ({ h, step } = watched(true));
  H.toggleTree();
  step(20);
  assert.equal(h.barked, 0);
  step(2, 0.01);
  assert.equal(h.barked, 1, "a sétáló fát megugatja");
  H.stopHeist();
});
test("fa alak: nem bont és nem pakol, beszálláskor és elkapáskor véget ér", () => {
  ready();
  H.startHeist();
  const h = G.heist,
    n = G.g.nodes.find((n) => D.nodeTask(G.g, n).kind == "splice"),
    links = n.links.length;
  G.near = n;
  G.me = { x: n.x, y: n.y };
  assert.ok(H.heistTask().time);
  H.toggleTree();
  assert.equal(H.heistTask().time, undefined);
  assert.match(H.heistTask().why, /Fa alakban/);
  G.keys = { e: true };
  for (let i = 0; i < 100; i++) {
    h.cops = [];
    h.cars = [];
    H.stepHeist(0.05);
  }
  assert.equal(n.links.length, links);
  G.keys = {};
  // guggolni fa alakban nem lehet, az átváltozás felállít
  H.toggleCrouch();
  assert.equal(h.crouch, false);
  H.heistRide();
  assert.equal(h.tree.on, false);
  assert.ok(H.heistTask().time);
  G.ride = true;
  assert.equal(H.toggleTree(), false, "autóban nem");
  G.ride = false;
  h.crouch = true;
  H.toggleTree();
  assert.equal(h.crouch, false);
  H.bust();
  assert.equal(h.tree.on, false);
  H.stopHeist();
  assert.equal(H.toggleTree(), false, "a módon kívül nem");
});

test("morgolódás: követi a helyzetet a módban", () => {
  ready();
  H.startHeist();
  const h = G.heist,
    m = h.mutter;
  assert.equal(m.mood, "start");
  assert.ok(m.text);
  const calm = (s) => {
    for (let i = 0; i < s * 20; i++) {
      h.cops = [];
      h.cars = [];
      H.stepHeist(0.05);
    }
  };
  G.near = null;
  G.keys = {};
  calm(12);
  assert.equal(m.mood, "idle");
  G.ride = true;
  calm(12);
  assert.equal(m.mood, "parked");
  G.ride = false;
  H.toggleTree();
  assert.equal(m.mood, "toTree");
  calm(11);
  assert.equal(m.mood, "tree");
  H.bust();
  assert.equal(m.mood, "caught");
  H.stopHeist();
});

test("érintőgombok: munka és guggolás, építőgombok nélkül", () => {
  const ids = (heist, more = {}) =>
    touchButtons({ view: "play", mode: 1, heist, ...more }).map((b) => b.id);
  assert.deepEqual(ids({ work: "K1", crouch: false }), [
    "work",
    "crouch",
    "tree",
  ]);
  assert.deepEqual(ids({ work: null, tree: true }), ["tree"]);
  assert.deepEqual(ids({ work: null, crouch: true }, { van: true }), [
    "crouch",
    "tree",
    "board",
  ]);
  assert.deepEqual(ids({ work: null }, { ride: true }), ["board"]);
  assert.ok(!ids(null).includes("crouch"), "építéskor nincs guggolás");
});

test("súgó: a módban a bontás billentyűi, a rejtett kódok nélkül", () => {
  const s = { view: "play", mode: 1, heist: true, nearVan: true },
    text = JSON.stringify([helpEntries(s), touchEntries(s)]);
  for (const word of ["guggol", "nyomva", "kék kör", "karácsonyfa"])
    assert.ok(text.includes(word), word);
  assert.ok(!/inventori|gyorsmenü|gtmr2026|dezso/i.test(text));
  assert.ok(
    !JSON.stringify(helpEntries({ view: "play", mode: 1 })).includes("guggol"),
  );
});

test("térkép: ami még áll, zöld; a teendő lila; a leszerelt szürke", async () => {
  const { heistColor, HEIST_COLOR } = await import("../src/glincsui.js"),
    { NODE } = await import("../src/map.js");
  ready();
  H.startHeist();
  assert.equal(
    HEIST_COLOR.later,
    NODE.live,
    "ugyanaz a zöld, mint a kész pályán",
  );
  const wired = (n) => G.g.edges.some((e) => e.a == n.id || e.b == n.id);
  for (const n of G.g.nodes)
    assert.equal(
      heistColor(n),
      D.nodeTask(G.g, n).kind
        ? HEIST_COLOR.now
        : wired(n) || n.box
          ? HEIST_COLOR.later
          : HEIST_COLOR.done,
      n.id,
    );
  assert.equal(heistColor(node("KP")), HEIST_COLOR.later, "a központ zöld");
  const house = G.g.nodes.find((n) => n.t == "H" && wired(n));
  assert.equal(heistColor(house), HEIST_COLOR.later, "a ház zöld");
  G.g.edges = [];
  for (const n of G.g.nodes) n.box = false;
  for (const n of G.g.nodes)
    assert.equal(heistColor(n), HEIST_COLOR.done, n.id);
  H.stopHeist();
});
