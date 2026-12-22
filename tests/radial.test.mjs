import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const R = await import("../src/radial.js");

const { G } = await import("../src/state.js");
const { actions } = await import("../src/actions.js");

const base = {
  ride: false,
  start: null,
  hand: "",
  carried: { cables: [2, 0, 1, 0], boxes: [1] },
  near: null,
};
const ids = (st) => R.radialItems({ ...base, ...st }).map((x) => x.id);

const items = (st) => R.radialItems({ ...base, ...st });
const by = (st, id) =>
  items(st)
    .flatMap((x) => [x, ...(x.children || [])])
    .find((x) => x.id == id);
const pole = (more) => ({
  near: { id: "O1", t: "O", box: false, fed: false, cables: [], ...more },
});

test("belső gyűrű: öt cikk, mindig ugyanazon a helyen", () => {
  const order = ["cable", "box", "empty", "inspect", "tray"];
  for (const st of [
    {},
    { hand: "Doboz" },
    { carried: { cables: [0, 0, 0, 0], boxes: [0] } },
    pole({ box: true, fed: true, cables: [1, 2] }),
    { near: { id: "H1", t: "H", box: true, fed: true, cables: [3] } },
  ])
    assert.deepEqual(ids(st), order);
});

test("ami nem használható, halvány, és megmondja az okát", () => {
  const none = { carried: { cables: [0, 0, 0, 0], boxes: [0] } };
  assert.match(by(none, "cable").off, /nincs nálad/);
  assert.match(by(none, "box").off, /nincs nálad/);
  assert.match(by({}, "empty").off, /már üres/);
  assert.ok(!by({ hand: "Doboz" }, "empty").off);
  assert.match(by({}, "inspect").off, /nincs pont/);
  assert.match(by({}, "tray").off, /nincs kötődoboz/);
  assert.ok(!by(pole({ box: true }), "tray").off);
  // a ház lakáselosztójának nincs tálcája, és nem szerelhető le
  const house = {
    near: { id: "H1", t: "H", box: true, fed: true, cables: [1] },
  };
  assert.ok(by(house, "tray").off);
  assert.ok(by(house, "unbox").off);
  assert.ok(by(house, "mount").off);
});

test("Kábel legyező: négy típus; betáplált pontnál indít, máshol kézbe ad", () => {
  const kids = by({}, "cable").children;
  assert.deepEqual(
    kids.map((k) => [k.name, !!k.off]),
    [
      ["Kábel 1×1", false],
      ["Kábel 1×4", true],
      ["Kábel 2×6", false],
      ["Kábel 4×6", true],
    ],
  );
  assert.deepEqual([kids[2].action, kids[2].args], ["equip", ["cable", 2]]);
  assert.equal(by(pole(), "cable2").action, "equip", "betáp nélkül nem indul");
  assert.equal(by(pole({ fed: true }), "cable2").action, "equipAndAct");
  assert.equal(
    by({ near: { id: "H1", t: "H", fed: true, cables: [] } }, "cable2").action,
    "equip",
    "házból nem indul kábel",
  );
  assert.equal(
    by({}, "cable").action,
    undefined,
    "a típust kívül kell választani",
  );
});

test("Kötődoboz: szabad oszlopon felszerel, máshol kézbe ad; a leszerelés kívül", () => {
  assert.equal(by(pole(), "box").action, "equipAndAct");
  assert.equal(by({}, "box").action, "equip");
  assert.ok(!by(pole(), "mount").off);
  assert.ok(by(pole(), "unbox").off);
  assert.ok(by(pole({ box: true }), "mount").off);
  assert.equal(by(pole({ box: true }), "unbox").action, "askUnboxNear");
  assert.ok(!by(pole({ box: true }), "unbox").off);
});

test("Pont legyező: a kábelek törlése, legfeljebb öt", () => {
  assert.deepEqual(by(pole(), "inspect").children, []);
  const cut = by(pole({ cables: [4, 7] }), "inspect").children;
  assert.deepEqual(
    cut.map((c) => [c.label, c.action, c.args]),
    [
      ["K4 törlése…", "askCutNear", [4]],
      ["K7 törlése…", "askCutNear", [7]],
    ],
  );
  assert.equal(
    by(pole({ cables: [1, 2, 3, 4, 5, 6, 7] }), "inspect").children.length,
    R.MAX_CUTS,
  );
});

test("minden cikk művelete létezik", () => {
  for (const st of [
    {},
    pole({ box: true, fed: true, cables: [1] }),
    { start: "O1" },
  ])
    for (const x of items(st).flatMap((i) => [i, ...(i.children || [])]))
      if (x.action)
        assert.equal(typeof actions[x.action], "function", x.action);
});

test("radiális cikkek: autóban semmi, kábellehelyezés közben csak a megszakítás", () => {
  assert.deepEqual(ids({ ride: true, hand: "Doboz" }), []);
  assert.deepEqual(
    ids({ start: "O1", hand: "Kábel 1×1", near: { id: "O2", t: "O" } }),
    ["cancel"],
  );
});

test("szögből cikk: a 0. felül, óramutató szerint, holt zóna", () => {
  assert.equal(R.sectorAt(0, -100, 4), 0);
  assert.equal(R.sectorAt(100, 0, 4), 1);
  assert.equal(R.sectorAt(0, 100, 4), 2);
  assert.equal(R.sectorAt(-100, 0, 4), 3);
  assert.equal(R.sectorAt(5, 5, 4), -1);
  assert.equal(R.sectorAt(100, 0, 0), -1);
});

test("mutató: a belső gyűrű iránya, kívül a legyező cikke", () => {
  const list = items({}),
    none = { sel: -1, sub: -1 },
    at = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
  // fent, belül: Kábel; a holt zónában marad, ami volt
  assert.deepEqual(R.pickRadial(list, none, 0, -100), { sel: 0, sub: -1 });
  const inFan = { sel: 0, sub: 2 };
  assert.deepEqual(R.pickRadial(list, inFan, 3, 3), inFan);
  // kívül a négy típus balról jobbra
  for (let i = 0; i < 4; i++)
    assert.deepEqual(
      R.pickRadial(
        list,
        { sel: 0, sub: -1 },
        ...at(R.fanAngle(list, 0, i), 190),
      ),
      { sel: 0, sub: i },
    );
  // vissza a belső gyűrűre: a legyezőn nincs kijelölés
  assert.deepEqual(R.pickRadial(list, inFan, 0, -100), { sel: 0, sub: -1 });
  // a legyezőn kívül a másik irány cikke nyílik (itt: Pont, legyező nélkül)
  assert.deepEqual(
    R.pickRadial(list, inFan, ...at((3 * 2 * Math.PI) / 5, 190)),
    {
      sel: 3,
      sub: -1,
    },
  );
});

test("WASD: A/D körbe, W kifelé az első használhatóra, S befelé", () => {
  const list = items({ carried: { cables: [0, 2, 1, 0], boxes: [1] } }),
    go = (from, keys) =>
      [...keys].reduce((s, k) => R.stepRadial(list, s, k), from),
    none = { sel: -1, sub: -1 };
  assert.deepEqual(go(none, "w"), { sel: 0, sub: -1 });
  assert.deepEqual(go(none, "d"), { sel: 1, sub: -1 });
  assert.deepEqual(go(none, "a"), { sel: 4, sub: -1 });
  assert.deepEqual(go(none, "wa"), { sel: 4, sub: -1 });
  assert.deepEqual(go(none, "waadd"), { sel: 0, sub: -1 });
  assert.deepEqual(go(none, "ww"), { sel: 0, sub: 1 }, "a 0 darabos kimarad");
  assert.deepEqual(go(none, "wwd"), { sel: 0, sub: 2 });
  assert.deepEqual(go(none, "wwddd"), { sel: 0, sub: 0 });
  assert.deepEqual(go(none, "wwds"), { sel: 0, sub: -1 });
  // legyező nélküli cikken a W nem lép; más billentyű nem hat
  assert.deepEqual(go({ sel: 4, sub: -1 }, "w"), { sel: 4, sub: -1 });
  assert.deepEqual(go({ sel: 1, sub: -1 }, "x"), { sel: 1, sub: -1 });
});

test("E elengedése: a kijelölt használhatót választja, különben nyitva marad", () => {
  let called = [];
  const list = [
      { id: "a", label: "A", action: "equip", args: ["none", 0] },
      { id: "b", label: "B", action: "equip", args: [], off: "nem lehet" },
      {
        id: "c",
        label: "C",
        children: [{ id: "d", label: "D", action: "equip", args: ["none", 0] }],
      },
    ],
    real = actions.equip,
    open = (sel, sub = -1) =>
      (G.radial = { items: list, sel, sub, vx: 0, vy: 0 });
  actions.equip = (...a) => called.push(a);
  try {
    for (const sel of [-1, 1, 2]) {
      open(sel);
      R.releaseRadial();
      assert.ok(G.radial, "nyitva marad: " + sel);
    }
    assert.equal(called.length, 0);
    // E a művelet nélküli cikken: a legyezőre lép; a tiltotton nyitva marad
    R.chooseRadial();
    assert.equal(G.radial.sub, 0);
    R.releaseRadial();
    assert.equal(G.radial, null);
    open(1);
    R.chooseRadial();
    assert.ok(G.radial);
    assert.match(G.notice, /nem lehet/);
    open(0);
    R.releaseRadial();
    assert.equal(G.radial, null);
    assert.equal(called.length, 2);
  } finally {
    actions.equip = real;
    G.radial = null;
  }
});

test("a közép szövege rövid sorokra törik", () => {
  assert.deepEqual(R.wrapText("nincs pont a közelben"), [
    "nincs pont a",
    "közelben",
  ]);
});

test("E rövid és hosszú nyomás", () => {
  assert.equal(R.HOLD_MS, 300);
  R.pressE(0);
  assert.equal(R.holdDue(200), false);
  assert.equal(R.releaseE(200), "short");
  R.pressE(1000);
  assert.equal(R.holdDue(1310), true);
  assert.equal(R.holdDue(1320), false, "csak egyszer jelez");
  assert.equal(R.releaseE(1400), "ring");
  assert.equal(R.releaseE(1500), "none");
  R.pressE(2000);
  R.cancelE();
  assert.equal(R.holdDue(2400), false);
  assert.equal(R.releaseE(2100), "none");
  // lenyomás nélküli felengedés
  assert.equal(R.releaseE(3000), "none");
});
