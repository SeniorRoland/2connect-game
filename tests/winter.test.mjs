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
