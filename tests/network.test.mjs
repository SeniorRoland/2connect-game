import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, ui } = await import("../src/state.js");
const slots = await import("../src/slots.js");
const town = await import("../src/town.js");
const network = await import("../src/network.js");
const equipment = await import("../src/equipment.js");
const trayModule = await import("../src/tray.js");
const { vehicleStep } = await import("../src/vehicle-physics.js");
const { isoView, isoHeading, turnToward, FACE_TURN } = await import(
  "../src/movement.js"
);

// Minden eset friss pályával és alaphelyzetbe állított közös állapottal indul.
// A modulok egy közös G állapoton osztoznak: a példány függvényei hívás előtt
// visszaállítják a saját pályájukat, így több példány is élhet egy tesztben.
function bound(g, ...modules) {
  const out = {};
  for (const m of modules)
    for (const [name, value] of Object.entries(m))
      out[name] =
        typeof value == "function"
          ? (...args) => {
              G.g = g;
              return value(...args);
            }
          : value;
  return out;
}
function setup(count = 20) {
  town.freshClassic(count);
  const g = G.g;
  return {
    g,
    ...bound(g, town, network),
    activeAt: (id) => G.active.has(id),
  };
}
test("20 igényhely és egy központ", () => {
  let { g } = setup();
  assert.equal(g.nodes.filter((n) => n.t === "H").length, 20);
  assert.equal(g.nodes.filter((n) => n.t === "K").length, 1);
});
test("A társasházakban szintenként két lakás van, a családi ház egylakásos", () => {
  let { g, houseFloors, houseLabel } = setup();
  let houses = g.nodes.filter((n) => n.t == "H");
  assert.deepEqual(
    [...new Set(houses.map((n) => n.apartments))].sort(),
    [1, 4, 6, 8],
  );
  for (let n of houses) {
    assert.equal(n.apartments, n.apartments == 1 ? 1 : houseFloors(n) * 2);
    assert.equal(houseLabel(n), `${n.id} (${n.apartments} lakásos)`);
  }
  assert.equal(houseFloors({ t: "H" }), 1);
  assert.equal(houseFloors({ t: "H", apartments: 4 }), 2);
});
test("Hatlakásos házhoz hat külön élő szál szükséges", () => {
  let { g, node, trace, activeAt } = setup(),
    house = node("H8"),
    box = node("O1");
  assert.equal(house.apartments, 6);
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 2 },
    { id: 2, a: "O1", b: house.id, k: 2 },
  ];
  box.links = Array.from({ length: 5 }, (_, i) => [
    `K1·P1·Sz${i + 1}`,
    `K2·P1·Sz${i + 1}`,
  ]);
  trace();
  assert.equal(activeAt(house.id), false);
  box.links.push(["K1·P1·Sz6", "K2·P1·Sz6"]);
  trace();
  assert.equal(activeAt(house.id), true);
});
test("Hatlakásos ház elutasítja a négyszálas, de elfogadja a hatszálas kábelt", () => {
  let a = inventorySetup();
  a.g.carried.cables[0] = 1;
  a.g.carried.cables[1] = 1;
  a.g.carried.cables[2] = 1;
  a.equip("cable", 0);
  a.setNear("KP");
  a.act();
  a.setNear("O1");
  a.act();
  a.equip("cable", 1);
  a.act();
  a.setNear("H4");
  a.node("H4").apartments = 6;
  a.act();
  assert.match(a.getMessage(), /legalább 6 szálas/);
  assert.equal(a.g.edges.length, 1);
  a.cancelCable();
  a.equip("cable", 2);
  a.setNear("O1");
  a.act();
  a.setNear("H4");
  a.act();
  assert.equal(a.g.edges.length, 2);
  assert.equal(a.g.edges[1].k, 2);
});
test("A növények nem nyúlnak az utakra és nem takarják a házakat", () => {
  for (let count of [1, 8])
    for (let iteration = 0; iteration < 10; iteration++)
      assert.ok(setup(count).g.trees.length >= 1);
  for (let iteration = 0; iteration < 20; iteration++) {
    let { g, roadDistance, roads } = setup();
    assert.ok(g.nodes.some((n) => n.t == "H" && n.apartments > 1));
    let close = 0;
    for (let [x, y] of g.trees) {
      assert.ok(roads().every((r) => roadDistance(x, y, r) >= 0.95 - 1e-8));
      for (let n of g.nodes.filter((n) => n.t == "H")) {
        let dx = x - n.x,
          dy = y - n.y,
          a = ((+n.id.slice(1) % 4) * Math.PI) / 2,
          u = dx * Math.cos(a) + dy * Math.sin(a),
          v = -dx * Math.sin(a) + dy * Math.cos(a);
        assert.ok(Math.abs(dx) >= 0.65 || Math.abs(dy) >= 0.65);
        assert.ok(Math.abs(u) >= 1.05 || Math.abs(v) >= 0.46);
        if (Math.hypot(dx, dy) < 1.3) close++;
      }
    }
    assert.ok(close >= 3);
  }
});
test("Társasház csak elegendő külön szál jelével aktív és egyszer ad XP-t", () => {
  let { g, node, trace, activeAt } = setup(),
    house = node("H4");
  assert.equal(house.apartments, 4);
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 1 },
    { id: 2, a: "O1", b: "H4", k: 1 },
  ];
  let box = node("O1");
  box.links = Array.from({ length: 3 }, (_, i) => [
    "K1·P1·Sz" + (i + 1),
    "K2·P1·Sz" + (i + 1),
  ]);
  trace();
  assert.equal(activeAt("H4"), false);
  assert.equal(g.progress.xp, 0);
  box.links.push(["K1·P1·Sz4", "K2·P1·Sz4"]);
  trace();
  assert.equal(activeAt("H4"), true);
  let xp = g.progress.xp;
  assert.ok(xp > 0);
  box.links.pop();
  trace();
  assert.equal(activeAt("H4"), false);
  box.links.push(["K1·P1·Sz4", "K2·P1·Sz4"]);
  trace();
  assert.equal(g.progress.xp, xp);
  g.edges[1].bad = true;
  trace();
  assert.equal(activeAt("H4"), false);
  g.edges[1].bad = false;
  g.edges[1].k = 0;
  trace();
  assert.equal(activeAt("H4"), false);
  delete house.apartments;
  trace();
  assert.equal(activeAt("H4"), true);
});
// 20 lakásos panelház (az új település legnagyobb háza): a szabály változatlan,
// ez a három eset rögzíti.
function panelSetup(cableK, fibers) {
  let { g, node, trace, activeAt } = setup(),
    house = node("H4"),
    box = node("O1");
  house.apartments = 20;
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 3 },
    { id: 2, a: "O1", b: house.id, k: cableK },
  ];
  box.links = fibers.map((f) => [
    "K1·P" + (1 + Math.floor((f - 1) / 6)) + "·Sz" + (1 + ((f - 1) % 6)),
    "K2·P" + (1 + Math.floor((f - 1) / 6)) + "·Sz" + (1 + ((f - 1) % 6)),
  ]);
  trace();
  return { g, house, activeAt, trace, box };
}
test("20 lakásos panelház 20 szállal aktív", () => {
  let { house, activeAt } = panelSetup(
    3,
    Array.from({ length: 20 }, (_, i) => i + 1),
  );
  assert.equal(house.apartments, 20);
  assert.equal(network.houseFloors(house), 10);
  assert.equal(activeAt("H4"), true);
});
test("20 lakásos panelház 19 szállal nem aktív", () => {
  let { activeAt } = panelSetup(
    3,
    Array.from({ length: 19 }, (_, i) => i + 1),
  );
  assert.equal(activeAt("H4"), false);
});
test("20 lakásos panelház 4 szálas bekötéssel nem aktív", () => {
  let { house, activeAt } = panelSetup(1, [1, 2, 3, 4]);
  assert.equal(activeAt("H4"), false);
  assert.equal(
    network.receivedFibers(house).length + "/" + network.apartmentCount(house),
    "4/20",
  );
});
test("A társasház XP-je minden élő szálán használt osztót elszámolja", () => {
  function score(splitters) {
    let { g, node, trace } = setup(),
      box = node("O1");
    Object.assign(node("KP"), { x: 0, y: 0 });
    Object.assign(box, { x: 1, y: 0 });
    Object.assign(node("H4"), { x: 2, y: 0 });
    g.edges = [
      { id: 1, a: "KP", b: "O1", k: 1 },
      { id: 2, a: "O1", b: "H4", k: 1 },
    ];
    if (splitters == 1) {
      box.sp = [4];
      box.links = [
        ["K1·P1·Sz1", "S1"],
        ...Array.from({ length: 4 }, (_, i) => [
          "S1·" + (i + 1),
          "K2·P1·Sz" + (i + 1),
        ]),
      ];
    } else {
      box.sp = [2, 2];
      box.links = [
        ["K1·P1·Sz1", "S1"],
        ["K1·P1·Sz2", "S2"],
        ["S1·1", "K2·P1·Sz1"],
        ["S1·2", "K2·P1·Sz2"],
        ["S2·1", "K2·P1·Sz3"],
        ["S2·2", "K2·P1·Sz4"],
      ];
    }
    trace();
    return g.progress.xp;
  }
  assert.ok(score(1) > score(2));
});
test("Széles utak, padkák és ütközésmentes oszlopok, régi pálya migrálása", () => {
  for (let run = 0; run < 10; run++) {
    let { g, roadDistance, roads } = setup();
    assert.equal(g.roads.length, 6);
    assert.ok(g.roads.some((road) => road.length < 40));
    assert.ok(
      g.roads.some(
        (road) =>
          Math.abs(
            (road[5][0] - road[0][0]) * (road[15][1] - road[0][1]) -
              (road[5][1] - road[0][1]) * (road[15][0] - road[0][0]),
          ) > 0.02,
      ),
    );
    for (let n of g.nodes.filter((n) => n.t === "O")) {
      assert.ok(roads().every((r) => roadDistance(n.x, n.y, r) >= 0.5 + 0.037));
      for (let h of g.nodes.filter((item) => item.t === "H"))
        assert.ok(Math.abs(n.x - h.x) >= 0.4 || Math.abs(n.y - h.y) >= 0.4);
    }
    let houses = g.nodes.filter((n) => n.t === "H");
    for (let [i, h] of houses.entries()) {
      assert.ok(roads().every((r) => roadDistance(h.x, h.y, r) >= 0.71 + 0.28));
      for (let other of houses.slice(i + 1))
        assert.ok(
          Math.abs(h.x - other.x) >= 0.64 || Math.abs(h.y - other.y) >= 0.64,
        );
    }
  }
  let { g, node, upgradeTown } = setup();
  delete g.townGeometry;
  Object.assign(node("O1"), { x: -3, y: -3 });
  Object.assign(node("H1"), { x: -2.12, y: -2.1 });
  g.edges = [{ id: 1, a: "O1", b: "H1", k: 0 }];
  upgradeTown();
  assert.ok(Math.abs(node("O1").x + 2.35) < 1e-9);
  assert.ok(Math.abs(node("H1").x + 1.92) < 1e-9);
  assert.equal(g.edges[0].b, "H1");
  upgradeTown();
  assert.ok(Math.abs(node("O1").x + 2.35) < 1e-9);
});
test("XP az élő úttól függ, egyszeri, és a régi aktív házak nem kapnak visszamenőleg", () => {
  function connected(extraLength, legacy = false) {
    let a = setup(),
      { g, node, trace } = a;
    Object.assign(node("KP"), { x: 0, y: 0 });
    Object.assign(node("O1"), { x: 1 + extraLength, y: 0 });
    Object.assign(node("H1"), { x: 2 + extraLength, y: 0 });
    g.edges = [
      { id: 1, a: "KP", b: "O1", k: 0 },
      { id: 2, a: "O1", b: "H1", k: 0 },
    ];
    node("O1").links = [["K1·P1·Sz1", "K2·P1·Sz1"]];
    if (legacy) delete g.progress;
    trace();
    return a;
  }
  let short = connected(0),
    long = connected(3);
  assert.ok(short.g.progress.xp > long.g.progress.xp);
  let xp = short.g.progress.xp;
  short.trace();
  short.g.edges[0].bad = true;
  short.trace();
  short.g.edges[0].bad = false;
  short.trace();
  assert.equal(short.g.progress.xp, xp);
  assert.equal(short.g.progress.rewarded.length, 1);
  let old = connected(0, true);
  assert.equal(old.g.progress.xp, 0);
  old.trace();
  assert.equal(old.g.progress.xp, 0);
  assert.equal(old.g.progress.rewarded[0], "H1");
  old.g.edges.push({ id: 3, a: "O1", b: "H2", k: 0 });
  old.node("O1").links.push(["K1·P1·Sz2", "K3·P1·Sz1"]);
  old.g.edges[0].k = 1;
  old.trace();
  assert.ok(old.g.progress.xp > 0);
  assert.equal(old.g.progress.rewarded.length, 2);
});
test("XP megosztja a közös élő kábelt, dobozt és osztót", () => {
  function score(shared) {
    let { g, node, trace } = setup();
    Object.assign(node("KP"), { x: 0, y: 0 });
    Object.assign(node("O1"), { x: 3, y: 0 });
    Object.assign(node("H1"), { x: 4, y: 0 });
    Object.assign(node("H2"), { x: 3, y: 1 });
    g.edges = [
      { id: 1, a: "KP", b: "O1", k: 0 },
      { id: 2, a: "O1", b: "H1", k: 0 },
      { id: 3, a: "O1", b: "H2", k: 0, bad: !shared },
    ];
    Object.assign(node("O1"), {
      sp: [2],
      links: [
        ["K1·P1·Sz1", "S1"],
        ["S1·1", "K2·P1·Sz1"],
        ["S1·2", "K3·P1·Sz1"],
      ],
    });
    trace();
    return g.progress.xp;
  }
  assert.ok(score(true) > score(false) * 2);
});
test("Az XP csak a használt osztókat és a választott kábel kapacitását számolja", () => {
  function score(kind, splitCount) {
    let { g, node, trace } = setup();
    Object.assign(node("KP"), { x: 0, y: 0 });
    Object.assign(node("O1"), { x: 1, y: 0 });
    Object.assign(node("H1"), { x: 2, y: 0 });
    g.edges = [
      { id: 1, a: "KP", b: "O1", k: kind },
      { id: 2, a: "O1", b: "H1", k: 0 },
    ];
    let n = node("O1");
    n.sp = [2, 2, 8];
    n.links =
      splitCount == 0
        ? [["K1·P1·Sz1", "K2·P1·Sz1"]]
        : splitCount == 1
          ? [
              ["K1·P1·Sz1", "S1"],
              ["S1·1", "K2·P1·Sz1"],
            ]
          : [
              ["K1·P1·Sz1", "S1"],
              ["S1·1", "S2"],
              ["S2·1", "K2·P1·Sz1"],
            ];
    trace();
    return g.progress.xp;
  }
  assert.ok(score(0, 0) > score(2, 0));
  assert.ok(score(0, 0) > score(0, 1));
  assert.ok(score(0, 1) > score(0, 2));
  assert.equal(score(0, 0), Math.round(1000 / 3.8));
});
test("pászmahatár és egyedi szálazonosítók", () => {
  let { fib } = setup();
  let f = fib({ k: 3, id: 7 });
  assert.equal(new Set(f).size, 24);
  assert.equal(f[6], "K7·P2·Sz1");
});
test("1:2 osztás, ághiba, betáphiba és helyreállítás", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
    { id: 3, a: "O1", b: "H2", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2],
    links: [
      ["K1·P2·Sz1", "S1"],
      ["S1·1", "K2·P1·Sz1"],
      ["S1·2", "K3·P1·Sz1"],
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
test("Külön dobozok S1 kimenetei nem adnak át jelet egymásnak", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 0 },
    { id: 2, a: "KP", b: "O2", k: 0, bad: true },
    { id: 3, a: "O1", b: "H1", k: 0 },
    { id: 4, a: "O2", b: "H2", k: 0 },
  ];
  for (let i of [1, 2])
    Object.assign(node("O" + i), {
      box: true,
      sp: [2],
      links: [
        ["K" + i + "·P1·Sz1", "S1"],
        ["S1·1", "K" + (i + 2) + "·P1·Sz1"],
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
    { id: 1, a: "KP", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
    { id: 3, a: "O1", b: "H2", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2, 4],
    links: [
      ["K1·P1·Sz1", "S1"],
      ["S1·1", "S2"],
      ["S2·1", "K2·P1·Sz1"],
      ["S2·2", "K3·P1·Sz1"],
    ],
  });
  assert.equal(splitterDepth(node("O1"), "S1"), 1);
  assert.equal(splitterDepth(node("O1"), "S2"), 2);
  trace();
  assert.equal(activeAt("H1"), true);
  assert.equal(activeAt("H2"), true);

  node("O1").sp.push(2);
  node("O1").links.push(["S2·1", "S3"]);
  assert.equal(splitterDepth(node("O1"), "S3"), 3);
  node("O1").links = node("O1").links.filter((l) => l[1] != "S3");
});
test("Kötés típusai és vágott lezárás", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2],
    links: [
      ["K1·P1·Sz1", "S1", "Csatlakozó"],
      ["S1·1", "K2·P1·Sz1", "Csatlakozó"],
      ["K1·P1·Sz2", "CUT", "Vágott"],
    ],
  });
  trace();
  assert.equal(activeAt("H1"), true);
  assert.equal(node("O1").links[0][2], "Csatlakozó");
  assert.equal(node("O1").links[2][2], "Vágott");
});

function inventorySetup() {
  town.freshClassic(8);
  Object.assign(G, {
    hand: "",
    near: undefined,
    ride: false,
    doorOpen: true,
    me: { x: -0.5, y: 0 },
    van: { x: 0, y: 0, a: 0 },
    keys: {},
    start: null,
    notice: "",
  });
  const g = G.g;
  return {
    g,
    ...bound(g, network, equipment, trayModule, slots),
    setHand: (h) => (G.hand = h),
    getHand: () => G.hand,
    setNear: (id) => (G.near = network.node(id)),
    setSel: (id) => (G.sel = id),
    setDoor: (value) => (G.doorOpen = value),
    setPosition: (x) => (G.me.x = x),
    getStart: () => G.start,
    cancel: equipment.cancelCable,
    activeAt: (id) => G.active.has(id),
    getMessage: () => G.notice,
  };
}
test("Akna–akna kábel csak betáplált aknából szabad célra építhető és továbbítja a jelet", () => {
  let a = inventorySetup(),
    first = a.g.nodes.find((n) => n.t == "A");
  let second = { ...structuredClone(first), id: "A98", links: [], sp: [] },
    third = { ...structuredClone(first), id: "A99", links: [], sp: [] };
  a.g.nodes.push(second, third);
  a.g.edges = [
    { id: 1, a: "KP", b: "O1", k: 0 },
    { id: 2, a: "O1", b: first.id, k: 0 },
  ];
  a.g.serial = 2;
  a.g.carried.cables[0] = 2;
  a.equip("cable", 0);
  a.setNear("A99");
  a.act();
  assert.equal(a.getStart(), null);
  assert.match(a.getMessage(), /betáplált/);
  a.setNear(first.id);
  a.act();
  a.setNear("O1");
  a.act();
  assert.equal(a.g.edges.length, 2);
  assert.match(a.getMessage(), /szabad végpont/);
  a.setNear("A98");
  a.act();
  assert.equal(a.g.edges.length, 3);
  assert.equal(a.g.edges[2].a, first.id);
  assert.equal(a.g.edges[2].b, "A98");
  a.node("O1").links = [["K1·P1·Sz1", "K2·P1·Sz1"]];
  first.links = [["K2·P1·Sz1", "K3·P1·Sz1"]];
  a.trace();
  assert.equal(a.activeAt("A98"), true);
  a.g.edges[2].bad = true;
  a.trace();
  assert.equal(a.activeAt("A98"), false);
});
test("KP–akna kábel közvetlenül építhető, a KP–ház nem", () => {
  let a = inventorySetup(),
    pit = a.g.nodes.find((n) => n.t == "A"),
    house = a.g.nodes.find((n) => n.t == "H");
  a.g.carried.cables[3] = 2;
  a.equip("cable", 3);
  a.setNear("KP");
  a.act();
  a.setNear(house.id);
  a.act();
  assert.equal(a.g.edges.length, 0);
  assert.match(a.getMessage(), /szabad végpont/);
  a.setNear(pit.id);
  assert.equal(a.actLabel(pit), "Kábel rögzítése");
  a.act();
  assert.equal(a.g.edges.length, 1);
  assert.equal(a.g.edges[0].a, "KP");
  assert.equal(a.g.edges[0].b, pit.id);
  a.trace();
  assert.equal(a.incoming(pit).length, 1);
});
test("A megszakított kábel az inventoriban marad, és újra kezdhető", () => {
  let a = inventorySetup();
  a.g.carried.cables[0] = 1;
  a.equip("cable", 0);
  a.setNear("KP");
  a.act();
  a.cancelCable();
  assert.equal(a.getStart(), null);
  assert.equal(a.g.edges.length, 0);
  assert.equal(a.g.carried.cables[0], 1);
  assert.equal(a.getHand(), "Kábel 1×1");
  assert.match(a.getMessage(), /megszakítva/);
  a.act();
  assert.equal(a.getStart(), "KP");
});
test("Társasház elutasítja a kevés szálas kábelt, megfelelő kábellel építhető", () => {
  let a = inventorySetup();
  a.transfer("cable", 0, 0, 1);
  a.transfer("cable", 1, 0, 1);
  a.equip("cable", 0);
  a.setNear("KP");
  a.act();
  a.setNear("O1");
  a.act();
  a.transfer("cable", 0, 0, 1);
  a.equip("cable", 0);
  a.act();
  a.setNear("H4");
  a.act();
  assert.match(a.getMessage(), /legalább 4 szálas/);
  assert.equal(a.g.edges.length, 1);
  assert.equal(a.getStart(), "O1");
  a.cancel();
  a.equip("cable", 1);
  a.setNear("O1");
  a.act();
  a.setNear("H4");
  a.act();
  assert.equal(a.g.edges.length, 2);
  assert.equal(a.g.edges[1].k, 1);
});
test("Szálfoglaltság jelzi a másik kábelt és kizárja a kettős kötést", () => {
  let a = inventorySetup(),
    n = a.node("O1");
  a.setSel("O1");
  n.links = [
    ["K1·P1·Sz1", "K3·P1·Sz1"],
    ["S1·1", "K2·P1·Sz1"],
  ];
  n.sp = [2];
  assert.equal(a.trayFiberStatus(n, "K1·P1·Sz1", 2).kind, "other");
  assert.match(a.trayFiberStatus(n, "K1·P1·Sz1", 2).label, /K3/);
  // a felirat a kapcsolódó pászma és szál azonosítóját is tartalmazza
  assert.equal(
    a.trayFiberStatus(n, "K1·P1·Sz1", 3).label,
    "Kötött · K3·P1·Sz1",
  );
  n.links.push(["K1·P1·Sz2", "S1"]);
  // osztó bemenetére kötve csak az osztó jele, kimenetére a port száma is
  assert.equal(a.trayFiberStatus(n, "K1·P1·Sz2", 2).label, "Kötött · S1");
  assert.equal(a.trayFiberStatus(n, "K2·P1·Sz1", 1).label, "Kötött · S1·1");
  n.links.pop();
  assert.equal(a.trayFiberStatus(n, "K1·P1·Sz1", 3).kind, "bound");
  a.trayConnect("S1·2", 2, "K2·P1·Sz1", 1);
  assert.equal(n.links.length, 2);
  assert.match(a.getMessage(), /foglalt/);
  a.trayConnect("S1·2", 2, "K2·P1·Sz2", 1);
  assert.equal(n.links.length, 3);
});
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
  a.setNear("KP");
  a.act();
  assert.equal(a.getStart(), "KP");
  a.equip("cable", 0);
  assert.equal(a.g.tool, 2);
  a.cancel();
  assert.equal(a.g.carried.cables[2], 1);
  a.act();
  assert.equal(a.getStart(), "KP");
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
test("Shift + kattintás: az elem teljes készlete átkerül, oda és vissza", () => {
  const a = inventorySetup(),
    shift = { shiftKey: true },
    [cables, boxes, splits] = [a.g.stock[0], a.g.boxes, a.g.split[0]];
  a.transfer("cable", 0, 0, 1, shift);
  a.transfer("box", 0, 0, 1, shift);
  a.transfer("splitter", 0, 0, 1, shift);
  assert.deepEqual([a.g.stock[0], a.g.boxes, a.g.split[0]], [0, 0, 0]);
  assert.equal(a.g.carried.cables[0], cables);
  assert.equal(a.g.carried.boxes[0], boxes);
  assert.equal(a.g.carried.splitters[0][0], splits);
  // Shift nélkül egy darab
  a.transfer("cable", 0, 0, -1, { shiftKey: false });
  assert.equal(a.g.stock[0], 1);
  // a kézben levő elem visszapakolásakor kiürül a kéz
  a.equip("cable", 0);
  a.transfer("cable", 0, 0, -1, shift);
  assert.equal(a.g.stock[0], cables);
  assert.equal(a.getHand(), "");
});
test("Mindent felvesz és Mindent visszatesz: semmi nem vész el", () => {
  const a = inventorySetup(),
    stock = () =>
      JSON.stringify([a.g.stock, a.g.boxes, a.g.split, a.g.splitFBT]),
    carried = () => [
      ...a.g.carried.cables,
      ...a.g.carried.boxes,
      ...a.g.carried.splitters.flat(),
    ],
    before = stock();
  // csukott ajtónál és elkezdett kábelnél nem pakol
  a.setDoor(false);
  equipment.transferAll(1);
  assert.equal(stock(), before);
  a.setDoor(true);
  G.start = "KP";
  equipment.transferAll(1);
  assert.equal(stock(), before);
  G.start = null;
  equipment.transferAll(1);
  assert.ok(
    JSON.parse(stock())
      .flat()
      .every((n) => n === 0),
  );
  assert.deepEqual(carried(), JSON.parse(before).flat());
  a.equip("box", 0);
  equipment.transferAll(-1);
  assert.equal(stock(), before);
  assert.ok(carried().every((n) => n === 0));
  assert.equal(a.getHand(), "");
});
test("Osztótípusok készlete, kaszkádolt leválasztás és visszavonás", () => {
  const a = inventorySetup();
  a.transfer("splitter", 0, 0, 1);
  a.transfer("splitter", 1, 1, 1);
  a.setSel("O1");
  a.trayInstall(1, "K1·P1·Sz1", 0, 0);
  a.trayInstall(2, "S1·1", 1, 1);
  let n = a.node("O1");
  assert.equal(n.splitters[1].tech, "FBT");
  assert.equal(a.g.carried.splitters[1][1], 0);
  a.trayInstall(2, "S2·1", 0, 0);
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
  a.g.edges.push({ id: 1, a: "KP", b: "O1", k: 2 });
  a.setSel("O1");
  a.trayInstall(1, "K1·P1·Sz1", 0, 0);
  a.trayInstall(2, "S1·1", 1, 1);
  a.cut(1);
  assert.equal(a.g.carried.splitters[0][0], 1);
  assert.equal(a.g.carried.splitters[1][1], 1);
  assert.equal(a.node("O1").links.length, 0);
  assert.equal(a.node("O1").history.length, 0);
});

test("Az autó fokozatosan gyorsul, fékez, és csak mozgásban fordul", () => {
  const step = vehicleStep;
  let parked = step(0, 0, 0, 1, 0.05);
  assert.equal(parked.turn, 0);
  let moving = step(0, 0, 1, 1, 0.05);
  assert.ok(moving.speed > 0 && moving.speed < 1.35);
  assert.ok(moving.turn > 0);
  let braking = step(1, 0, -1, 0, 0.05);
  assert.ok(braking.speed > 0 && braking.speed < 1);
  let reverse = step(-1, 0.3, -1, 1, 0.05);
  assert.ok(reverse.turn < 0);
  let coast = step(1, 0, 0, 0, 0.05);
  assert.ok(coast.speed > 0 && coast.speed < 1);
  let speed = 0,
    steer = 0;
  for (let i = 0; i < 200; i++)
    ({ speed, steer } = step(speed, steer, 1, 0, 0.05));
  assert.equal(speed, 1.35);
  for (let i = 0; i < 200; i++)
    ({ speed, steer } = step(speed, steer, -1, 0, 0.05));
  assert.equal(speed, -0.65);
});

test("Izometrikus nézetben a W/A/S/D a kamerához igazított irányt adja", () => {
  const close = (a, b) =>
    assert.ok(Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 1e-9);
  for (let turn = -1; turn < 5; turn++) {
    let camera = isoView(turn);
    close(isoHeading(1, 0, turn), camera);
    close(isoHeading(-1, 0, turn), camera + Math.PI);
    close(isoHeading(0, 1, turn), camera + Math.PI / 2);
    close(isoHeading(0, -1, turn), camera - Math.PI / 2);
    close(isoHeading(1, 1, turn), camera + Math.PI / 4);
  }
  assert.equal(isoHeading(0, 0, 2), null);
  close(isoView(1) - isoView(0), Math.PI / 2);
});

test("A szerelő arca finoman fordul be, a rövidebb irányba", () => {
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  assert.equal(FACE_TURN, 8);
  // negyed fordulat: 0,1 s alatt kb. 55%, 0,5 s alatt 98% felett
  let a = turnToward(0, Math.PI / 2, 0.1);
  assert.ok(Math.abs(a - (Math.PI / 2) * (1 - Math.exp(-0.8))) < 1e-9);
  for (let i = 0; i < 25; i++) a = turnToward(a, Math.PI / 2, 0.02);
  assert.ok(Math.abs(a - Math.PI / 2) < 0.03);
  // 170°-ról −170°-ra a 20 fokos rövidebb úton, nem visszafelé
  let b = turnToward((170 * Math.PI) / 180, (-170 * Math.PI) / 180, 0.05);
  assert.ok(Math.abs(wrap(b)) > (170 * Math.PI) / 180);
});
// 6. szakasz: helyzetfüggő E, kézbe vétel az inventoriból, utántöltés
test("Üres kézzel E: rögtön a pont panelje nyílik, benne az itt használható elemekkel", () => {
  let a = inventorySetup();
  a.g.carried.boxes[0] = 2;
  a.setNear("O1");
  a.act();
  assert.equal(G.view, "node");
  assert.equal(a.getHand(), "");
  assert.ok(!a.node("O1").box, "üres kézzel nem épít");
  assert.match(
    ui.innerHTML,
    /data-action="equipAndAct" data-args='\["box",0\]'/,
  );
  assert.doesNotMatch(ui.innerHTML, /Hozz kötődobozt/);
  a.g.carried.boxes[0] = 0;
  a.act();
  assert.match(ui.innerHTML, /Hozz kötődobozt/);
});
test("Kézben levő eszközzel E: a pont panelje más elemet is kínál", () => {
  let a = inventorySetup();
  a.g.carried.cables = [1, 0, 0, 0];
  a.g.carried.boxes[0] = 1;
  a.equip("box", 0);
  a.setNear("KP");
  a.useKey();
  assert.equal(G.view, "node");
  assert.match(
    ui.innerHTML,
    /data-action="equipAndAct" data-args='\["cable",0\]'/,
  );
});
test("Kézben levő eszközt használ, lerakás után a következő azonos elem kerül kézbe", () => {
  let a = inventorySetup();
  a.g.carried.boxes[0] = 2;
  a.equip("box", 0);
  a.setNear("O1");
  a.act();
  assert.equal(a.node("O1").box, true);
  assert.equal(a.g.carried.boxes[0], 1);
  assert.equal(a.getHand(), "Doboz", "utántöltés az inventoriból");
  const pit = a.g.nodes.find((n) => n.t == "A" && !n.box);
  a.setNear(pit.id);
  a.act();
  assert.equal(pit.box, true);
  assert.equal(a.g.carried.boxes[0], 0);
  assert.equal(a.getHand(), "", "elfogyott: üres a kéz");
});
test("Kábel lerakása után azonos kábel kerül kézbe, amíg van az inventoriban", () => {
  let a = inventorySetup();
  a.g.carried.cables = [0, 0, 2, 0];
  a.setNear("KP");
  a.act();
  assert.equal(G.view, "node", "üres kézzel nem indul azonnal kábel");
  assert.equal(a.getStart(), null);
  a.equip("cable", 2);
  a.act();
  assert.equal(a.getStart(), "KP");
  a.setNear("O1");
  a.act();
  assert.equal(a.g.edges.length, 1);
  assert.equal(a.getHand(), "Kábel 2×6");
  assert.equal(a.g.carried.cables[2], 1);
  a.act();
  assert.equal(a.getStart(), "O1");
  a.setNear("H1");
  a.act();
  assert.equal(a.g.edges.length, 2);
  assert.equal(a.g.carried.cables[2], 0);
  assert.equal(a.getHand(), "");
});
test("Más elem kézbe vétele az inventoriból cseréli a kézben levőt", () => {
  let a = inventorySetup();
  a.g.carried.cables = [1, 0, 0, 0];
  a.g.carried.boxes[0] = 1;
  a.equip("box", 0);
  a.showCarried();
  assert.equal(G.view, "inventory");
  a.equip("cable", 0);
  assert.equal(a.getHand(), "Kábel 1×1");
  a.setNear("O1");
  a.act();
  assert.ok(!a.node("O1").box, "a kábelt használja, nem a dobozt");
});
test("Üres kézzel E: háznál, használható eszköz nélkül vizsgálat", () => {
  let a = inventorySetup();
  a.g.carried.cables = [0, 1, 0, 0];
  a.setNear("H4");
  a.act();
  assert.equal(G.view, "node");
  // betáplálatlan oszlopnál kábel nem indítható, doboz nincs: vizsgálat
  a.setNear("O1");
  a.act();
  assert.equal(G.view, "node");
  a.g.carried.cables = [0, 0, 0, 0];
  a.setNear("KP");
  a.act();
  assert.equal(G.view, "node");
});
test("E az autó hátuljánál, pont nélkül: kinyitja a hátsó ajtót és a raktárképernyőt", () => {
  let a = inventorySetup();
  a.setDoor(false);
  G.mode = 1;
  a.useKey();
  assert.equal(G.doorOpen, true);
  assert.equal(G.view, "bag", "FPS-ben is az egyetlen raktárképernyő nyílik");
  G.mode = 2;
  a.useKey();
  assert.equal(G.doorOpen, true);
  assert.equal(G.view, "bag");
  // pont közelében a pont az elsődleges
  a.setNear("KP");
  a.g.carried.cables = [0, 0, 0, 0];
  a.useKey();
  assert.equal(G.view, "node");
});
test("Raktárképernyő: két oldal, mindkettőn kábelek, osztók, kötésszerelvények", () => {
  let a = inventorySetup();
  G.mode = 1;
  a.inventory("splitter");
  const html = ui.innerHTML;
  for (const side of ["stock", "carried"]) {
    const part = html.split('data-store="' + side + '"')[1];
    assert.match(
      part,
      /data-group="cable"[\s\S]*data-group="splitter"[\s\S]*data-group="box"/,
    );
  }
  // minden slot látszik, a célzott csoport kiemelve
  assert.equal(html.match(/class="slot[ "]/g).length, 22);
  assert.match(html, /class="group focus" data-group="splitter"/);
  const groups = a.slotGroups(a.g, "stock");
  assert.deepEqual(
    groups.map((g) => [g.key, g.title, g.slots.length]),
    [
      ["cable", "Kábelek", 4],
      ["splitter", "Osztók", 6],
      ["box", "Kötésszerelvények", 1],
    ],
  );
});
test("Mozgatás a raktér és az inventori között mindkét irányban", () => {
  let a = inventorySetup();
  const stock = a.g.stock[1],
    boxes = a.g.boxes,
    fbt = a.g.splitFBT[2];
  a.dropSlot(["cable", 1, 0], "stock", "carried");
  a.dropSlot(["box", 0, 0], "stock", "carried");
  a.dropSlot(["splitter", 2, 1], "stock", "carried");
  assert.equal(a.g.stock[1], stock - 1);
  assert.equal(a.g.carried.cables[1], 1);
  assert.equal(a.g.boxes, boxes - 1);
  assert.equal(a.g.carried.boxes[0], 1);
  assert.equal(a.g.splitFBT[2], fbt - 1);
  assert.equal(a.g.carried.splitters[1][2], 1);
  assert.equal(G.view, "bag", "a képernyő nyitva marad");
  a.dropSlot(["cable", 1, 0], "carried", "stock");
  a.dropSlot(["splitter", 2, 1], "carried", "stock");
  assert.equal(a.g.stock[1], stock);
  assert.equal(a.g.splitFBT[2], fbt);
  // ugyanarra az oldalra ejtve nem mozdul
  a.dropSlot(["box", 0, 0], "carried", "carried");
  assert.equal(a.g.carried.boxes[0], 1);
});

test("Pászma–pászma húzás: a szabad szálpárok 1:1-ben kötődnek, egy visszavonással", () => {
  let a = inventorySetup(),
    n = a.node("O1");
  a.setSel("O1");
  a.g.edges.push(
    { id: 91, a: "KP", b: "O1", k: 3 },
    { id: 92, a: "O1", b: "H1", k: 3 },
  );
  n.tray = { left: 91, right: 92 };
  n.links = [["K91·P2·Sz3", "CUT", "Vágott"]];
  const before = n.links.length;
  // jobbról balra húzva is bal→jobb irányú kötések jönnek
  a.trayPaszmaPair(1, 1, 0, 2);
  const made = n.links.slice(before);
  assert.equal(made.length, 5, "a vágott Sz3 kimarad");
  assert.deepEqual(made[0], ["K91·P2·Sz1", "K92·P1·Sz1", "Átmenő"]);
  assert.ok(!made.some((l) => l[0] == "K91·P2·Sz3"));
  a.trayUndo(n);
  assert.equal(n.links.length, before);
  // azonos oldal: elutasítva
  a.trayPaszmaPair(0, 1, 0, 2);
  assert.equal(n.links.length, before);
  assert.match(a.getMessage(), /két oldal/);
  // nincs szabad pár: üzenet, nincs változás
  a.trayPaszmaPair(0, 1, 1, 1);
  const full = n.links.length;
  a.trayPaszmaPair(0, 1, 1, 1);
  assert.equal(n.links.length, full);
  assert.match(a.getMessage(), /Nincs szabad pár/);
});
// Hiba: az utántöltés óta a kézben marad a kábel, és a pont E-je új kábelt
// indított, így a pontvizsgálat (és benne a Bontás) elérhetetlen volt.
test("Kézben levő kábellel is bontható az oszlopra helyezett kábel (E: pont kezelése)", () => {
  let a = inventorySetup();
  a.g.carried.cables = [0, 0, 3, 0];
  a.equip("cable", 2);
  a.setNear("KP");
  a.act();
  a.setNear("O1");
  a.act();
  assert.equal(a.g.edges.length, 1);
  assert.equal(a.getHand(), "Kábel 2×6", "utántöltés: kábel a kézben");
  a.useKey();
  assert.equal(a.getStart(), null, "az E nem indít új kábelt");
  assert.equal(G.view, "node");
  assert.match(ui.innerHTML, /data-action="askCut"[^>]*data-args='\[1\]'/);
  a.askCut(1);
  assert.match(ui.innerHTML, /data-action="cut"[^>]*data-args='\[1\]'/);
  const stock = a.g.stock[2],
    carried = a.g.carried.cables[2];
  a.cut(1);
  assert.equal(a.g.edges.length, 0);
  assert.equal(
    a.g.carried.cables[2],
    carried + 1,
    "a kábeldob az inventoriba kerül",
  );
  assert.equal(a.g.stock[2], stock, "a raktár nem változik");
  // a kattintás (alapakció) továbbra is a kézben levő kábelt használja
  a.act();
  assert.equal(a.getStart(), null, "betáp nélküli oszlopról nem indul");
  a.setNear("KP");
  a.act();
  assert.equal(a.getStart(), "KP");
});
// 12 lakásos ház: a bekötéskor automatikus lakáselosztó doboz kerül rá, és a
// kábel 1–12. szála a 1–12. lakásra fut.
function flatSetup(apartments, cableK) {
  let a = inventorySetup(),
    house = a.node("H4");
  house.apartments = apartments;
  a.g.carried.cables = [0, 0, 0, 0];
  a.g.carried.cables[3] = 1;
  a.g.carried.cables[cableK] += 1;
  const boxes = a.g.carried.boxes[0];
  a.equip("cable", 3);
  a.setNear("KP");
  a.act();
  a.setNear("O1");
  a.act();
  a.equip("cable", cableK);
  a.act();
  a.setNear(house.id);
  a.act();
  const link = (fibers) =>
    (a.node("O1").links = fibers.map((f) => [
      "K1·P" + (1 + Math.floor((f - 1) / 6)) + "·Sz" + (1 + ((f - 1) % 6)),
      "K2·P" + (1 + Math.floor((f - 1) / 6)) + "·Sz" + (1 + ((f - 1) % 6)),
    ]));
  return { ...a, house, boxes, link };
}
const range = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
test("Ház bekötésekor automatikus lakáselosztó doboz kerül a házra", () => {
  let a = flatSetup(12, 2);
  assert.equal(a.g.edges.length, 2);
  assert.equal(a.house.box, true);
  assert.equal(a.house.boxType, "Lakáselosztó");
  assert.match(a.house.boxId, /^P\d+$/);
  assert.equal(a.g.carried.boxes[0], a.boxes, "nem fogy kötődoboz");
  assert.deepEqual(network.apartmentFibers(a.house).slice(0, 2), [
    "K2·P1·Sz1",
    "K2·P1·Sz2",
  ]);
});
test("12 lakásos ház 12 szállal, a megfelelő szálakon aktív", () => {
  let a = flatSetup(12, 3);
  a.link(range(1, 12));
  a.trace();
  assert.equal(a.activeAt("H4"), true);
  assert.equal(network.litApartments(a.house).length, 12);
  a.setNear("H4");
  a.inspect(a.house);
  assert.match(ui.innerHTML, /Lakáselosztó/);
  assert.match(ui.innerHTML, /12 \/ 12 lakás/);
});
test("12 lakásos ház nem aktív, ha a jel nem a lakások szálain érkezik", () => {
  let a = flatSetup(12, 3);
  a.link(range(13, 24)); // 12 élő szál, de a P3–P4 pászmán
  a.trace();
  assert.equal(network.receivedFibers(a.house).length, 12);
  assert.equal(a.activeAt("H4"), false);
  a.link(range(1, 11)); // egy lakás szála hiányzik
  a.trace();
  assert.equal(a.activeAt("H4"), false);
  assert.equal(network.litApartments(a.house).length, 11);
});
test("Régi mentés doboz nélküli háza a régi szabállyal aktív marad", () => {
  let { g, node, trace, activeAt } = setup(),
    house = node("H4");
  house.apartments = 12;
  delete house.box;
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 3 },
    { id: 2, a: "O1", b: "H4", k: 3 },
  ];
  node("O1").links = range(13, 24).map((f) => [
    "K1·P" + (1 + Math.floor((f - 1) / 6)) + "·Sz" + (1 + ((f - 1) % 6)),
    "K2·P" + (1 + Math.floor((f - 1) / 6)) + "·Sz" + (1 + ((f - 1) % 6)),
  ]);
  trace();
  assert.equal(activeAt("H4"), true);
});
test("Az alsó sáv a kattintás és az E valódi műveletét mondja", () => {
  let a = inventorySetup();
  a.g.carried.cables = [0, 0, 2, 0];
  a.g.carried.boxes[0] = 1;
  G.mode = 2;
  a.setNear("KP");
  assert.equal(a.clickLabel(), "KP kezelése");
  a.equip("cable", 2);
  assert.equal(a.clickLabel(), "Kábel indítása");
  assert.equal(a.eLabel(), "KP kezelése");
  a.act();
  a.setNear("O1");
  assert.equal(a.clickLabel(), "Kábel rögzítése");
  assert.equal(a.eLabel(), "Kábel rögzítése");
  a.act();
  a.equip("box", 0);
  assert.equal(a.clickLabel(), "Kötődoboz felszerelése");
  a.setNear("H4");
  assert.equal(a.clickLabel(), "Itt nem használható");
  a.equip("none", 0);
  assert.equal(a.clickLabel(), "Vizsgálat");
  a.setNear(null);
  G.near = null;
  a.setDoor(false);
  assert.equal(a.clickLabel(), "Hátsó ajtó nyitása");
  a.setDoor(true);
  assert.equal(a.eLabel(), "Raktér");
  a.setPosition(5);
  assert.equal(a.clickLabel(), null);
});
// A ház vizsgálata megmutatja a KP-tól a házig tartó kábelutat szakaszonként
// (élő / összes szál) és azt a pontot, ahol a jel megakad.
function pathSetup() {
  let { g, node, trace } = setup(),
    house = node("H4");
  house.apartments = 12;
  g.edges = [
    { id: 1, a: "KP", b: "O1", k: 3 },
    { id: 2, a: "O1", b: "O2", k: 2 },
    { id: 3, a: "O2", b: "H4", k: 2 },
  ];
  const pass = (from, to, n) =>
    range(1, n).map((f) => [
      "K" +
        from +
        "·P" +
        (1 + Math.floor((f - 1) / 6)) +
        "·Sz" +
        (1 + ((f - 1) % 6)),
      "K" +
        to +
        "·P" +
        (1 + Math.floor((f - 1) / 6)) +
        "·Sz" +
        (1 + ((f - 1) % 6)),
    ]);
  return { g, node, trace, house, pass };
}
test("Jelút: teljes bekötésnél nincs megakadás, szakaszonként 12 / 12", () => {
  let { node, trace, house, pass } = pathSetup();
  node("O1").links = pass(1, 2, 12);
  node("O2").links = pass(2, 3, 12);
  trace();
  const path = network.signalPath(house);
  assert.deepEqual(
    path.hops.map((h) => [h.e.id, h.live, h.total]),
    [
      [1, 24, 24],
      [2, 12, 12],
      [3, 12, 12],
    ],
  );
  assert.equal(path.stop, null);
});
test("Jelút: a központ utáni oszlopon hiányzó kötés ott jelzi a megakadást", () => {
  let { node, trace, house, pass } = pathSetup();
  node("O1").links = pass(1, 2, 3); // csak 3 szál kifejtve
  node("O2").links = pass(2, 3, 12);
  trace();
  const path = network.signalPath(house);
  assert.deepEqual(
    path.hops.map((h) => h.live),
    [24, 3, 3],
  );
  assert.equal(path.stop.at, "O1");
  assert.match(path.stop.text, /O1/);
  assert.match(path.stop.text, /K2/);
  equipmentInspect(house);
  assert.match(ui.innerHTML, /A jel elakadási pontja: O1/);
  assert.match(ui.innerHTML, /K2 · O1 → O2 · 3 \/ 12/);
});
test("Jelút: szakadt kábel és kevés szálú betáp", () => {
  let { g, node, trace, house, pass } = pathSetup();
  node("O1").links = pass(1, 2, 12);
  node("O2").links = pass(2, 3, 12);
  g.edges[1].bad = true;
  trace();
  let path = network.signalPath(house);
  assert.equal(path.stop.at, "O1");
  assert.match(path.stop.text, /K2 szakadt/);
  g.edges[1].bad = false;
  g.edges[0].k = 1; // 1×4 betáp osztó nélkül: legfeljebb 4 szál
  node("O1").links = pass(1, 2, 4);
  trace();
  path = network.signalPath(house);
  assert.equal(path.stop.at, "O1");
  assert.match(path.stop.text, /K1/);
  assert.match(path.stop.text, /osztó/);
});
function equipmentInspect(n) {
  equipment.inspect(n);
}

// Pontképernyő: KP → O1 (K1), O1 → O2 (K2), O2 → H4 (K3), átmenő kötésekkel.
function chainSetup() {
  const a = inventorySetup();
  a.node("H4").apartments = 1;
  delete a.node("H4").box;
  a.node("O1").box = true;
  a.g.edges.push(
    { id: 1, a: "KP", b: "O1", k: 0 },
    { id: 2, a: "O1", b: "O2", k: 0 },
    { id: 3, a: "O2", b: "H4", k: 0 },
  );
  a.node("O1").links = [["K1·P1·Sz1", "K2·P1·Sz1"]];
  a.node("O2").links = [["K2·P1·Sz1", "K3·P1·Sz1"]];
  a.trace();
  return a;
}
const rowOf = (id) =>
  [...ui.innerHTML.matchAll(/<li class="cable-row[^"]*"[^>]*>[\s\S]*?<\/li>/g)]
    .map((m) => m[0])
    .find((r) => r.includes('data-cable="' + id + '"'));
test("Pontképernyő: fejlécben állapot és kötéstálca ikon, nincs felszerelés-gomb", () => {
  const a = chainSetup();
  assert.equal(a.activeAt("H4"), true);
  a.inspect(a.node("O1"));
  const head = ui.innerHTML.match(/<div class="panel-head">[\s\S]*?<\/div>/)[0];
  assert.match(head, /O1/);
  assert.match(head, /class="signal on"[^>]*>[^<]*Van jel/);
  assert.match(head, /data-action="tray"/);
  assert.doesNotMatch(ui.innerHTML, /Felszerelés kiválasztása/);
  assert.doesNotMatch(ui.innerHTML, /data-action="showCarried"/);
  a.inspect(a.node("O3"));
  const head3 = ui.innerHTML.match(
    /<div class="panel-head">[\s\S]*?<\/div>/,
  )[0];
  assert.match(head3, /class="signal off"[^>]*>[^<]*Nincs jel/);
  assert.doesNotMatch(head3, /data-action="tray"/, "doboz nélkül nincs tálca");
});
test("Pontképernyő: kábelsorok típusikonnal, iránnyal és törlés ikonnal", () => {
  const a = chainSetup();
  a.inspect(a.node("O1"));
  const feed = rowOf(1),
    next = rowOf(2);
  assert.ok(feed && next, "minden kábel egy sor");
  assert.equal(rowOf(3), undefined, "más pont kábele nincs a listán");
  assert.match(feed, /<svg/);
  assert.match(feed, /K1/);
  assert.match(feed, /központ → O1/);
  assert.match(feed, /bejövő/);
  assert.match(next, /O1 → O2/);
  assert.match(next, /kimenő/);
  assert.match(next, /data-action="askCut"[^>]*data-args='\[2\]'/);
  assert.match(feed, /data-action="askCut"[^>]*data-args='\[1\]'/);
});
test("Kábeltörlés: megerősítés nélkül nincs törlés", () => {
  const a = chainSetup();
  a.setSel("O1");
  a.askCut(2);
  assert.equal(a.g.edges.length, 3, "a kérdés még nem töröl");
  assert.match(ui.innerHTML, /K2/);
  assert.match(ui.innerHTML, /O1/);
  assert.match(ui.innerHTML, /O2/);
  assert.match(ui.innerHTML, /data-action="cut"[^>]*data-args='\[2\]'/);
  assert.match(ui.innerHTML, /data-action="inspectSel"/);
  a.inspectSel();
  assert.equal(a.g.edges.length, 3, "Mégse: megmarad");
  assert.equal(G.view, "node");
  assert.equal(a.node("O2").links.length, 1);
});
test("Kábeltörlés után mindkét végén nincs szálkötés, a ház inaktív", () => {
  const a = chainSetup();
  a.setSel("O1");
  a.askCut(2);
  a.cut(2);
  assert.deepEqual(
    a.g.edges.map((e) => e.id),
    [1, 3],
    "továbbmenő kábel mellett is törölhető",
  );
  assert.equal(a.node("O1").links.length, 0, "a kábel eleje");
  assert.equal(a.node("O2").links.length, 0, "a kábel vége");
  assert.equal(a.activeAt("H4"), false);
  assert.equal(a.activeAt("O2"), false);
  assert.equal(G.view, "node");
  assert.equal(rowOf(2), undefined);
});

// Vágott jelölés: a szálra (3D-ben a lezáróra) kattintva kijelölhető, és a
// helyzetérzékeny menüben csak az eltávolítás szerepel.
function cutSetup() {
  const a = inventorySetup();
  a.transfer("splitter", 0, 0, 1);
  a.node("O1").box = true;
  a.g.edges.push({ id: 1, a: "KP", b: "O1", k: 2 });
  a.setSel("O1");
  a.trayCut("K1·P1·Sz1");
  return a;
}
const menuItems = (html) =>
  [...html.matchAll(/role="menuitem"[^>]*>([\s\S]*?)<\/button>/g)].map((m) =>
    m[1].replace(/<[^>]+>/g, ""),
  );
test("Vágott szálra kattintva kijelölés, a menüben csak az eltávolítás", () => {
  const a = cutSetup(),
    n = a.node("O1");
  a.trayPort("K1·P1·Sz1", 0);
  assert.equal(G.chosen, "K1·P1·Sz1");
  assert.doesNotMatch(a.getMessage(), /foglalt/);
  const html = a.trayMenu(n);
  assert.deepEqual(menuItems(html), ["Vágott jelölés eltávolítása"]);
  assert.match(html, /data-action="trayUncut"[^>]*data-args='\["K1·P1·Sz1"\]'/);
  // szabad szálnál a menü változatlan: vágottként jelölés és osztó
  G.chosen = "K1·P1·Sz2";
  G.trayChosenSide = 0;
  const free = menuItems(a.trayMenu(n));
  assert.equal(free[0], "Vágottként jelölés");
  assert.ok(free.some((t) => /PLC 1:/.test(t)));
  assert.ok(!free.includes("Vágott jelölés eltávolítása"));
  // újra rákattintva elenged
  G.chosen = "K1·P1·Sz1";
  a.trayPort("K1·P1·Sz1", 0);
  assert.equal(G.chosen, "");
});
test("Vágott jelölés eltávolítása: a szál szabad, visszavonható", () => {
  const a = cutSetup(),
    n = a.node("O1");
  a.trayPort("K1·P1·Sz1", 0);
  a.trayUncut("K1·P1·Sz1");
  assert.equal(n.links.length, 0);
  assert.equal(G.chosen, "", "a kijelölés megszűnik");
  a.trayUndo(n);
  assert.deepEqual(n.links, [["K1·P1·Sz1", "CUT", "Vágott"]]);
  // kötött szálra nem vonatkozik
  n.links = [["K1·P1·Sz2", "K9·P1·Sz1", "Átmenő"]];
  a.trayUncut("K1·P1·Sz2");
  assert.equal(n.links.length, 1);
});

const planner = await import("../src/planner.js");
test("győzelem egyszer: won beáll, onWin egyszer hívódik", () => {
  town.freshLevel("easy");
  const built = planner.buildPlan(G.g, G.g.plan);
  G.g = built;
  let calls = 0;
  G.onWin = () => calls++;
  try {
    network.trace();
    assert.ok(built.won > 0);
    assert.equal(calls, 1);
    const removed = built.edges.pop();
    network.trace();
    built.edges.push(removed);
    network.trace();
    assert.equal(calls, 1);
  } finally {
    G.onWin = undefined;
  }
});

test("betöltéskor nincs utólagos panel: onWin nélkül csendben beáll a won", () => {
  town.freshLevel("easy");
  const built = planner.buildPlan(G.g, G.g.plan);
  G.g = built;
  G.onWin = undefined;
  network.trace();
  assert.ok(built.won > 0);
});

test("hiányos pálya: nincs győzelem, a trace kiszámolja a G.shortage-et", () => {
  town.freshLevel("easy");
  network.trace();
  assert.equal(G.g.won, undefined);
  assert.equal(G.shortage, false);
  G.g.stock = [0, 0, 0, 0];
  network.trace();
  assert.equal(G.shortage, true);
});

// A kötődoboz leszerelése az oszlopról vagy aknáról: a pontképernyő ikonjával,
// megerősítés után; a szálkötések megszűnnek, az osztók és a doboz visszakerül
// az inventoriba, a kábelek a ponton maradnak.
test("Kötődoboz leszerelése: ikon a pontképernyőn, megerősítés nélkül nem szerel le", () => {
  const a = chainSetup();
  a.inspect(a.node("O1"));
  assert.match(ui.innerHTML, /data-action="askUnbox"/);
  a.askUnbox();
  assert.equal(a.node("O1").box, true, "a kérdés még nem szerel le");
  assert.match(ui.innerHTML, /data-action="unbox"/);
  assert.match(ui.innerHTML, /data-action="inspectSel"/);
  a.inspectSel();
  assert.equal(a.node("O1").box, true, "Mégse: marad");
  assert.equal(a.node("O1").links.length, 1);
  // doboz nélküli ponton és a ház lakáselosztóján nincs leszerelés
  a.inspect(a.node("O3"));
  assert.doesNotMatch(ui.innerHTML, /data-action="askUnbox"/);
  a.node("H4").box = true;
  a.inspect(a.node("H4"));
  assert.doesNotMatch(ui.innerHTML, /data-action="askUnbox"/);
});
test("Kötődoboz leszerelése: a doboz és az osztók az inventoriba, a kötések megszűnnek", () => {
  const a = chainSetup();
  const before = a.g.carried.boxes[0];
  a.setSel("O1");
  a.askUnbox();
  a.unbox();
  const n = a.node("O1");
  assert.ok(!n.box, "nincs doboz");
  assert.equal(n.boxId, undefined);
  assert.equal(n.links.length, 0, "a szálkötések megszűntek");
  assert.equal(a.g.carried.boxes[0], before + 1, "a doboz az inventoriba");
  assert.equal(a.g.edges.length, 3, "a kábelek maradnak");
  assert.equal(a.activeAt("H4"), false);
  assert.equal(G.view, "node");
  assert.doesNotMatch(ui.innerHTML, /data-action="askUnbox"/);
});
