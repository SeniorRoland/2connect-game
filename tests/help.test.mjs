// Súgó (a petike mintájára): a helyzethez illő billentyűlista.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { helpEntries } = await import("../src/help.js");
const base = {
  view: "play",
  mode: 2,
  ride: false,
  start: null,
  hand: "",
  near: null,
  nearRear: false,
  nearVan: false,
};
const keys = (s) => helpEntries({ ...base, ...s }).map(([k]) => k);
const text = (s) =>
  helpEntries({ ...base, ...s })
    .map(([k, d]) => k + " " + d)
    .join("\n");

test("izometrikusan gyalog: képernyőirányú mozgás, futás, forgatás, nagyítás", () => {
  const t = text({});
  assert.match(t, /W A S D .*képernyő/);
  assert.match(t, /Shift futás/);
  assert.match(t, /← → .*negyed fordulat/);
  assert.match(t, /Középső gombbal húzva/);
  assert.match(t, /Bal gombbal húzva körülnézés/);
  assert.match(t, /\+ − Z/);
  assert.deepEqual(keys({}).slice(-5), ["M", "N", "U", "O", "H"]);
  assert.match(t, /U útmutató/);
  assert.match(t, /O menü: hang, téma, új játék/);
});

test("FPS-ben oldalazás és egérrögzítés, autóban gáz és kormány, futás nélkül", () => {
  assert.match(text({ mode: 1 }), /A D oldalazás/);
  assert.match(text({ mode: 1 }), /Esc/);
  const car = text({ ride: true });
  assert.match(car, /W S gáz és fék/);
  assert.match(car, /A D kormányzás/);
  assert.match(car, /F kiszállás/);
  assert.doesNotMatch(car, /Shift/);
  assert.doesNotMatch(car, /^I /m, "autóban nincs inventori");
});

test("a helyzet billentyűi: csomópont, kötéstálca, kábel, autó, raktér", () => {
  assert.match(text({ near: { id: "O3", box: true } }), /E O3/);
  assert.match(text({ near: { id: "O3", box: true } }), /T kötéstálca/);
  assert.doesNotMatch(text({ near: { id: "O3" } }), /^T /m);
  assert.match(text({ start: "KP", hand: "Kábel 1×4" }), /X .*megszakítása/);
  assert.match(text({ start: "KP", hand: "Kábel 1×4" }), /E második vég/);
  assert.match(text({ nearVan: true }), /F beszállás/);
  assert.match(text({ nearRear: true }), /B hátsó ajtó/);
});

test("térképen visszalépés; a színek a jelmagyarázatban vannak", () => {
  const t = text({ view: "map" });
  assert.doesNotMatch(t, /Zöld/);
  assert.match(t, /M vissza/);
});
test("helyzetfüggő E: üres kézzel a pont kezelése, ajtó az autó hátuljánál", () => {
  assert.match(
    text({ near: { id: "KP", t: "K" } }),
    /E KP: kezelés \(kábel indítása, doboz/,
  );
  assert.match(
    text({ near: { id: "O2", t: "O" }, hand: "Doboz" }),
    /E O2: kezelés \(jel, kábelek, törlés/,
  );
  assert.match(
    text({ near: { id: "O2", t: "O" }, hand: "Doboz" }),
    /Kattintás a kézben levő eszköz/,
  );
  assert.match(text({ near: { id: "H2", t: "H" } }), /E H2: vizsgálat/);
  assert.match(text({ nearRear: true }), /E hátsó ajtó, raktárképernyő/);
  assert.doesNotMatch(text({}), /^E (?!nyomva)/m);
  assert.match(text({}), /^E nyomva gyorsmenü/m);
});
test("a bal kattintás alapakció: izometrikusan mindig, FPS-ben rögzített egérnél", () => {
  assert.match(text({}), /^Kattintás alapakció/m);
  assert.match(
    text({ mode: 1 }),
    /Kattintás · Esc rögzítés, rögzítve alapakció/,
  );
  assert.doesNotMatch(text({ ride: true }), /^Kattintás alapakció/m);
});

test("FPS-ben gyalog a súgó a célkeresztes ránézést írja le", () => {
  assert.match(text({ mode: 1 }), /Célkereszt .*nézz/);
  assert.doesNotMatch(text({ mode: 2 }), /Célkereszt/);
  assert.doesNotMatch(text({ mode: 1, ride: true }), /Célkereszt/);
});

test("térkép: győzelem után R kapcsolja a referenciatervet, előtte nincs", () => {
  assert.ok(!keys({ view: "map" }).includes("R"));
  assert.match(text({ view: "map", won: true }), /R referenciaterv/);
});

test("játék közben hiánynál J: tipp", () => {
  assert.ok(!keys({}).includes("J"));
  assert.match(text({ shortage: true }), /J tipp/);
});

test("teljes képernyő: K csak támogatásnál; elfogott Escnél a hosszú Esc enged el", () => {
  assert.ok(!keys({ mode: 1 }).includes("K"));
  assert.match(text({ mode: 1, fsSupported: true }), /^K teljes képernyő$/m);
  assert.match(
    text({ mode: 2, fsSupported: true, fullscreen: true }),
    /^K kilépés a teljes képernyőből$/m,
  );
  const captured = {
    mode: 1,
    fsSupported: true,
    fullscreen: true,
    escLocked: true,
  };
  assert.match(
    text(captured),
    /Kattintás · Esc nyomva rögzítés, rögzítve alapakció · feloldás/,
  );
  assert.match(
    text({ mode: 1, fsSupported: true, fullscreen: true }),
    /Kattintás · Esc rögzítés/,
  );
});
