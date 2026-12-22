// Kötéstálca: egy osztó szabad kimenetei egy művelettel a kimenő kábelre.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const N = await import("../src/network.js");
const T = await import("../src/tray.js");
const { actions } = await import("../src/actions.js");

// KP –K1– A1 –K2 (k)– cél; A1-en 1:8 osztók
function setup({ k = 2, apartments, sp = [8] } = {}) {
  const house = apartments != null,
    to = house
      ? { id: "H1", t: "H", x: 2, y: 0, apartments, sp: [], links: [] }
      : { id: "O1", t: "O", x: 2, y: 0, sp: [], links: [] };
  G.g = {
    town: "Teszt",
    serial: 2,
    nodes: [
      { id: "KP", t: "K", x: 0, y: 0, sp: [], links: [] },
      {
        id: "A1",
        t: "A",
        x: 1,
        y: 0,
        box: true,
        sp: [...sp],
        links: sp.map((_, i) => [
          `K1·P1·Sz${i + 1}`,
          "S" + (i + 1),
          "Csatlakozó",
        ]),
      },
      to,
    ],
    edges: [
      { id: 1, a: "KP", b: "A1", k: 2 },
      { id: 2, a: "A1", b: to.id, k },
    ],
    stock: [0, 0, 0, 0],
    split: [0, 0, 0],
    splitFBT: [0, 0, 0],
    boxes: 0,
    carried: {
      cables: [0, 0, 0, 0],
      boxes: [0],
      splitters: [
        [0, 0, 0],
        [0, 0, 0],
      ],
    },
  };
  Object.assign(G, { sel: "A1", chosen: "", trayChosenSide: "", view: "tray" });
  N.trace();
  return N.node("A1");
}
const pairs = (n) =>
  n.links.filter((l) => /^S\d+·/.test(l[0])).map((l) => [l[0], l[1]]);
const menu = (n, port) => {
  G.chosen = port;
  G.trayChosenSide = 2;
  return T.trayMenu(n);
};

test("a szabad kimenetek sorban a kábel szabad szálaira kerülnek", () => {
  const n = setup();
  assert.match(menu(n, "S1·3"), /Szabad kimenetek sorban → K2/);
  assert.match(menu(n, "S1·3"), /8 szál/);
  actions.trayFanout("S1");
  assert.deepEqual(
    pairs(n),
    Array.from({ length: 8 }, (_, i) => [
      `S1·${i + 1}`,
      i < 6 ? `K2·P1·Sz${i + 1}` : `K2·P2·Sz${i - 5}`,
    ]),
  );
  assert.equal(G.chosen, "");
  assert.ok(G.live.has("K2·P2·Sz2"));
  // egyetlen visszavonás
  T.trayUndo(n);
  assert.deepEqual(pairs(n), []);
});

test("a meglévő kötések maradnak, a foglalt szál és kimenet kimarad", () => {
  const n = setup();
  n.links.push(["S1·2", "K2·P1·Sz1", "Csatlakozó"]);
  T.trayFanout("S1");
  const p = pairs(n);
  assert.equal(p.length, 8);
  assert.deepEqual(p[0], ["S1·2", "K2·P1·Sz1"]);
  assert.deepEqual(p[1], ["S1·1", "K2·P1·Sz2"]);
  assert.deepEqual(p[2], ["S1·3", "K2·P1·Sz3"]);
  assert.equal(new Set(p.map((x) => x[0])).size, 8);
  assert.equal(new Set(p.map((x) => x[1])).size, 8);
});

test("háznál csak annyi szál, ahány lakás; több osztó egymás után folytatja", () => {
  const n = setup({ k: 3, apartments: 10, sp: [8, 8] });
  T.trayFanout("S1");
  assert.match(menu(n, "S2·1"), /2 szál/);
  T.trayFanout("S2");
  assert.equal(pairs(n).length, 10);
  assert.ok(G.active.has("H1"));
  // nincs több lakás: a menüpont eltűnik, a művelet nem köt
  assert.doesNotMatch(menu(n, "S2·5"), /sorban/);
  T.trayFanout("S2");
  assert.equal(pairs(n).length, 10);
});

test("nincs menüpont szálnál, foglalt kimenetnél és kimenő kábel nélkül", () => {
  let n = setup({ k: 0 });
  T.trayFanout("S1");
  assert.deepEqual(pairs(n), [["S1·1", "K2·P1·Sz1"]]);
  assert.doesNotMatch(menu(n, "S1·1"), /sorban/);
  assert.doesNotMatch(menu(n, "S1·2"), /sorban/);
  n = setup();
  G.chosen = "K1·P1·Sz5";
  G.trayChosenSide = 0;
  assert.doesNotMatch(T.trayMenu(n), /sorban/);
  G.g.edges.pop();
  n.tray = undefined;
  assert.doesNotMatch(menu(n, "S1·1"), /sorban/);
  T.trayFanout("S1");
  T.trayFanout("S9");
  assert.deepEqual(pairs(n), []);
});
