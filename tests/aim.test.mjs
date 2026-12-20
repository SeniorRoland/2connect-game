// Ránézéses célzás: FPS-ben csak a nézett objektum funkciói érhetők el,
// izometrikusan a régi 0,77-es kör helyett kisebb.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { pickNear, ISO_REACH, FPS_REACH } = await import("../src/aim.js");
const { nearRear } = await import("../src/equipment.js");

const pole = { id: "O1", t: "O", x: 1, y: 0 },
  plain = (n, me) => Math.hypot(n.x - me.x, n.y - me.y),
  pick = (nodes, me, angle, opts = {}) =>
    pickNear(nodes, me, { angle, reachOf: (n) => plain(n, me), ...opts });

test("izometrikusan a hatókör kisebb a régi 0,77-nél (kb. 22%)", () => {
  assert.ok(ISO_REACH < 0.77 * 0.82 && ISO_REACH > 0.77 * 0.7);
  // a régi határon belül, de az új kívül: már nem
  assert.equal(pick([pole], { x: 1 - 0.7, y: 0 }, null), undefined);
  // az új körön belül: igen, bármerre néz
  assert.equal(pick([pole], { x: 1 - 0.5, y: 0 }, null), pole);
  assert.equal(pick([pole], { x: 1, y: 0.5 }, null), pole);
});

test("FPS: az oszlopra nézve elérhető, elfordulva nem", () => {
  const me = { x: 0.2, y: 0 };
  assert.equal(pick([pole], me, 0), pole, "ránéz");
  assert.equal(pick([pole], me, 0.1), pole, "kis szögtűrés");
  assert.equal(pick([pole], me, Math.PI / 2), undefined, "oldalra néz");
  assert.equal(pick([pole], me, Math.PI), undefined, "háttal áll");
  // közel állva, de elfordulva sincs akció
  assert.equal(pick([pole], { x: 0.6, y: 0 }, Math.PI / 2), undefined);
});

test("FPS: túl messziről ránézve sem érhető el", () => {
  assert.ok(FPS_REACH >= 0.77 && FPS_REACH <= 1.5);
  assert.equal(pick([pole], { x: 1 - FPS_REACH - 0.1, y: 0 }, 0), undefined);
});

test("FPS: több pont közül a nézett nyer, nem a legközelebbi", () => {
  const near = { id: "A1", t: "A", x: 0.5, y: 0.4 },
    far = { id: "O2", t: "O", x: 1, y: 0 };
  assert.equal(pick([near, far], { x: 0.2, y: 0 }, 0), far);
});

test("FPS: telken álló házat a falára nézve ér el, elfordulva nem", () => {
  // a „telek” egy 1×1-es négyzet x ∈ [1, 2]
  const house = { id: "H1", t: "H", lot: 0, x: 1.5, y: 0 },
    lotDist = (lot, x, y) =>
      Math.max(Math.abs(x - 1.5) - 0.5, Math.abs(y) - 0.5),
    me = { x: 0.7, y: 0.3 },
    opts = {
      lotDist,
      reachOf: () => Math.max(0, lotDist(0, me.x, me.y)) + 0.42,
    };
  assert.equal(pick([house], me, 0, opts), house);
  assert.equal(pick([house], me, Math.PI, opts), undefined);
  // más szintről (reach = ∞) ránézve sem
  assert.equal(
    pick([house], me, 0, { ...opts, reachOf: () => Infinity }),
    undefined,
  );
});

test("FPS: az autó hátulja csak felé fordulva érhető el", () => {
  Object.assign(G, { mode: 1, ride: false });
  G.van = { x: 0, y: 0, a: 0 };
  G.me = { x: -0.4, y: 0 };
  G.angle = 0;
  assert.equal(nearRear(), true, "az ajtó felé néz");
  G.angle = Math.PI;
  assert.equal(nearRear(), false, "háttal az autónak");
  // izometrikusan a nézőirány nem számít
  G.mode = 2;
  assert.equal(nearRear(), true);
});
