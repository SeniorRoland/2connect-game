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

// Panel vagy térkép bezárása után FPS-ben az egérrögzítés visszaáll.
test("bezárás után a rögzítés visszakérése: csak felhasználói mozdulatra", async () => {
  const { shouldResume } = await import("../src/pointer.js");
  const ok = { relock: true, playing: true, locked: false, active: true };
  assert.equal(shouldResume(ok), true, "kattintással bezárva");
  assert.equal(
    shouldResume({ ...ok, active: undefined }),
    true,
    "régi böngésző",
  );
  assert.equal(
    shouldResume({ ...ok, active: false }),
    false,
    "nincs jog, és nem a játék oldotta fel",
  );
  assert.equal(
    shouldResume({ ...ok, active: false, scriptExit: true }),
    true,
    "Esc a panelnél: a játék oldotta fel, aktiválás nélkül is visszakérhető",
  );
  assert.equal(
    shouldResume({ ...ok, relock: false }),
    false,
    "nem volt rögzítve",
  );
  assert.equal(shouldResume({ ...ok, playing: false }), false, "még panel");
  assert.equal(shouldResume({ ...ok, locked: true }), false, "már rögzített");
});

test("a panel miatti elengedés megjegyzi a visszakérést, a paraméter nélküli nem", async () => {
  const { release } = await import("../src/pointer.js");
  const { cv } = await import("../src/state.js");
  document.exitPointerLock = () => (document.pointerLockElement = null);
  document.pointerLockElement = cv;
  release(true);
  assert.equal(G.relock, true, "panel nyílt FPS-ben");
  document.pointerLockElement = cv;
  release();
  assert.equal(G.relock, false, "Esc vagy nézetváltás");
  release(true);
  assert.equal(G.relock, false, "rögzítés nélkül nincs mit visszakérni");
});

test("a panel bezárása (hide) visszakéri a rögzítést", async () => {
  const { hide } = await import("../src/runtime.js");
  let called = 0;
  G.onResume = () => called++;
  hide();
  assert.equal(called, 1);
  G.onResume = null;
});

test("a játék saját feloldását (exitPointerLock) megkülönbözteti a felhasználóétól", async () => {
  const { release, lockChanged } = await import("../src/pointer.js");
  const { cv } = await import("../src/state.js");
  document.exitPointerLock = () => (document.pointerLockElement = null);
  document.pointerLockElement = cv;
  release(true);
  lockChanged(false);
  assert.equal(G.scriptExit, true, "panel miatt a játék oldotta fel");
  document.pointerLockElement = cv;
  lockChanged(true);
  lockChanged(false); // a felhasználó Esc-kel oldotta fel
  assert.equal(G.scriptExit, false);
});
