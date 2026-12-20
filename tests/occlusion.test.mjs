// Takarás: egy tárgy csak akkor áttetsző, ha a szerelőtől a kamera felé futó
// látósugár (a szerelő közepén és két szélén) a tárgy valódi alapterületén
// halad át, mielőtt a tárgy magassága fölé emelkedne.
import test from "node:test";
import assert from "node:assert/strict";
import { sightBlocked, sightBlockedRound } from "../src/occlusion.js";

// Izometrikus nézet: a kamera a szerelőtől (-u, -v) irányban, 0,66 rad dőlésben.
const view = (turn = 0) => {
  const a = Math.PI / 4 + (turn * Math.PI) / 2;
  return {
    u: Math.cos(a),
    v: Math.sin(a),
    t: Math.sin(0.66),
    r: Math.cos(0.66),
  };
};
const me = { x: 0, y: 0 },
  // családi ház (BUILDING_FOOTPRINT.house), a homlokzata a -y felé néz
  house = (cx, cy) => [cx, cy, 0, 0.82, 0.88],
  H = 0.87,
  W = 0.13;

test("az ajtó előtt álló szerelőt a mögötte levő ház nem takarja", () => {
  // a ház közepe 1,03-mal a szerelő mögött (+y), a kamera felől nézve hátul
  assert.equal(sightBlocked(me, view(0), house(0, 1.03), H, W), false);
});

test("a ház mögött álló szerelőt a ház takarja", () => {
  // a kamera átellenben (két negyedfordulattal később): most a ház van elöl
  assert.equal(sightBlocked(me, view(2), house(0, 1.03), H, W), true);
});

test("a kamera felé eső, oldalt messze álló ház nem takar", () => {
  const { u, v } = view(0);
  const box = house(-1.5 * u + 1.6 * v, -1.5 * v - 1.6 * u);
  assert.equal(sightBlocked(me, view(0), box, H, W), false);
});

test("a ház sarka akkor is takar, ha a közepe oldalt van", () => {
  // 45°-ban álló ház sarka (fél átló irányban kb. 1,2) a látósugárba nyúlik
  const { u, v } = view(0);
  const box = house(-1 * u + 1.15 * v, -1 * v - 1.15 * u);
  assert.equal(sightBlocked(me, view(0), box, H, W), true);
});

test("az alacsony, távoli tárgy fölött a látósugár átmegy", () => {
  const { u, v } = view(0);
  const box = [-3 * u, -3 * v, 0, 0.3, 0.3];
  assert.equal(sightBlocked(me, view(0), box, 0.2, W), false);
  assert.equal(sightBlocked(me, view(0), box, 3, W), true);
});

test("kerek tárgy: a mögötte levő fa nem, az előtte levő igen", () => {
  const { u, v } = view(0);
  assert.equal(
    sightBlockedRound(me, view(0), 0.5 * u, 0.5 * v, 0.4, 0.6, W),
    false,
  );
  assert.equal(
    sightBlockedRound(me, view(0), -0.5 * u, -0.5 * v, 0.4, 0.6, W),
    true,
  );
  // a szerelő közvetlenül a lombkorona alatt: takar
  assert.equal(
    sightBlockedRound(me, view(0), 0.05 * u, 0.05 * v, 0.4, 0.6, W),
    true,
  );
});

test("az oldalt, a szerelő szélénél álló oszlop takar, a távolabbi nem", () => {
  const { u, v } = view(0);
  const side = (l) => [-0.6 * u + l * v, -0.6 * v - l * u];
  assert.equal(sightBlockedRound(me, view(0), ...side(0.15), 0.05, 1, W), true);
  assert.equal(
    sightBlockedRound(me, view(0), ...side(0.25), 0.05, 1, W),
    false,
  );
});

test("fal mellett haladva az oldalt álló épület nem takar (az oldalsó sugár a falban indulna)", () => {
  // a ház tengelyei a nézet (u, v) irányaiba állnak; a szerelő 0,05-re a
  // ház oldalfalától, a ház oldalt (a látósugárra merőlegesen) van
  const { u, v } = view(0),
    n = [v, -u],
    box = [0.55 * n[0], 0.55 * n[1], Math.PI / 4, 0.5, 0.5];
  assert.equal(sightBlocked(me, view(0), box, H, W), false);
});

test("csak a lábat takaró alacsony tárgy nem tesz áttetszővé, a testet takaró igen", () => {
  const { u, v } = view(0);
  // közvetlenül a szerelő előtt (a kamera felé) álló alacsony kerítés
  const low = [-0.3 * u, -0.3 * v, 0, 0.1, 0.1];
  assert.equal(sightBlocked(me, view(0), low, 0.08, W, 0.16), false);
  assert.equal(sightBlocked(me, view(0), low, 0.4, W, 0.16), true);
  assert.equal(
    sightBlockedRound(me, view(0), -0.3 * u, -0.3 * v, 0.1, 0.08, W, 0.16),
    false,
  );
});
