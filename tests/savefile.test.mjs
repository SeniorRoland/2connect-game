// Mentés fájlba és vissza (savefile.js): teljes kör, régi mentés, hibás fájl.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";
installDom();
const store = {};
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: Object.assign(store, {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => (store[k] = String(v)),
  }),
});
const { G, ui } = await import("../src/state.js");
const town = await import("../src/town.js");
const N = await import("../src/network.js");
const planner = await import("../src/planner.js");
const T = await import("../src/ticket.js");
const F = await import("../src/savefile.js");
const start = await import("../src/start.js");
const { saveData } = await import("../src/runtime.js");
const { menu } = await import("../src/menu.js");
await import("../src/actions.js");

const copy = (v) => JSON.parse(JSON.stringify(v));
function built(level = "easy") {
  town.freshLevel(level);
  planner.applyPlan(G.g, planner.ensurePlan(G.g).plan);
  N.trace();
}
const network = () => copy([G.g.town, G.g.edges, G.g.stock, G.g.progress]);

test("teljes kör: minden szint, nyitott hibajegy és eredmények", () => {
  for (const level of ["easy", "normal", "hard"]) {
    built(level);
    T.openTicket();
    start.writeResults([{ date: "2026-12-01T10:00:00.000Z", xp: 5 }]);
    const json = F.exportJson(),
      want = network(),
      ticket = copy(G.g.ticket);
    start.writeResults([{ date: "2026-12-02T10:00:00.000Z", xp: 7 }]);
    town.freshLevel("easy");
    G.ride = true;
    const file = F.parseFile(json);
    assert.equal(file.error, undefined);
    assert.equal(F.applySave(file), true);
    assert.deepEqual(network(), want);
    assert.deepEqual(copy(G.g.ticket), ticket);
    assert.equal(G.ride, false);
    assert.deepEqual(
      start.readResults().map((r) => r.xp),
      [7, 5],
    );
  }
});

test("régi mentések: terv nélküli minta, klasszikus pálya, régi azonosítók", () => {
  const wrap = (save) => JSON.stringify({ app: "GTMR", format: 1, save }),
    old = JSON.parse(
      readFileSync(new URL("./fixtures/field3-noplan.json", import.meta.url)),
    );
  const file = F.parseFile(wrap(old));
  assert.equal(file.error, undefined);
  assert.ok(F.applySave(file) && G.g.plan);
  town.freshClassic(8);
  const data = copy(saveData());
  data.g.nodes.find((n) => n.t == "K").id = "K";
  assert.ok(F.applySave(F.parseFile(wrap(data))));
  assert.ok(N.node("KP"));
});

test("hibás fájl: érthető hiba, a mostani játék változatlan", () => {
  built();
  const good = JSON.parse(F.exportJson()),
    before = JSON.stringify(saveData()),
    refuse = (change, message = /sérült/) => {
      const f = copy(good);
      change(f, f.save.g);
      assert.match(
        F.parseFile(JSON.stringify(f)).error || "",
        message,
        String(change),
      );
    };
  for (const json of ["", "x{", "[]", "null", "{}", '{"app":"GTMR"}'])
    assert.match(F.parseFile(json).error, /sérült/);
  refuse((f) => (f.format = 2), /újabb/);
  refuse((f) => (f.app = "más"));
  refuse((f) => delete f.save);
  refuse((f) => (f.save.me = { x: null, y: 1 }));
  refuse((f) => (f.save.start = "O999"));
  refuse((f, g) => (g.town = "<img src=x onerror=alert(1)>"));
  refuse((f, g) => (g.nodes[1].id = "O1'x"));
  refuse((f, g) => (g.nodes[1].boxType = "<b>"));
  refuse((f, g) => (g["<b>"] = 1));
  refuse((f, g) => (g.nodes[2].id = g.nodes[1].id));
  refuse((f, g) => (g.nodes.find((n) => n.t == "H").apartments = 1e9));
  refuse((f, g) => (g.nodes[1].links = [["K1", "<b>"]]));
  refuse((f, g) => (g.nodes[1].sp = [3]));
  refuse((f, g) => (g.edges[0].b = "O999"));
  refuse((f, g) => (g.edges[0].k = 9));
  refuse((f, g) => (g.edges[1].id = g.edges[0].id));
  refuse((f, g) => (g.edges = "x"));
  refuse((f, g) => delete g.nodes[1].roof);
  refuse((f, g) => (g.nodes.find((n) => n.t == "H").lot = 999));
  refuse((f, g) => (g.trees[0] = [1, null]));
  refuse((f, g) => (g.roads = [["x"]]));
  refuse((f, g) => (g.stock = [1, 2]));
  refuse((f, g) => (g.stock[0] = -1));
  refuse((f, g) => (g.difficulty = "constructor"));
  refuse((f, g) => (g.plan = {}));
  refuse((f, g) => (g.ticket = { house: "H1" }));
  assert.equal(JSON.stringify(saveData()), before);
});

test("panel: megerősítés, Mégse, betöltés; hibánál üzenet", () => {
  built();
  const json = F.exportJson(),
    town1 = G.g.town;
  town.freshLevel("normal");
  G.g.town = "Másikfalva";
  G.view = "play";
  F.offerImport(json);
  assert.ok(
    ui.innerHTML.includes(town1) && ui.innerHTML.includes("Másikfalva"),
  );
  F.cancelImport();
  F.confirmImport(); // nincs függő fájl
  assert.equal(G.g.town, "Másikfalva");
  F.offerImport("x");
  assert.match(ui.innerHTML, /nem sikerült/);
  assert.equal(G.g.town, "Másikfalva");
  F.offerImport(json);
  F.confirmImport();
  assert.equal(G.g.town, town1);
  assert.equal(G.view, "play");
  assert.equal(JSON.parse(store.field3).g.town, town1);
});

test("gombok, fájlnév, eredmények egyesítése", () => {
  menu();
  assert.match(ui.innerHTML, /downloadSave/);
  assert.match(ui.innerHTML, /pickSave/);
  assert.match(start.startHtml(null, []), /pickSave/);
  const day = new Date("2026-12-22T10:00:00Z");
  assert.equal(
    F.fileName("Őrhegy alsó", day),
    "gtmr-orhegy-also-2026-12-22.json",
  );
  assert.equal(F.fileName("", day), "gtmr-mentes-2026-12-22.json");
  const many = Array.from({ length: 12 }, (_, i) => ({
    date: "2026-12-" + (10 + i),
  }));
  assert.equal(start.mergeResults(many, many).length, 10);
  assert.equal(start.mergeResults(many, [])[0].date, "2026-12-21");
});

// Az 1.5.0-ig PLC és FBT osztó is volt: külön raktárkészlet (splitFBT), kétsoros
// inventori és a beépített osztókon típus (tech).
test("kétféle osztós mentés: a darabok összeadódnak, a hálózat él", () => {
  built("normal");
  const data = copy(saveData()),
    houses = G.g.nodes.filter((n) => n.t == "H").length,
    placed = data.g.nodes.find((n) => n.sp?.some(Boolean));
  data.g.split = [1, 2, 3];
  data.g.splitFBT = [4, 0, 2];
  data.g.carried.splitters = [
    [1, 0, 0],
    [0, 5, 1],
  ];
  for (const n of data.g.nodes)
    (n.splitters || []).forEach(
      (s, i) => s && (s.tech = i % 2 ? "PLC" : "FBT"),
    );
  placed.history = [
    {
      links: copy(placed.links),
      sp: copy(placed.sp),
      splitters: copy(placed.splitters),
    },
  ];
  const check = () => {
    assert.deepEqual(G.g.split, [5, 2, 5]);
    assert.deepEqual(G.g.carried.splitters, [1, 5, 1]);
    assert.ok(!("splitFBT" in G.g));
    assert.ok(
      G.g.nodes.every((n) => (n.splitters || []).every((s) => !s?.tech)),
    );
    N.trace();
    assert.equal(
      G.g.nodes.filter((n) => n.t == "H" && G.active.has(n.id)).length,
      houses,
    );
  };
  const file = F.parseFile(
    JSON.stringify({ app: "GTMR", format: 1, save: data }),
  );
  assert.equal(file.error, undefined);
  assert.ok(F.applySave(file));
  check();
  // az átalakított mentés újra betöltve sem változik
  assert.ok(start.loadSaved(JSON.stringify(copy(saveData()))));
  check();
  // hibás készletű mentést továbbra sem fogad el
  for (const bad of [[1, 2], [[1, 0, 0]], [[1, 0, 0], [0]], [1, -1, 0]]) {
    const wrong = copy(data);
    wrong.g.carried.splitters = bad;
    assert.ok(
      F.parseFile(JSON.stringify({ app: "GTMR", format: 1, save: wrong }))
        .error,
      JSON.stringify(bad),
    );
  }
});
