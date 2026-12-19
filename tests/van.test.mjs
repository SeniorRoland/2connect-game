// 9. szakasz: kisebb szerelőautó – nem szélesebb az út egy sávjánál.
import test from "node:test";
import assert from "node:assert/strict";
import { VAN, VAN_SCALE, vanWidth, rearZone } from "../src/van.js";

test("a furgon tükrökkel együtt sem szélesebb egy sávnál (régi 0,5, új 0,55)", () => {
  assert.ok(VAN_SCALE < 1);
  assert.ok(vanWidth() <= 0.5 * 0.8, "kényelmesen elfér: " + vanWidth());
});
test("a méretfüggő szabályok a furgonnal együtt kisebbek", () => {
  assert.ok(VAN.board < 0.88 && VAN.board > 0.5);
  assert.ok(VAN.nodeClear < 0.62);
  assert.ok(VAN.probe < 0.4 && VAN.wheelbase < 0.58);
});
test("hátsó ajtó: közvetlenül a kisebb furgon mögött, oldalt nem", () => {
  const behind = rearZone(-0.45, 0),
    side = rearZone(-0.1, 0.4),
    far = rearZone(-1.2, 0);
  assert.deepEqual([behind, side, far], [true, false, false]);
});
