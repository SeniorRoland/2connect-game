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

test("téma: a Menüben választható, a művelet menti és alkalmazza", async () => {
  const { menu } = await import("../src/menu.js");
  const { actions } = await import("../src/actions.js");
  G.theme = "off";
  menu();
  const html = ui.innerHTML;
  assert.match(html, /data-change=setTheme/);
  assert.match(html, /Mindig karácsony/);
  actions.setTheme("on");
  assert.equal(G.theme, "on");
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
  G.theme = "off";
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
