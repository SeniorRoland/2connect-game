// Nyers egérmozgás (unadjustedMovement) kérése, visszaesés sima rögzítésre.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { lockPointer } = await import("../src/pointer.js");

const nse = () => new DOMException("nope", "NotSupportedError");
const tick = () => new Promise((r) => setTimeout(r, 0));
function fakeEl(first) {
  const calls = [];
  return {
    calls,
    requestPointerLock(opts) {
      calls.push(opts);
      return calls.length == 1 ? first(opts) : Promise.resolve();
    },
  };
}

test("raw: unadjustedMovement-tel kér, sikernél egyszer", async () => {
  const el = fakeEl(() => Promise.resolve());
  let failed = false;
  lockPointer(el, true, () => (failed = true));
  await tick();
  assert.deepEqual(el.calls, [{ unadjustedMovement: true }]);
  assert.equal(failed, false);
});

test("raw: szinkron NotSupportedError után sima rögzítés", async () => {
  const el = fakeEl(() => {
    throw nse();
  });
  let failed = false;
  lockPointer(el, true, () => (failed = true));
  await tick();
  assert.deepEqual(el.calls, [{ unadjustedMovement: true }, undefined]);
  assert.equal(failed, false);
});

test("raw: NotSupportedError-ral elutasított ígéret után sima rögzítés", async () => {
  const el = fakeEl(() => Promise.reject(nse()));
  let failed = false;
  lockPointer(el, true, () => (failed = true));
  await tick();
  assert.deepEqual(el.calls, [{ unadjustedMovement: true }, undefined]);
  assert.equal(failed, false);
});

test("raw: ígéret nélküli böngésző (opciót figyelmen kívül hagyja) – nincs második kérés", async () => {
  const el = fakeEl(() => undefined);
  lockPointer(el, true, () => assert.fail());
  await tick();
  assert.equal(el.calls.length, 1);
});

test("más hiba (például várakozási idő) a meglévő elutasítás-ágra jut", async () => {
  const el = fakeEl(() =>
    Promise.reject(new DOMException("w", "SecurityError")),
  );
  let failed = 0;
  lockPointer(el, true, () => failed++);
  await tick();
  assert.equal(el.calls.length, 1);
  assert.equal(failed, 1);
});

test("a sima visszaesés hibája is az elutasítás-ágra jut", async () => {
  const el = {
    calls: 0,
    requestPointerLock() {
      this.calls++;
      return Promise.reject(this.calls == 1 ? nse() : new Error("cooldown"));
    },
  };
  let failed = 0;
  lockPointer(el, true, () => failed++);
  await tick();
  await tick();
  assert.equal(el.calls, 2);
  assert.equal(failed, 1);
});

test("teljes képernyőn kívül (raw=false) opció nélküli kérés, mint eddig", async () => {
  const el = fakeEl(() => Promise.resolve());
  lockPointer(el, false, () => assert.fail());
  await tick();
  assert.deepEqual(el.calls, [undefined]);
});
