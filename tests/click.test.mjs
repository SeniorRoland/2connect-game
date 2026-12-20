// Bal kattintás mint alapakció: izometrikusan kattintás (húzás nélkül) akció,
// FPS-ben rögzített egérnél akció, rögzítés nélkül rögzít. Körös (soft)
// vezérlés nincs: a Chrome a rögzítés megszűnése után kb. 1 mp-ig tiltja az
// újrarögzítést, ilyenkor a kérés a várakozás végén megismétlődik.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { clickIntent, lockRetryDelay, LOCK_COOLDOWN } = await import(
  "../src/pointer.js"
);
const { G } = await import("../src/state.js");
const base = { mode: 2, playing: true, ride: false, locked: false, moved: 0 };
const intent = (s) => clickIntent({ ...base, ...s });

test("izometrikusan a kattintás akció, a húzás körülnézés marad", () => {
  assert.equal(intent({}), "act");
  assert.equal(intent({ moved: 2 }), "act");
  assert.equal(intent({ moved: 12 }), null);
});
test("FPS-ben rögzített egérnél akció, rögzítés nélkül rögzít", () => {
  assert.equal(intent({ mode: 1 }), "lock");
  assert.equal(intent({ mode: 1, locked: true }), "act");
});
test("autóban, nyitott panelnél vagy térképen nincs kattintási akció", () => {
  assert.equal(intent({ ride: true }), null);
  assert.equal(intent({ playing: false }), null);
  assert.equal(intent({ mode: 1, ride: true, locked: true }), null);
});
test("a rögzítés megszűnése után a kérés a böngésző várakozási idejének végére csúszik", () => {
  assert.ok(LOCK_COOLDOWN >= 1000);
  assert.equal(lockRetryDelay(5000, null), 0, "még nem volt rögzítés");
  assert.equal(lockRetryDelay(5000, 5000 - LOCK_COOLDOWN - 1), 0);
  assert.equal(lockRetryDelay(5000, 4800), LOCK_COOLDOWN - 200);
  assert.equal(lockRetryDelay(5000, 5000), LOCK_COOLDOWN);
});
test("nincs körös vezérlés állapot", () => {
  assert.equal("soft" in G, false);
  assert.equal("edge" in G, false);
});
