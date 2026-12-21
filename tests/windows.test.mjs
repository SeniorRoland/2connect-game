// Esti ablakok: sötétben véletlenszerűen világítanak, ablakonként saját,
// nyugodt (1–4 perces) ütemben kapcsolódnak fel és le; nappal nem égnek.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const W = await import("../src/windows.js");
const { glowHooks } = await import("../src/streetlights.js");
const town = await import("../src/town.js");
const { building } = await import("../src/props.js");

const at = (h, m = 0, s = 0) => new Date(2026, 11, 21, h, m, s).getTime();
const keys = Array.from({ length: 600 }, (_, i) => "H" + (i % 40) + ":" + i);
const share = (t) =>
  keys.filter((k) => W.windowLit(k, t, 1)).length / keys.length;

test("ablakok: nappal (lámpák nélkül) egy sem ég", () => {
  assert.equal(keys.filter((k) => W.windowLit(k, at(19), 0)).length, 0);
});

test("ablakok: este sok, késő éjjel kevés világít", () => {
  const evening = share(at(19, 30)),
    late = share(at(3, 10));
  assert.ok(evening > 0.4 && evening < 0.8, "este: " + evening);
  assert.ok(late < 0.25, "hajnali 3: " + late);
  assert.ok(late > 0, "éjjel is ég néhány");
});

test("ablakok: ablakonként ritkán, de felismerhetően kapcsolnak", () => {
  let switched = 0;
  for (const k of keys.slice(0, 200)) {
    let prev = W.windowLit(k, at(20), 1),
      last = -Infinity,
      n = 0;
    for (let s = 1; s <= 30 * 60; s++) {
      const now = W.windowLit(k, at(20, 0, s), 1);
      if (now != prev) {
        assert.ok(s - last >= W.WINDOW_MIN_S, `${k}: ${s - last} s után újra`);
        last = s;
        n++;
      }
      prev = now;
    }
    if (n) switched++;
  }
  // fél óra alatt a legtöbb ablak legalább egyszer vált
  assert.ok(switched > 120, "váltó ablakok: " + switched);
});

test("ablakok: éjjel a ház ablakai közül néhány fénylő felületként ég, nappal egy sem", () => {
  town.fresh(8);
  const house = G.g.nodes.find(
    (n) => n.t == "H" && n.lot != null && G.g.layout !== null,
  );
  const lit = [];
  glowHooks.glow = (x, y, h, a, b, l, col) => lit.push(col);
  try {
    G.lamps = 1;
    G.clockOverride = at(19, 30);
    for (const n of G.g.nodes.filter((q) => q.t == "H")) building(n);
    const night = lit.filter((c) => W.WINDOW_COLORS.includes(c)).length;
    lit.length = 0;
    G.lamps = 0;
    G.clockOverride = at(12);
    for (const n of G.g.nodes.filter((q) => q.t == "H")) building(n);
    const day = lit.filter((c) => W.WINDOW_COLORS.includes(c)).length;
    assert.ok(house, "van ház");
    assert.ok(night > 20, "éjjel világító ablakok: " + night);
    assert.equal(day, 0, "nappal");
  } finally {
    delete glowHooks.glow;
    G.clockOverride = null;
  }
});
