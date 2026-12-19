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
  assert.match(t, /\+ − 0/);
  assert.deepEqual(keys({}).slice(-4), ["M", "N", "O", "H"]);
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

test("térképen jelmagyarázat és visszalépés", () => {
  const t = text({ view: "map" });
  assert.match(t, /Zöld/);
  assert.match(t, /M vissza/);
});
test("helyzetfüggő E: kábelindítás a ponton, ajtó az autó hátuljánál", () => {
  assert.match(text({ near: { id: "KP", t: "K" } }), /E KP: kábel indítása/);
  assert.match(text({ near: { id: "H2", t: "H" } }), /E H2: vizsgálat/);
  assert.match(text({ nearRear: true }), /E hátsó ajtó, raktér/);
  assert.doesNotMatch(text({}), /^E /m);
});

test("kötéstálca: 3D-ben kattintás, bontás, forgatás, nagyítás, alaphelyzet; 2D-ben húzás", () => {
  const t3 = text({ view: "tray", trayMode: "3d" });
  assert.match(t3, /Kattintás .*kötés/);
  assert.match(t3, /Kattintás a kötésre bontás/);
  assert.match(t3, /Jobb vagy középső gombbal húzva forgatás/);
  assert.match(t3, /Görgő nagyítás/);
  assert.match(t3, /Dupla kattintás .*alaphelyzet/);
  assert.match(t3, /2D · 3D/);
  assert.doesNotMatch(t3, /W A S D/);
  const t2 = text({ view: "tray", trayMode: "2d" });
  assert.match(t2, /húzás/);
  assert.match(t2, /2D · 3D/);
  assert.doesNotMatch(t2, /Görgő/);
  // A panel nyitva tartása alatt a H nem működik, ezért nem is ajánljuk.
  assert.doesNotMatch(t3, /^H /m);
});
