import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const store = {};
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: store,
});
const { G } = await import("../src/state.js");
const { LAYOUT } = await import("../src/layout.js");
const start = await import("../src/start.js");
const runtime = await import("../src/runtime.js");
const { setupKeyboard } = await import("../src/keyboard.js");
const { levelAt } = await import("../src/terrain.js");
const { vanBox, vanPenetration, circlePenetration } = await import(
  "../src/collide.js"
);
const intro = await import("../src/intro.js");
setupKeyboard();

const { me: STAND, van: PARK, angle: LOOK } = LAYOUT.spawn;
const begin = (level = "normal") => {
  start.startGame(level, true);
  G.people = [];
  G.traffic = [];
  G.soundEvents = [];
};
const atStart = () => {
  assert.equal(G.view, "play");
  assert.equal(G.mode, 1);
  assert.equal(G.ride, false);
  assert.deepEqual(G.me, STAND);
  assert.deepEqual(G.van, PARK);
  assert.equal(G.angle, LOOK);
};
// Lejátssza a jelenetet; visszaadja a hosszát (s).
function play(each = () => {}, dt = 1 / 60) {
  let t = 0;
  while (G.view == "intro" && t < 60) {
    intro.stepIntro(dt);
    t += dt;
    if (G.view == "intro") each(t);
  }
  return t;
}

test("bevezető: minden szinten megérkezik, leparkol, kiszáll, és indul a játék", () => {
  for (const level of ["easy", "normal", "hard"]) {
    begin(level);
    assert.equal(G.view, "intro");
    assert.equal(G.ride, true);
    let last = { ...G.van },
      out = false,
      previous = null;
    const time = play(() => {
      assert.ok(
        Math.hypot(G.van.x - last.x, G.van.y - last.y) < 0.05,
        "a furgon nem ugrik",
      );
      last = { ...G.van };
      if (!G.ride) {
        if (previous)
          assert.ok(
            Math.hypot(G.me.x - previous.x, G.me.y - previous.y) < 0.05,
            "a szerelő nem ugrik",
          );
        previous = { ...G.me };
        out = true;
        assert.deepEqual(G.van, PARK);
      }
    });
    assert.ok(out, "a szerelő kiszáll");
    assert.ok(time > 8 && time < 20, time + " s");
    atStart();
    assert.ok(G.soundEvents.some((e) => e.type == "beep"));
  }
});

test("bevezető: a furgon útja szabad, és végig egy szinten halad", () => {
  for (let i = 0; i < 8; i++) {
    begin(["easy", "normal", "hard"][i % 3]);
    for (let s = 0; s <= intro.DRIVE; s += 0.05) {
      const p = intro.arrive(s);
      assert.ok(vanPenetration(p, p.a) <= 0, `(${p.x}, ${p.y})`);
      assert.equal(levelAt(p.x, p.y), levelAt(PARK.x, PARK.y));
    }
    for (let s = 0; s <= intro.BACK; s += 0.05) {
      const p = intro.reversing(s);
      assert.ok(vanPenetration(p, p.a) <= 0, `tolatás (${p.x}, ${p.y})`);
    }
  }
  const end = intro.reversing(intro.BACK);
  assert.ok(Math.hypot(end.x - PARK.x, end.y - PARK.y) < 1e-9);
  // a szerelő az ajtótól kilépve kikerüli a furgont
  for (let s = 0.35; !intro.walkOut(s).done; s += 0.02) {
    const p = intro.walkOut(s);
    assert.ok(circlePenetration(vanBox(PARK, PARK.a), p.x, p.y, 0.05) <= 0);
  }
});

test("bevezető: Szóköz, Enter és Esc kihagyja, más billentyű nem", () => {
  for (const key of [" ", "Enter", "Escape"]) {
    begin();
    for (let i = 0; i < 200; i++) intro.stepIntro(1 / 60);
    for (const other of ["w", "m", "o", "f", "v"])
      globalThis.onkeydown({ key: other, preventDefault() {} });
    globalThis.onkeydown({ key, repeat: true, preventDefault() {} });
    assert.equal(G.view, "intro");
    globalThis.onkeydown({ key, preventDefault() {} });
    atStart();
    assert.deepEqual(G.keys, {});
  }
});

test("bevezető: közben a mentés a kezdőhelyet őrzi", () => {
  begin();
  for (let i = 0; i < 120; i++) intro.stepIntro(1 / 60);
  runtime.save();
  const saved = JSON.parse(store.field3);
  assert.deepEqual(saved.van, PARK);
  assert.deepEqual(saved.me, STAND);
  assert.equal(saved.mode, 1);
  intro.endIntro();
});

test("bevezető: az útban álló járókelőt megvárja, de nem örökké", () => {
  begin();
  const free = play();
  begin();
  G.people = [{ x: 0, y: 12.27 }];
  let near = Infinity,
    stood = 0;
  const time = play(() => {
    if (G.van.x < 0) near = Math.min(near, -G.van.x);
    if (G.ride && G.vehicleSpeed == 0 && G.van.x < 0) stood++;
  });
  assert.ok(stood > 60, "megáll előtte");
  assert.ok(time > free + 2 && time < free + 8, time + " / " + free);
  atStart();
});
