// A teljesen lefedett ház fölötti forgó, lebegő ikon: csak akkor jár a
// háznak, ha minden lakása kapja a jelet (aktív); a mozgás lassú forgás és
// ritmusos fel-le lebegés. Determinisztikus, falióra nélkül.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const B = await import("../src/badge.js");

test("csak a minden lakásában jelet kapó (aktív) háznak van ikonja", () => {
  G.active = new Set(["H1", "K0", "O2"]);
  assert.equal(B.hasBadge({ id: "H1", t: "H", apartments: 6 }), true);
  // részben lefedett (nem aktív) ház és nem ház csomópont: nincs ikon
  assert.equal(B.hasBadge({ id: "H2", t: "H", apartments: 6 }), false);
  assert.equal(B.hasBadge({ id: "O2", t: "O" }), false);
  G.active = undefined;
  assert.equal(B.hasBadge({ id: "H1", t: "H" }), false);
});

test("az ikon lassan forog és ritmusosan fel-le lebeg", () => {
  const a = B.badgePose(0),
    b = B.badgePose(1);
  const turn = b.spin - a.spin;
  assert.ok(turn > 0.3 && turn < 2, `forgás 1 mp alatt: ${turn}`);
  const bobs = Array.from({ length: 200 }, (_, i) => B.badgePose(i / 50).bob);
  assert.ok(
    Math.max(...bobs) > B.BOB * 0.95 && Math.min(...bobs) < -B.BOB * 0.95,
  );
  assert.ok(Math.max(...bobs.map(Math.abs)) <= B.BOB + 1e-9);
  // periodikus: egy ütem múlva ugyanott
  assert.ok(
    Math.abs(B.badgePose(0.3).bob - B.badgePose(0.3 + B.BOB_PERIOD).bob) < 1e-9,
  );
});

test("az érme helye: alapból a felirat fölött, a fa csúcsán saját emeléssel és mérettel", () => {
  const { badgeTransform, LIFT } = B;
  const a = badgeTransform({ x: 1, y: 2, h: 3 }, 0);
  assert.deepEqual([a.x, a.y, a.z, a.s], [1, -2, 3 + LIFT, 1]);
  const t = badgeTransform({ x: 1, y: 2, h: 3, lift: 0.1, s: 1.4 }, 0);
  assert.deepEqual([t.z, t.s], [3.1, 1.4]);
});
