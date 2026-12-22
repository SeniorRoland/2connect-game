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
const { HUB } = await import("../src/ids.js");
const town = await import("../src/town.js");
const network = await import("../src/network.js");
const planner = await import("../src/planner.js");
const start = await import("../src/start.js");
const { costPercent } = await import("../src/menu.js");
const { setupKeyboard } = await import("../src/keyboard.js");
const { tray, traySplitterCounts } = await import("../src/tray.js");
const cheat = await import("../src/cheat.js");

// A valódi kezelők a játék sorrendjében: gyorsbillentyűk, majd a kód.
let codeKey;
globalThis.addEventListener = (type, fn) => {
  if (type == "keydown") codeKey = fn;
};
setupKeyboard();
cheat.setupCheat();
const press = (key, extra = {}) => {
  const e = { key, target: null, preventDefault() {}, ...extra };
  globalThis.onkeydown(e);
  codeKey(e);
  globalThis.onkeyup(e);
};
const type = (text, extra) => [...text].forEach((k) => press(k, extra));

let wins = 0;
G.onWin = () => {
  wins++;
  start.recordWin();
};
const homes = () => G.g.nodes.filter((n) => n.t == "H");
const allLit = () => homes().every((n) => G.active.has(n.id));
const builtAsPlanned = () => {
  assert.ok(allLit());
  for (const n of homes())
    assert.equal(
      network.litApartments(n).length,
      network.apartmentCount(n),
      n.id,
    );
  assert.deepEqual(planner.usedTotals(G.g), G.g.plan.totals);
  assert.equal(costPercent(), 100);
};
const tidy = () => {
  assert.equal(G.view, "play");
  assert.equal(ui.hidden, true);
  assert.equal(G.start, null);
  assert.equal(G.hand, "");
  assert.ok(!G.radial);
  assert.ok(!G.planLayer);
  assert.deepEqual(G.keys, {});
};
function level(name = "easy") {
  town.freshLevel(name);
  G.mode = 1;
  wins = 0;
  delete store[start.RESULTS_KEY];
}
// Az összes anyag: raktár, inventori és beépítve.
const material = (g) => {
  const have = planner.available(g),
    used = planner.usedTotals(g);
  return {
    cables: have.cables.map((v, k) => v + used.cables[k]),
    boxes: have.boxes + used.boxes,
    split: have.split.map((v, i) => v + used.split[i]),
  };
};

test("a kód mindhárom szinten, több településen a tervet építi meg", () => {
  for (const name of ["easy", "normal", "hard"])
    for (let i = 0; i < 5; i++) {
      level(name);
      const total = material(G.g);
      type("GTMR2026");
      builtAsPlanned();
      tidy();
      assert.deepEqual(material(G.g), total, "anyagmérleg");
      assert.equal(wins, 1);
      assert.ok(G.g.won);
      assert.equal(G.g.progress.rewarded.length, homes().length);
    }
});

test("felismerés: kisbetű, Shift és elgépelt eleje", () => {
  level();
  type("gtmr2026");
  assert.ok(G.g.won);
  level();
  for (const k of "GTMR") press("Shift"), press(k, { shiftKey: true });
  type("2026");
  assert.ok(G.g.won);
  level();
  type("GTGTMR2026");
  assert.ok(G.g.won);
});

test("elutasított: hibás, megszakított, Ctrl-os és ismétlődő sorozat", () => {
  level();
  type("GTMR2025");
  type("GTMR202");
  press("Escape");
  type("6");
  type("GTM");
  press("r", { ctrlKey: true });
  type("2026");
  type("GTMR");
  type("2026", { repeat: true });
  press("Escape");
  assert.equal(G.g.edges.length, 0);
  assert.ok(!G.g.won);
  // ismétlés a sorozaton belül: a nyomva tartott gomb egynek számít
  type("GT");
  press("t", { repeat: true });
  type("MR2026");
  assert.ok(G.g.won);
});

test("elutasított: szövegmezőben gépelve; csúszkán fókusszal működik", () => {
  for (const target of [
    { tagName: "INPUT", type: "text" },
    { tagName: "INPUT", type: "search" },
    { tagName: "TEXTAREA" },
    { tagName: "DIV", isContentEditable: true },
  ]) {
    level();
    type("GTMR2026", { target });
    assert.equal(G.g.edges.length, 0, target.tagName);
  }
  for (const target of [
    { tagName: "INPUT", type: "range" },
    { tagName: "INPUT", type: "checkbox" },
  ]) {
    level();
    type("GTMR2026", { target });
    assert.ok(G.g.won, target.type);
  }
});

test("kezdőképernyő: nem hiba, nem épít, és a sorozat eleje sem marad meg", () => {
  level();
  start.startScreen();
  type("GTMR2026");
  assert.equal(G.view, "start");
  assert.equal(G.g.edges.length, 0);
  type("GTMR20");
  start.resumeGame();
  type("26");
  assert.equal(G.g.edges.length, 0);
  const g = G.g;
  G.g = undefined;
  G.view = "start";
  assert.doesNotThrow(() => type("GTMR2026"));
  G.g = g;
});

// Részben épített, hibásan kötött hálózat félbehagyott kábellel.
function mess() {
  const g = G.g,
    [p1, p2] = g.nodes.filter((n) => n.t == "O"),
    house = homes()[0],
    lay = (a, b, k) => {
      const e = { a, b, id: ++g.serial, k };
      g.edges.push(e);
      g.stock[k]--;
      return e;
    };
  const top = lay(HUB, p1.id, 1);
  lay(p1.id, p2.id, 1);
  lay(p1.id, house.id, 0).bad = true;
  Object.assign(p1, { box: true, boxType: "Kötődoboz", boxId: "P1" });
  g.boxes--;
  g.boxSerial = 1;
  // a bemenet az osztó kimenetére kötve: hibás irány
  p1.sp = [2];
  p1.splitters = [{ id: "S1", tech: "FBT", size: 2 }];
  if (g.splitFBT[0]) g.splitFBT[0]--;
  else g.split[0]--, (p1.splitters[0].tech = "PLC");
  p1.links = [[network.fib(top)[0], "S1·1", "Csatlakozó"]];
  p1.tray = { left: top.id, right: 2, filter: "bound", collapsed: ["0-P1"] };
  p1.history = [{ links: [], sp: [], splitters: [] }];
  g.carried.cables[1] = 1;
  g.stock[1]--;
  G.hand = "Kábel 1×4";
  g.tool = 1;
  G.start = p1.id;
  network.trace();
  return p1;
}
test("részben épített, hibás hálózat: újraépül, az anyag megmarad", () => {
  for (const name of ["easy", "normal", "hard"]) {
    level(name);
    const p1 = mess(),
      nodes = [...G.g.nodes],
      total = material(G.g);
    type("GTMR2026");
    builtAsPlanned();
    tidy();
    assert.deepEqual(material(G.g), total);
    assert.ok(G.g.edges.every((e) => !e.bad));
    assert.deepEqual(p1.history, []);
    // a pontobjektumok ugyanazok (máshol tárolt hivatkozás nem szakad el)
    nodes.forEach((n, i) => assert.equal(G.g.nodes[i], n));
    // egyik készlet sem negatív, technológiánként sem
    const c = G.g.carried;
    for (const list of [G.g.stock, G.g.split, G.g.splitFBT, c.cables])
      assert.ok(list.every((v) => v >= 0));
    assert.ok(c.splitters.flat().every((v) => v >= 0));
    assert.ok(G.g.boxes >= 0 && c.boxes[0] >= 0);
  }
});

test("osztók technológiánként is elszámolva (PLC, majd FBT)", () => {
  level("normal");
  const g = G.g,
    tech = () => {
      const t = [[...g.split], [...g.splitFBT]];
      for (const n of g.nodes)
        traySplitterCounts(n).forEach((row, k) =>
          row.forEach((v, i) => (t[k][i] += v)),
        );
      return t;
    };
  // a PLC-készlet az FBT-be kerül: a kód FBT osztókat épít be
  g.splitFBT = g.split;
  g.split = [0, 0, 0];
  const before = tech();
  type("GTMR2026");
  builtAsPlanned();
  assert.deepEqual(tech(), before);
});

test("minden helyzetben: nézet, autó, kötéstálca, térkép, gyorsmenü", () => {
  const cases = {
    izometrikus: () => (G.mode = 2),
    autóban: () => (G.ride = true),
    "kötődoboznál (a T a tálcát nyitja)": () => (G.near = mess()),
    "nyitott kötéstálca": () => ((G.sel = mess().id), tray()),
    "nyitott térkép": () => press("m"),
    "nyitott menü": () => press("o"),
    gyorsmenü: () => (G.radial = { items: [], sel: -1, vx: 0, vy: 0 }),
  };
  for (const [name, prepare] of Object.entries(cases)) {
    level();
    prepare();
    const { mode, ride } = G;
    type("GTMR2026");
    builtAsPlanned();
    tidy();
    assert.equal(G.mode, mode, name);
    assert.equal(G.ride, ride, name);
    G.ride = false;
    G.near = undefined;
  }
});

test("kész pálya: a kód ismétlése nem épít és nem jutalmaz újra", () => {
  level();
  type("GTMR2026");
  const before = JSON.stringify(G.g);
  type("GTMR2026");
  assert.equal(JSON.stringify(G.g), before);
  assert.equal(wins, 1);
  tidy();
});

test("győzelem után megbontott pálya: helyreáll, új jutalom nélkül", () => {
  level();
  type("GTMR2026");
  const { xp } = G.g.progress,
    won = G.g.won;
  G.g.stock[G.g.edges[0].k]++;
  G.g.edges.shift();
  network.trace();
  assert.ok(!allLit());
  type("GTMR2026");
  builtAsPlanned();
  assert.equal(G.g.progress.xp, xp);
  assert.equal(G.g.won, won);
  assert.equal(wins, 1);
});

test("eredménytábla: a kóddal befejezett játék nem kerül be, a kézi igen", () => {
  level();
  type("GTMR2026");
  assert.equal(wins, 1);
  assert.deepEqual(start.readResults(), []);
  level();
  planner.applyPlan(G.g, G.g.plan);
  network.trace();
  assert.equal(start.readResults().length, 1);
});

const save = (g) =>
  JSON.stringify({
    g,
    me: { x: 0, y: 0 },
    van: { x: 1, y: 0, a: 0 },
    angle: 0,
    hand: "",
    start: null,
    mode: 2,
  });
test("régi mentések: terv nélküli és klasszikus, sík pálya", () => {
  const noplan = readFileSync(
    new URL("./fixtures/field3-noplan.json", import.meta.url),
    "utf8",
  );
  town.freshClassic(20);
  const g = JSON.parse(JSON.stringify(G.g));
  delete g.plan;
  delete g.carried;
  delete g.splitFBT;
  for (const n of g.nodes) delete n.apartments;
  for (const json of [noplan, save(g)]) {
    assert.ok(start.loadSaved(json));
    // ha a terv betöltés után sincs meg, a kód akkor is pótolja
    delete G.g.plan;
    type("GTMR2026");
    builtAsPlanned();
    tidy();
  }
});

test("újratöltés: a megépített pálya mentés és betöltés után is ép", () => {
  for (const name of ["easy", "normal", "hard"]) {
    level(name);
    mess();
    type("GTMR2026");
    const json = store.field3,
      before = JSON.stringify(G.g.edges);
    G.g = undefined;
    assert.ok(start.loadSaved(json));
    assert.equal(JSON.stringify(G.g.edges), before);
    builtAsPlanned();
    assert.equal(wins, 1);
    assert.ok(G.g.won);
  }
});

test("rejtett: a játékosnak szóló szövegekben nem szerepel", () => {
  for (const file of [
    "src/help.js",
    "src/guide.js",
    "src/menu.js",
    "docs/JATEK.md",
    "README.md",
  ])
    assert.doesNotMatch(
      readFileSync(new URL("../" + file, import.meta.url), "utf8"),
      /gtmr2026|dezs[oő]|rejtett kód/i,
      file,
    );
});

const dezso = await import("../src/dezso.js");
const game = () => {
  const { playMs, ...g } = G.g;
  return JSON.stringify([g, G.hand, G.start]);
};

test("Dezső: húsz másodpercig a tervtérkép, a játék nem változik", () => {
  for (const text of ["DEZSO", "dezső"]) {
    level("normal");
    const before = game();
    type(text);
    assert.equal(G.view, "map");
    assert.ok(G.dezso);
    assert.equal(ui.hidden, true);
    assert.equal(dezso.DEZSO_MS, 20000);
    const from = G.dezso.from;
    dezso.stepDezso(from + dezso.DEZSO_MS - 1);
    assert.equal(G.view, "map");
    dezso.stepDezso(from + dezso.DEZSO_MS);
    assert.equal(G.view, "play");
    assert.equal(G.dezso, null);
    assert.ok(!G.planLayer);
    assert.equal(game(), before);
    assert.ok(!G.g.won && !G.g.recorded);
  }
});

test("Dezső: a gépelés közbeni E művelete visszavonódik, a korábbi munka marad", () => {
  level();
  G.g.boxes -= 1; // korábbi munka
  const before = game();
  type("de");
  G.g.stock[0] -= 3; // amit az E felengedése végzett
  G.g.edges.push({ a: HUB, b: "O1", id: 999, k: 0 });
  G.start = "O1";
  G.hand = "Kábel 1";
  type("zso");
  assert.equal(game(), before);
  dezso.stepDezso(Infinity);
});

test("Dezső: a térkép bezárása előbb elküldi; hibás sorozatra nem jön", () => {
  level();
  type("dezs");
  press("Escape");
  type("o");
  assert.ok(!G.dezso);
  globalThis.onkeydown({ key: "Escape", preventDefault() {} }); // az O menüje
  type("dezso");
  assert.ok(G.dezso);
  press("m");
  dezso.stepDezso(performance.now());
  assert.equal(G.dezso, null);
  assert.equal(G.view, "play");
});

test("Dezső: a szövege a hálózat állapotához illik, és mindig bocsánatot kér", () => {
  level();
  assert.equal(dezso.sorryKind(G.g, G.active), "empty");
  G.g.edges.push({ a: HUB, b: "O1", id: 999, k: 0 });
  assert.equal(dezso.sorryKind(G.g, G.active), "wrong");
  assert.equal(dezso.sorryKind(G.g, new Set(homes().map((n) => n.id))), "won");
  for (const [kind, lines] of Object.entries(dezso.SORRY)) {
    assert.equal(lines.length, 4);
    for (const l of lines)
      assert.match(l, /elnézést|bocs|sajnál|ne haragudjon|szégyell/i, l);
    assert.equal(dezso.sorryLine(kind, 0), lines[0]);
    assert.equal(dezso.sorryLine(kind, dezso.DEZSO_MS - 1), lines[3]);
  }
});
