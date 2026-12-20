import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, sizes } = await import("../src/state.js");
const { HUB } = await import("../src/ids.js");
const town = await import("../src/town.js");
const network = await import("../src/network.js");
const planner = await import("../src/planner.js");

const houses = (g) => g.nodes.filter((n) => n.t == "H");
// A tervet megépíti egy másolaton, és a valós jelkövetővel ellenőrzi.
function allActive(g, plan) {
  const built = planner.buildPlan(g, plan);
  G.g = built;
  network.trace();
  return houses(built).every((n) => G.active.has(n.id));
}
const plain = (t, id, x, y, extra = {}) => ({
  t,
  id,
  x,
  y,
  links: [],
  box: false,
  sp: [],
  splitters: [],
  tray: {
    left: null,
    right: null,
    filter: "all",
    collapsed: [],
    tableFilter: false,
  },
  history: [],
  ...extra,
});
const mini = (nodes) => ({
  town: "Próba",
  nodes,
  edges: [],
  serial: 0,
  progress: { xp: 0, rewarded: [] },
});

test("cableFor: a legkisebb elég szálas kábeltípus", () => {
  const want = { 1: 0, 2: 1, 4: 1, 5: 2, 12: 2, 13: 3, 24: 3, 25: -1 };
  for (const [fibers, k] of Object.entries(want))
    assert.equal(planner.cableFor(+fibers), k, "szál: " + fibers);
});

test("fanout: legfeljebb két szint, elég kimenet", () => {
  assert.deepEqual(planner.fanout(1), []);
  assert.deepEqual(
    planner.fanout(3).map((s) => s.size),
    [4],
  );
  assert.deepEqual(
    planner.fanout(8).map((s) => s.size),
    [8],
  );
  const outputs = (list) =>
    list.filter((s) => s.level == 1).reduce((sum, s) => sum + s.size, 0) -
    list.filter((s) => s.level == 2).length +
    list.filter((s) => s.level == 2).reduce((sum, s) => sum + s.size, 0);
  for (let m = 2; m <= 64; m++) {
    const list = planner.fanout(m);
    assert.ok(
      list.every((s) => s.level == 1 || s.level == 2),
      "m=" + m,
    );
    assert.equal(list.filter((s) => s.level == 1).length, 1, "m=" + m);
    assert.ok(outputs(list) >= m, "m=" + m);
    assert.ok(list.every((s) => sizes.includes(s.size)));
  }
  const nine = planner.fanout(9);
  assert.equal(nine.find((s) => s.level == 1).size, 2);
  const all = planner.fanout(64);
  assert.equal(all.length, 9);
  assert.ok(all.every((s) => s.size == 8));
});

test("a referenciaterv megépítve minden házat aktivál", () => {
  for (let i = 0; i < 10; i++)
    for (const count of [6, 12, 20]) {
      town.fresh(count);
      const g = G.g;
      assert.ok(allActive(g, planner.planReference(g)), "fresh(" + count + ")");
    }
  town.freshClassic(20);
  const g = G.g;
  assert.ok(allActive(g, planner.planReference(g)), "freshClassic(20)");
});

test("a terv nem módosítja a pályát", () => {
  town.fresh(12);
  const before = JSON.stringify(G.g);
  planner.planReference(G.g);
  planner.buildPlan(G.g, planner.planReference(G.g));
  assert.equal(JSON.stringify(G.g), before);
});

test("totals = a terv elemszáma, cost = planCost", () => {
  town.fresh(20);
  const plan = planner.planReference(G.g);
  for (let k = 0; k < 4; k++)
    assert.equal(
      plan.totals.cables[k],
      plan.edges.filter((e) => e.k == k).length,
    );
  assert.equal(plan.totals.boxes, plan.boxes.length);
  const all = Object.values(plan.splitters).flat();
  sizes.forEach((size, i) =>
    assert.equal(
      plan.totals.split[i],
      all.filter((s) => s.size == size).length,
    ),
  );
  assert.ok(Math.abs(plan.cost - planner.planCost(G.g, plan)) < 1e-9);
  assert.ok(plan.cost > 0);
});

test("20 háznál 100 ms alatt", () => {
  town.fresh(20);
  const start = performance.now();
  planner.planReference(G.g);
  assert.ok(performance.now() - start < 100);
});

test("mini pálya: 20 lakásos ház egy 4×6-os bekötéssel, kétszintű osztással", () => {
  const g = mini([
    plain("K", HUB, 0, 0),
    plain("O", "O1", 30, 0),
    plain("H", "H1", 31, 0, { apartments: 20 }),
  ]);
  const plan = planner.planReference(g);
  assert.equal(plan.edges.find((e) => e.b == "H1").k, 3);
  assert.ok(plan.splitters.O1.some((s) => s.level == 2));
  assert.ok(allActive(g, plan));
});

test("mini pálya: távoli ház is kap tervet", () => {
  const g = mini([
    plain("K", HUB, 0, 0),
    plain("O", "O1", 2, 0),
    plain("A", "A1", 4, 0),
    plain("H", "H1", 80, 50),
    plain("H", "H2", 4, 1, { apartments: 6 }),
  ]);
  const plan = planner.planReference(g);
  assert.ok(allActive(g, plan));
});

const { readFileSync } = await import("node:fs");
const oldSave = () =>
  JSON.parse(
    readFileSync(
      new URL("./fixtures/field3-noplan.json", import.meta.url),
      "utf8",
    ),
  );
const stockOf = (g) =>
  JSON.stringify([g.stock, g.boxes, g.split, g.splitFBT, g.carried]);

test("régi mentés: terv pótlása, készlet változatlan", () => {
  const { g } = oldSave();
  assert.equal(g.plan, undefined);
  const before = stockOf(g);
  assert.equal(planner.ensurePlan(g), g);
  assert.ok(g.plan.totals);
  assert.equal(stockOf(g), before);
  assert.equal(g.difficulty, undefined);
  assert.equal(g.won, undefined);
  assert.ok(allActive(g, g.plan));
});

test("régi, classic mentés: terv pótlása", () => {
  town.freshClassic(20);
  const g = JSON.parse(JSON.stringify(G.g));
  delete g.plan;
  delete g.difficulty;
  for (const n of g.nodes) delete n.apartments;
  const before = stockOf(g);
  planner.ensurePlan(g);
  assert.equal(stockOf(g), before);
  assert.ok(allActive(g, g.plan));
});

test("ensurePlan a meglévő tervet nem számolja újra", () => {
  town.freshLevel("easy");
  const plan = G.g.plan;
  planner.ensurePlan(G.g);
  assert.equal(G.g.plan, plan);
});
