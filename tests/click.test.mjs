// Bal kattintás mint alapakció: izometrikusan kattintás (húzás nélkül) akció,
// FPS-ben rögzített egérnél akció, rögzítés nélkül rögzít.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { clickIntent } = await import("../src/pointer.js");
const base = { mode: 2, playing: true, ride: false, locked: false, soft: false, moved: 0 };
const intent = (s) => clickIntent({ ...base, ...s });

test("izometrikusan a kattintás akció, a húzás körülnézés marad", () => {
  assert.equal(intent({}), "act");
  assert.equal(intent({ moved: 2 }), "act");
  assert.equal(intent({ moved: 12 }), null);
});
test("FPS-ben rögzített egérnél akció, rögzítés nélkül rögzít", () => {
  assert.equal(intent({ mode: 1 }), "lock");
  assert.equal(intent({ mode: 1, locked: true }), "act");
  // tiltott Pointer Lock (kis körös vezérlés): a kattintás akció is
  assert.equal(intent({ mode: 1, soft: true }), "act");
});
test("autóban, nyitott panelnél vagy térképen nincs kattintási akció", () => {
  assert.equal(intent({ ride: true }), null);
  assert.equal(intent({ playing: false }), null);
  assert.equal(intent({ mode: 1, ride: true, locked: true }), null);
});
