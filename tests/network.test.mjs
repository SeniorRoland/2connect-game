import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
function setup() {
  const code = ["state", "town", "network"]
    .map((f) => readFileSync("src/" + f + ".js", "utf8"))
    .join("\n");
  return runInNewContext(
    code +
      "\nfresh(20);({g,node,fib,trace,splitterDepth,activeAt:id=>active.has(id)})",
    { document: { querySelector: () => ({ getContext() {} }) }, init() {} },
  );
}
test("20 igényhely és egy központ", () => {
  let { g } = setup();
  assert.equal(g.nodes.filter((n) => n.t === "H").length, 20);
  assert.equal(g.nodes.filter((n) => n.t === "K").length, 1);
});
test("pászmahatár és egyedi szálazonosítók", () => {
  let { fib } = setup();
  let f = fib({ k: 3, id: 7 });
  assert.equal(new Set(f).size, 24);
  assert.equal(f[6], "C7·P2·Sz1");
});
test("1:2 osztás, ághiba, betáphiba és helyreállítás", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "K", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
    { id: 3, a: "O1", b: "H2", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2],
    links: [
      ["C1·P2·Sz1", "D1"],
      ["D1·1", "C2·P1·Sz1"],
      ["D1·2", "C3·P1·Sz1"],
    ],
  });
  function check(a, b) {
    trace();
    assert.deepEqual(["H1", "H2"].map(activeAt), [a, b]);
  }
  check(true, true);
  g.edges[1].bad = true;
  check(false, true);
  g.edges[0].bad = true;
  check(false, false);
  g.edges.forEach((e) => (e.bad = false));
  check(true, true);
  node("O1").links.shift();
  check(false, false);
});
test("Külön dobozok D1 kimenetei nem adnak át jelet egymásnak", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "K", b: "O1", k: 0 },
    { id: 2, a: "K", b: "O2", k: 0, bad: true },
    { id: 3, a: "O1", b: "H1", k: 0 },
    { id: 4, a: "O2", b: "H2", k: 0 },
  ];
  for (let i of [1, 2])
    Object.assign(node("O" + i), {
      box: true,
      sp: [2],
      links: [
        ["C" + i + "·P1·Sz1", "D1"],
        ["D1·1", "C" + (i + 2) + "·P1·Sz1"],
      ],
    });
  for (let i = 0; i < 2; i++) {
    trace();
    assert.equal(activeAt("H1"), true);
    assert.equal(activeAt("H2"), false);
    g.nodes.reverse();
  }
  g.edges[1].bad = false;
  trace();
  assert.ok(activeAt("H2"));
});
test("Két osztószint képezhető, a harmadik szint nem", () => {
  const { g, node, trace, activeAt, splitterDepth } = setup();
  g.edges = [
    { id: 1, a: "K", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
    { id: 3, a: "O1", b: "H2", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2, 4],
    links: [
      ["C1·P1·Sz1", "D1"],
      ["D1·1", "D2"],
      ["D2·1", "C2·P1·Sz1"],
      ["D2·2", "C3·P1·Sz1"],
    ],
  });
  assert.equal(splitterDepth(node("O1"), "D1"), 1);
  assert.equal(splitterDepth(node("O1"), "D2"), 2);
  trace();
  assert.equal(activeAt("H1"), true);
  assert.equal(activeAt("H2"), true);

  node("O1").sp.push(2);
  node("O1").links.push(["D2·1", "D3"]);
  assert.equal(splitterDepth(node("O1"), "D3"), 3);
  node("O1").links = node("O1").links.filter((l) => l[1] != "D3");
});
test("Kötés típusai és vágott lezárás", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "K", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2],
    links: [
      ["C1·P1·Sz1", "D1", "Csatlakozó"],
      ["D1·1", "C2·P1·Sz1", "Csatlakozó"],
      ["C1·P1·Sz2", "CUT", "Vágott"],
    ],
  });
  trace();
  assert.equal(activeAt("H1"), true);
  assert.equal(node("O1").links[0][2], "Csatlakozó");
  assert.equal(node("O1").links[2][2], "Vágott");
});

function inventorySetup() {
  const code = ["state", "town", "network", "equipment", "tray"]
    .map((f) => readFileSync("src/" + f + ".js", "utf8"))
    .join("\n");
  return runInNewContext(
    code +
      `
    let hand = "", near, ride = false, doorOpen = true, me = {x: -0.5, y: 0}, van = {x: 0, y: 0, a: 0}, keys = {};
    const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y), btn = () => "";
    function save() {} function hide() {} function say(s) { message = s; }
    let message = "";
    fresh(8);
    panel = () => {}; tray = () => {};
    ({
      g, node, ensureInventory, transfer, equip, act, cut, trayInstall, trayRemoveSplitter, trayUndo,
      setHand: h => hand = h, getHand: () => hand,
      setNear: id => near = node(id), setSel: id => sel = id,
      setDoor: value => doorOpen = value, setPosition: x => me.x = x,
      getStart: () => start, cancel: () => start = null,
      getMessage: () => message
    })`,
    { document: { querySelector: () => ({ getContext() {} }) }, init() {} },
  );
}
test("Régi field3 inventori migráció megtartja a kézben lévő eszközt és a táskát", () => {
  const a = inventorySetup();
  delete a.g.carried;
  delete a.g.splitFBT;
  a.g.bag = [3, 2, 1];
  a.g.tool = 2;
  a.setHand("Kábel 2×6");
  a.ensureInventory();
  a.ensureInventory();
  assert.deepEqual(Array.from(a.g.carried.cables), [0, 0, 1, 0]);
  assert.deepEqual(Array.from(a.g.carried.splitters[0]), [3, 2, 1]);
  assert.equal(a.getHand(), "Kábel 2×6");
  assert.equal(a.g.splitFBT[0], 14);
});
test("Több felszerelés felvétele, kiválasztása és felhasználása", () => {
  const a = inventorySetup();
  a.transfer("cable", 0, 0, 1);
  a.transfer("cable", 2, 0, 1);
  a.transfer("box", 0, 0, 1);
  a.transfer("box", 0, 0, 1);
  a.equip("cable", 2);
  a.setNear("K");
  a.act();
  assert.equal(a.getStart(), "K");
  a.equip("cable", 0);
  assert.equal(a.g.tool, 2);
  a.cancel();
  assert.equal(a.g.carried.cables[2], 1);
  a.act();
  assert.equal(a.getStart(), "K");
  a.setNear("O1");
  a.act();
  assert.equal(a.g.edges[0].k, 2);
  assert.equal(a.g.carried.cables[2], 0);
  assert.equal(a.g.carried.cables[0], 1);
  a.equip("box", 0);
  a.act();
  assert.equal(a.node("O1").boxType, "Kötődoboz");
  assert.equal(a.g.carried.boxes[0], 1);
});
test("Csak nyitott hátsó ajtónál lehet pakolni", () => {
  const a = inventorySetup();
  a.setDoor(false);
  a.transfer("cable", 0, 0, 1);
  assert.equal(a.g.carried.cables[0], 0);
  a.setDoor(true);
  a.setPosition(0.5);
  a.transfer("cable", 0, 0, 1);
  assert.equal(a.g.carried.cables[0], 0);
  a.setPosition(-0.5);
  a.transfer("cable", 0, 0, 1);
  assert.equal(a.g.carried.cables[0], 1);
});
test("Osztótípusok készlete, kaszkádolt leválasztás és visszavonás", () => {
  const a = inventorySetup();
  a.transfer("splitter", 0, 0, 1);
  a.transfer("splitter", 1, 1, 1);
  a.setSel("O1");
  a.trayInstall(1, "C1·P1·Sz1", 0, 0);
  a.trayInstall(2, "D1·1", 1, 1);
  let n = a.node("O1");
  assert.equal(n.splitters[1].tech, "FBT");
  assert.equal(a.g.carried.splitters[1][1], 0);
  a.trayInstall(2, "D2·1", 0, 0);
  assert.equal(n.sp.length, 2);
  a.trayRemoveSplitter(0);
  assert.equal(a.g.carried.splitters[0][0], 1);
  assert.equal(a.g.carried.splitters[1][1], 1);
  a.trayUndo(n);
  assert.equal(n.sp[0], 2);
  assert.equal(n.sp[1], 4);
  assert.equal(a.g.carried.splitters[0][0], 0);
  assert.equal(a.g.carried.splitters[1][1], 0);
});
test("A betápkábel bontása az illesztett osztókat visszaadja", () => {
  const a = inventorySetup();
  a.transfer("splitter", 0, 0, 1);
  a.transfer("splitter", 1, 1, 1);
  a.g.edges.push({ id: 1, a: "K", b: "O1", k: 2 });
  a.setSel("O1");
  a.trayInstall(1, "C1·P1·Sz1", 0, 0);
  a.trayInstall(2, "D1·1", 1, 1);
  a.cut(1);
  assert.equal(a.g.carried.splitters[0][0], 1);
  assert.equal(a.g.carried.splitters[1][1], 1);
  assert.equal(a.node("O1").links.length, 0);
  assert.equal(a.node("O1").history.length, 0);
});
