// FPS-kamera a furgonban: rámpán a szem a karosszériával együtt emelkedik és
// bólint, így a fülke (kormány, szélvédő) a nézethez képest nem csúszik el.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { LAYOUT } = await import("../src/layout.js");
const { groundH } = await import("../src/terrain.js");
const { VAN } = await import("../src/van.js");
const { vanPose, driverView } = await import("../src/vanpose.js");

G.g = { townGeometry: 3 };
const ramp = LAYOUT.ramps.find((r) => !r.stairs && r.axis == "y");
const [x0, y0, x1, y1] = ramp.rect,
  x = (x0 + x1) / 2,
  y = (y0 + y1) / 2,
  // a rámpán fölfelé néző irány (y mentén a magasabb szint felé)
  up = ramp.to > ramp.from ? Math.PI / 2 : -Math.PI / 2;

test("vanPose: sík talajon vízszintes, rámpán a lejtővel bólint", () => {
  const flat = vanPose({ x, y: y1 + 1.5, a: up });
  assert.equal(flat.pitch, 0);
  const climb = vanPose({ x, y, a: up }),
    down = vanPose({ x, y, a: up + Math.PI });
  assert.ok(climb.pitch > 0.05, "fölfelé orral fel: " + climb.pitch);
  assert.ok(Math.abs(down.pitch + climb.pitch) < 1e-9, "lefelé orral le");
  assert.equal(climb.h, groundH(x, y));
});

test("driverView: a szem a bólintó karosszéria vezetőülésénél, a nézet vele dől", () => {
  const van = { x, y, a: up },
    { pitch, h } = vanPose(van),
    v = driverView(van, 0.075),
    [f, side] = VAN.driver,
    // a vezetőülés a karosszéria helyi koordinátáiban, a bólintással elforgatva
    fw = f * Math.cos(pitch) - VAN.eye * Math.sin(pitch),
    wantH = h + f * Math.sin(pitch) + VAN.eye * Math.cos(pitch),
    wantX = x + fw * Math.cos(up) + side * Math.sin(up),
    wantY = y + fw * Math.sin(up) - side * Math.cos(up);
  assert.ok(Math.abs(v.h - wantH) < 1e-9, `szemmagasság ${v.h} ≠ ${wantH}`);
  assert.ok(Math.hypot(v.x - wantX, v.y - wantY) < 1e-9, "a szem helye");
  // fölfelé menet a nézet is fölfelé dől (kisebb lefelé-dőlés)
  assert.ok(Math.abs(v.tilt - (0.075 - pitch)) < 1e-9, "a nézet dőlése");
  const flat = driverView({ x, y: y1 + 1.5, a: up }, 0.075);
  assert.equal(flat.tilt, 0.075);
});
