// Légkábel-korlát: a légkábel (egyik vége sem akna) hossza szintenként
// korlátos, a föld alatti kábelé nem; a terv, a készlet és a mentés követi.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const planner = await import("../src/planner.js");
const network = await import("../src/network.js");
const equipment = await import("../src/equipment.js");
const { LAYOUT } = await import("../src/layout.js");
const { aerial, fits, metres } = await import("../src/span.js");

const at = (t, x, y = 0) => ({ t, x, y });
const pos = (n, x, y) => Object.assign(n, { x, y });
const LEVELS = ["easy", "normal", "hard"];
const tooLong = (g, edges, span = g.span) => {
  const by = new Map(g.nodes.map((n) => [n.id, n]));
  return edges.filter((e) => !fits(span, by.get(e.a), by.get(e.b)));
};
const allActive = (g) => {
  G.g = g;
  network.trace();
  return g.nodes.every((n) => n.t != "H" || G.active.has(n.id));
};

test("légkábel: egyik vége sem akna", () => {
  for (const [a, b] of ["KO", "OO", "OH"]) assert.ok(aerial(at(a), at(b)));
  for (const [a, b] of ["KA", "OA", "AO", "AA", "AH"])
    assert.ok(!aerial(at(a), at(b)), a + b);
});

test("fits: a korlátig enged, fölötte nem; föld alatt és korlát nélkül mindig", () => {
  assert.ok(fits(6, at("O", 0), at("O", 6)));
  assert.ok(!fits(6, at("O", 0), at("O", 6.01)));
  assert.ok(!fits(6, at("K", 0), at("O", 7)));
  assert.ok(!fits(6, at("O", 0), at("H", 7)));
  for (const [a, b] of ["KA", "OA", "AO", "AA", "AH"])
    assert.ok(fits(6, at(a, 0), at(b, 30)), a + b);
  assert.ok(fits(undefined, at("O", 0), at("O", 30)));
});

test("a szintek korlátja 44 / 33 / 22 méter, és a mentésbe kerül", () => {
  assert.deepEqual(
    LEVELS.map((l) => metres(town.LEVELS[l].span)),
    [44, 33, 22],
  );
  for (const level of LEVELS) {
    town.freshLevel(level);
    assert.equal(G.g.span, town.LEVELS[level].span);
  }
});

test("a terv minden szinten betartja a korlátot, és minden házat ellát", () => {
  for (const level of LEVELS)
    for (let i = 0; i < 12; i++) {
      town.freshLevel(level);
      const g = G.g;
      assert.deepEqual(tooLong(g, g.plan.edges), [], level);
      assert.ok(allActive(planner.buildPlan(g, g.plan)), level);
    }
});

test("minden telek ellátható a legszigorúbb korláttal is", () => {
  const span = town.LEVELS.hard.span;
  for (let lot = 0; lot < LAYOUT.lots.length; lot++) {
    town.fresh(1);
    const g = G.g,
      h = g.nodes.find((n) => n.t == "H");
    pos(h, LAYOUT.lots[lot].x, LAYOUT.lots[lot].y);
    g.span = span;
    const plan = planner.planReference(g);
    assert.deepEqual(tooLong(g, plan.edges), [], "telek " + lot);
    assert.ok(allActive(planner.buildPlan(g, plan)), "telek " + lot);
  }
});

test("oszloplánc: a távoli ház több közbenső oszlopon át kap jelet", () => {
  town.fresh(1);
  const g = G.g,
    k = g.nodes.find((n) => n.t == "K"),
    h = g.nodes.find((n) => n.t == "H"),
    poles = g.nodes.filter((n) => n.t == "O").slice(0, 4);
  pos(k, 0, 0);
  poles.forEach((o, i) => pos(o, 3 * (i + 1), 0));
  pos(h, 14, 0);
  g.nodes = [k, ...poles, h];
  g.span = 4;
  const plan = planner.planReference(g);
  assert.equal(plan.edges.length, 5);
  assert.deepEqual(tooLong(g, plan.edges), []);
  assert.ok(allActive(planner.buildPlan(g, plan)));
});

test("a befejező terv is a korlátot követi: árva oszlop láncon át", () => {
  town.freshLevel("hard");
  const g = planner.buildPlan(G.g, G.g.plan),
    top = g.edges.find((e) => e.a == "KP");
  g.edges = g.edges.filter((e) => e != top);
  G.g = g;
  network.trace();
  const needs = planner.completionNeeds(g);
  assert.ok(needs.cables.reduce((a, b) => a + b, 0) >= 1);
});

// Kábelfektetés az act-tal: KP-tól a megadott pontig, kézben 1×4-es kábel.
function lay(target, x, span = 6) {
  town.freshLevel("normal");
  const g = G.g,
    k = g.nodes.find((n) => n.t == "K"),
    n = g.nodes.find((m) => m.t == target);
  pos(k, 0, 0);
  pos(n, x, 0);
  g.span = span;
  g.edges = [];
  g.carried.cables[1] = 2;
  g.tool = 1;
  G.ride = false;
  G.hand = "Kábel 1×4";
  G.start = null;
  G.near = k;
  equipment.act();
  assert.equal(G.start, k.id);
  G.near = n;
  const label = equipment.actLabel(n);
  equipment.act();
  return { g, k, n, label };
}

test("pozitív: korláton belüli légkábel rögzül", () => {
  const { g, label } = lay("O", 6);
  assert.equal(label, "Kábel rögzítése");
  assert.equal(g.edges.length, 1);
  assert.equal(G.start, null);
});

test("elutasított: túl hosszú légkábel, a kábel megmarad és a húzás folytatható", () => {
  const { g, k, label } = lay("O", 7);
  assert.match(label, /^Túl messze/);
  assert.equal(g.edges.length, 0);
  assert.equal(g.carried.cables[1], 2);
  assert.equal(G.start, k.id);
});

test("pozitív: aknába bármilyen hosszú kábel mehet", () => {
  const { g, label } = lay("A", 25);
  assert.equal(label, "Kábel rögzítése");
  assert.equal(g.edges.length, 1);
});

test("cableReach: húzás közben jelzi az elérhető pontot és a távolságot", () => {
  const { g, k } = lay("O", 7);
  const [a, b] = g.nodes.filter((n) => n.t == "O"),
    pit = g.nodes.find((n) => n.t == "A");
  pos(b, 5, 0);
  pos(pit, 20, 0);
  assert.equal(equipment.cableReach(a).ok, false);
  assert.equal(equipment.cableReach(b).ok, true);
  assert.equal(equipment.cableReach(pit).ok, true);
  assert.equal(equipment.cableReach(k), null, "a kezdőpont nem cél");
  G.start = null;
  assert.equal(equipment.cableReach(b), null, "húzás nélkül nincs jelzés");
});

test("régi mentés: nincs korlát, a hosszú légkábel és a terv érvényben marad", () => {
  const { g } = JSON.parse(
    readFileSync(
      new URL("./fixtures/field3-noplan.json", import.meta.url),
      "utf8",
    ),
  );
  planner.ensurePlan(g);
  assert.equal(g.span, undefined);
  assert.ok(allActive(planner.buildPlan(g, g.plan)));
  const { g: old, label } = lay("O", 14, null);
  assert.equal(label, "Kábel rögzítése");
  assert.equal(old.edges.length, 1);
});
