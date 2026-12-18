import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { init } = await import("../src/runtime.js");
const { isoView } = await import("../src/movement.js");
const {
  CAM,
  cornerStep,
  turnBy,
  rotateBy,
  panDelta,
  panBy,
  zoomStep,
  zoomReset,
  resetCamera,
  updateCamera,
} = await import("../src/camera.js");

const close = (a, b, eps = 1e-9) =>
  assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);
// Minden eset alaphelyzetű kamerával és 600 px magas vászonnal indul.
const fresh = () => {
  resetCamera();
  G.H = 600;
};

test("cornerStep: sarokról a szomszédra, szabad szögből a nyíl irányába", () => {
  assert.equal(cornerStep(0, 1), 1);
  assert.equal(cornerStep(0, -1), -1);
  assert.equal(cornerStep(0.37, 1), 1);
  assert.equal(cornerStep(0.37, -1), 0);
  assert.equal(cornerStep(1.01, 1), 2);
  assert.equal(cornerStep(2.5, -1), 2);
});

test("updateCamera: a forgatás és a nagyítás csillapítva érkezik", () => {
  fresh();
  turnBy(1);
  zoomStep(-1);
  updateCamera(0.1, { x: 0, y: 0 });
  close(G.camTurn, 1 - Math.exp(-0.7));
  close(G.scale, 2.05 - 0.18 * (1 - Math.exp(-0.6)));
  for (let i = 0; i < 100; i++) updateCamera(0.02, { x: 0, y: 0 });
  close(G.camTurn, 1, 1e-3);
  close(G.scale, 1.87, 1e-3);
});

test("updateCamera: követés k=3, első hívásnál azonnal a célon", () => {
  fresh();
  let p = updateCamera(0.016, { x: 1, y: 2 });
  assert.deepEqual(p, { x: 1, y: 2 });
  p = updateCamera(0.1, { x: 2, y: 2 });
  close(p.x, 1 + (1 - Math.exp(-0.3)));
});

test("panBy: a tartalom a kézzel mozog, 3 s után visszatér", () => {
  fresh();
  panBy(100, 0);
  const u = (2 * (2.05 / 1.35)) / 600,
    a = isoView(0);
  close(G.pan.x, Math.sin(a) * 100 * u);
  close(G.pan.y, -Math.cos(a) * 100 * u);
  for (let i = 0; i < 140; i++) updateCamera(0.02, { x: 0, y: 0 }); // 2,8 s
  assert.ok(Math.hypot(G.pan.x, G.pan.y) > 0.9 * 100 * u);
  for (let i = 0; i < 200; i++) updateCamera(0.02, { x: 0, y: 0 }); // +4 s
  assert.ok(Math.hypot(G.pan.x, G.pan.y) < 0.05 * 100 * u);
  panBy(1e6, 0);
  close(Math.hypot(G.pan.x, G.pan.y), CAM.PAN_MAX);
});

test("panDelta: lefelé húzás a képernyő fel-irányába tolja a nézőpontot", () => {
  const d = panDelta(0, 100, 0, 2.05, 600),
    a = isoView(0);
  assert.ok(d.x * Math.cos(a) + d.y * Math.sin(a) > 0);
});

test("rotateBy: azonnali, jobbra húzás a → irányába", () => {
  fresh();
  rotateBy(100);
  close(G.turn, (100 * 0.008) / (Math.PI / 2));
  assert.equal(G.camTurn, G.turn);
});

test("zoomStep és zoomReset: 0,95–4 között, alap 2,05", () => {
  fresh();
  for (let i = 0; i < 30; i++) zoomStep(-1);
  assert.equal(G.scaleWant, 0.95);
  for (let i = 0; i < 30; i++) zoomStep(1);
  assert.equal(G.scaleWant, 4);
  zoomReset();
  assert.equal(G.scaleWant, 2.05);
});

test("resetCamera: újrakezdéskor sarok nézet, körülnézés nélkül", () => {
  fresh();
  town.freshClassic(8);
  rotateBy(57);
  panBy(40, 30);
  zoomStep(1);
  init();
  assert.equal(G.turn, 0);
  assert.equal(G.camTurn, 0);
  assert.deepEqual([G.pan.x, G.pan.y], [0, 0]);
  assert.equal(G.scaleWant, 2.05);
});
