// Futás: Shift + mozgás a gyaloglás kétszeresével; elengedve újra séta.
import test from "node:test";
import assert from "node:assert/strict";
import { RUN_FACTOR, WALK_SPEED, walkTarget } from "../src/movement.js";

test("Shift nélkül séta, Shifttel futás", () => {
  assert.equal(walkTarget({ w: true }), WALK_SPEED);
  assert.equal(walkTarget({ w: true, shift: true }), WALK_SPEED * RUN_FACTOR);
  assert.equal(RUN_FACTOR, 2);
});
