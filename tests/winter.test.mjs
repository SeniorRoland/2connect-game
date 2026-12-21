// Karácsonyi téma: mikor van, a beállítás tárolása, a színleképezés.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G, ui } = await import("../src/state.js");
const W = await import("../src/winter.js");

test("téma: decemberben automatikusan, a módok felülírják", () => {
  const { isChristmas } = W;
  assert.equal(isChristmas(new Date(2026, 10, 30, 23, 59), "auto"), false);
  assert.equal(isChristmas(new Date(2026, 11, 1, 0, 0), "auto"), true);
  assert.equal(isChristmas(new Date(2026, 11, 31, 23, 59), "auto"), true);
  assert.equal(isChristmas(new Date(2027, 0, 1, 0, 0), "auto"), false);
  assert.equal(isChristmas(new Date(2026, 6, 10), "on"), true);
  assert.equal(isChristmas(new Date(2026, 11, 24), "off"), false);
});

test("téma: winterOn a játék órája (clockOverride) és G.theme szerint", () => {
  G.theme = "auto";
  G.clockOverride = new Date(2026, 11, 24, 12).getTime();
  assert.equal(W.winterOn(), true);
  G.clockOverride = new Date(2026, 6, 24, 12).getTime();
  assert.equal(W.winterOn(), false);
  G.theme = "on";
  assert.equal(W.winterOn(), true);
  G.clockOverride = null;
  G.theme = "off";
});

test("téma: a beállítás beolvasása és mentése kivételtűrő", () => {
  const box = (v) => {
    const s = { v, getItem: (k) => (k == W.THEME_KEY ? s.v : null) };
    s.setItem = (k, x) => k == W.THEME_KEY && (s.v = x);
    return s;
  };
  assert.equal(W.THEME_KEY, "2connect.tema");
  assert.equal(W.readTheme(box("on")), "on");
  assert.equal(W.readTheme(box("xyz")), "auto");
  assert.equal(W.readTheme(box(null)), "auto");
  const thrower = {
    getItem() {
      throw new Error("sandbox");
    },
    setItem() {
      throw new Error("sandbox");
    },
  };
  assert.equal(W.readTheme(thrower), "auto");
  assert.doesNotThrow(() => W.writeTheme("on", thrower));
  const s = box("auto");
  W.writeTheme("off", s);
  assert.equal(s.v, "off");
});

test("téma: hó a füvön és a tetőn, más szín változatlan", () => {
  G.theme = "on";
  assert.equal(W.snowTint(0x91c972), W.SNOW);
  assert.equal(W.SNOW, 0xeef2f6);
  assert.equal(W.snowTint(0x86bd66), 0xdde4ec);
  assert.equal(W.snowTint(0x687889), 0x687889);
  assert.equal(W.roofTint(0xc45538, 0), 0xf4f6f9);
  assert.equal(W.roofTint(0xc45538, 1), 0xe4e9ef);
  G.theme = "off";
  assert.equal(W.snowTint(0x91c972), 0x91c972);
  assert.equal(W.roofTint(0xc45538, 1), 0xc45538);
});

test("a Menüben nincs hibaszimuláció, és nincs ilyen művelet", async () => {
  const { menu } = await import("../src/menu.js");
  const { actions } = await import("../src/actions.js");
  menu();
  assert.doesNotMatch(ui.innerHTML, /Hiba szimulálása|data-action="fault"/);
  assert.equal(actions.fault, undefined);
});

test("téma: a Menüben választható, a művelet menti és alkalmazza", async () => {
  const { menu } = await import("../src/menu.js");
  const { actions } = await import("../src/actions.js");
  G.theme = "off";
  menu();
  const html = ui.innerHTML;
  assert.doesNotMatch(html, /data-change=setTheme|<select/);
  const themes = [
    ...html.matchAll(
      /<button([^>]*)data-action="setTheme" data-args='\["(\w+)"\]'[^>]*>([^<]*)/g,
    ),
  ];
  assert.deepEqual(
    themes.map((m) => [m[2], m[3]]),
    [
      ["auto", "Automatikus"],
      ["on", "Mindig karácsony"],
      ["off", "Soha"],
    ],
  );
  const pressed = (h) =>
    [
      ...h.matchAll(
        /aria-pressed="true"[^>]*data-action="setTheme" data-args='\["(\w+)"/g,
      ),
    ].map((m) => m[1]);
  assert.deepEqual(pressed(html), ["off"]);
  actions.setTheme("on");
  assert.equal(G.theme, "on");
  assert.deepEqual(
    pressed(ui.innerHTML),
    ["on"],
    "az újrarajzolt menüben az új téma kiemelt",
  );
  actions.setTheme("bogus");
  assert.equal(G.theme, "auto");
  G.theme = "off";
});

// A kirajzolt kockák színei (renderer testHooks.cube: a 7. argumentum).
async function colorsOf(draw) {
  const { testHooks } = await import("../src/renderer.js");
  const seen = new Set();
  testHooks.cube = (...a) => seen.add(a[6]);
  try {
    draw();
  } finally {
    delete testHooks.cube;
  }
  return seen;
}

test("hó: télen fehér a talaj, nincs fűcsomó; kikapcsolva a régi", async () => {
  const town = await import("../src/town.js");
  const { drawTerrain } = await import("../src/props.js");
  const { grass } = await import("../src/scenery.js");
  town.fresh(8);
  G.theme = "on";
  let c = await colorsOf(() => drawTerrain(() => true));
  assert.ok(c.has(W.SNOW) && !c.has(0x91c972));
  assert.equal((await colorsOf(() => grass(0, 0, 0))).size, 0);
  // a telkek kertjének gyepe is havas
  const { drawLots } = await import("../src/props.js");
  G.me = { x: 0, y: 0 };
  c = await colorsOf(() =>
    drawLots(
      () => true,
      () => false,
    ),
  );
  assert.ok(c.has(W.SNOW) && !c.has(0x86c26a));
  G.theme = "off";
  c = await colorsOf(() =>
    drawLots(
      () => true,
      () => false,
    ),
  );
  assert.ok(c.has(0x86c26a));
  c = await colorsOf(() => drawTerrain(() => true));
  assert.ok(!c.has(W.SNOW) && c.has(0x91c972));
  assert.ok((await colorsOf(() => grass(0, 0, 0))).size > 0);
});

test("hó: télen havasak a tetők, a KP narancs teteje marad", async () => {
  const town = await import("../src/town.js");
  const { familyHouse } = await import("../src/props.js");
  town.fresh(8);
  const n = G.g.nodes.find((q) => q.t == "H" && q.lot != null && q.roof);
  const tile = parseInt(n.roof.slice(1), 16);
  G.theme = "on";
  let c = await colorsOf(() => familyHouse(n));
  assert.ok(c.has(W.ROOF_SNOW[0]) && !c.has(tile));
  G.theme = "off";
  c = await colorsOf(() => familyHouse(n));
  assert.ok(c.has(tile) && !c.has(W.ROOF_SNOW[0]));
});

// A forgatott téglalap sarkai, [x, y, a, hu, hv] alakban.
const corners = ([x, y, a, hu, hv]) =>
  [
    [hu, hv],
    [-hu, hv],
    [hu, -hv],
    [-hu, -hv],
  ].map(([u, v]) => [
    x + u * Math.cos(a) - v * Math.sin(a),
    y + u * Math.sin(a) + v * Math.cos(a),
  ]);

test("főtér: a fa és a bódék a téren, szabad helyen, hálózati ponttól távol", async () => {
  const { LAYOUT, PROP_FOOTPRINT, WINTER_PROPS } = await import(
    "../src/layout.js"
  );
  const town = await import("../src/town.js");
  town.fresh(8);
  G.theme = "off";
  const plaza = LAYOUT.props.find((p) => p.type == "plaza"),
    [phu, phv] = PROP_FOOTPRINT.plaza,
    box = (p) => [p.x, p.y, p.a, ...PROP_FOOTPRINT[p.type]];
  assert.deepEqual(WINTER_PROPS.map((p) => p.type).sort(), [
    "stall",
    "stall",
    "xmastree",
  ]);
  assert.deepEqual(
    WINTER_PROPS.filter((p) => p.goods)
      .map((p) => p.goods)
      .sort(),
    ["kurtos", "wine"],
  );
  const solids = town.solidBoxes(),
    nodes = [...LAYOUT.poles, ...LAYOUT.pits];
  for (const p of WINTER_PROPS) {
    for (const [x, y] of corners(box(p))) {
      assert.ok(
        Math.abs(x - plaza.x) <= phu && Math.abs(y - plaza.y) <= phv,
        p.type,
      );
      // a járda felőli (déli, kisebb y) széltől legalább 0,4
      assert.ok(y >= plaza.y - phv + 0.4, p.type + " a járda mellett");
      assert.ok(town.solidDistance(x, y) > 0.05, p.type + " szilárd tárgyon");
    }
    assert.ok(town.solidDistance(p.x, p.y) > 0.05);
    for (const [x, y] of nodes) assert.ok(Math.hypot(x - p.x, y - p.y) >= 0.6);
    for (const q of WINTER_PROPS)
      if (q !== p)
        assert.ok(
          Math.hypot(q.x - p.x, q.y - p.y) >
            Math.hypot(...PROP_FOOTPRINT[p.type]) +
              Math.hypot(...PROP_FOOTPRINT[q.type]) -
              0.25,
        );
  }
  assert.equal(solids.length, town.solidBoxes().length);
});

test("főtér: a fa és a bódék csak télen szilárdak, a telekindexek maradnak", async () => {
  const { WINTER_PROPS } = await import("../src/layout.js");
  const town = await import("../src/town.js");
  town.fresh(8);
  const tree = WINTER_PROPS.find((p) => p.type == "xmastree");
  G.theme = "off";
  const off = town.solidBoxes();
  assert.ok(town.solidDistance(tree.x, tree.y) > 0);
  G.theme = "on";
  const on = town.solidBoxes();
  assert.ok(town.solidDistance(tree.x, tree.y) < 0);
  assert.equal(on.length, off.length + WINTER_PROPS.length);
  assert.deepEqual(on.slice(0, off.length), off);
  G.theme = "off";
});

test("főtér: télen kirajzolódik a fenyő és a bódék előtetője", async () => {
  const town = await import("../src/town.js");
  const { drawProps } = await import("../src/props.js");
  town.fresh(8);
  G.theme = "on";
  let c = await colorsOf(() => drawProps(() => true));
  assert.ok(c.has(0x2f6b3a) && c.has(0xd23a3a));
  G.theme = "off";
  c = await colorsOf(() => drawProps(() => true));
  assert.ok(!c.has(0x2f6b3a) && !c.has(0xd23a3a));
});

test("főtér: télen két árus áll a bódéban, egyébként nincsenek kint", async () => {
  const town = await import("../src/town.js");
  const P = await import("../src/population.js");
  const { WINTER_PROPS } = await import("../src/layout.js");
  G.clockOverride = new Date(2026, 11, 20, 12).getTime();
  G.theme = "on";
  town.fresh(8);
  G.view = "play";
  P.walk(0);
  const vendors = G.people.filter((o) => o.vendor);
  assert.equal(vendors.length, 2);
  for (const v of vendors) {
    assert.ok(!v.hidden);
    const s = WINTER_PROPS.find((p) => p.goods == v.vendor);
    assert.ok(Math.hypot(v.x - s.x, v.y - s.y) < 0.3);
  }
  assert.ok(G.people.filter((o) => !o.kind).length <= P.MAX_HUMANS);
  G.theme = "off";
  P.walk(0.1);
  assert.ok(vendors.every((v) => v.hidden));
  G.theme = "on";
  P.walk(0.1);
  assert.ok(vendors.every((v) => !v.hidden));
  // a vásár este is nyitva
  G.clockOverride = new Date(2026, 11, 20, 19).getTime();
  P.walk(0.1);
  assert.ok(vendors.every((v) => !v.hidden));
  G.theme = "off";
  G.clockOverride = null;
});

test("főtér: télen jóval több járókelő (vásárlók, sétálók a fenyő körül)", async () => {
  const town = await import("../src/town.js");
  const P = await import("../src/population.js");
  const plaza = () =>
    G.people.filter((o) => !o.kind && !o.hidden && o.area == "plaza").length;
  G.clockOverride = new Date(2026, 11, 20, 12).getTime();
  G.theme = "off";
  town.fresh(8);
  G.view = "play";
  G.populationMap = null;
  P.walk(0);
  const summer = plaza();
  assert.ok(summer >= 7, "nyáron is több: " + summer);
  G.theme = "on";
  G.populationMap = null;
  P.walk(0);
  const winter = plaza();
  assert.ok(winter >= summer + 7, `télen ${winter}, egyébként ${summer}`);
  assert.ok(G.people.filter((o) => o.buyer).length >= 2, "vásárlók a bódénál");
  assert.ok(G.people.filter((o) => !o.kind).length <= P.MAX_HUMANS);
  G.theme = "off";
});
