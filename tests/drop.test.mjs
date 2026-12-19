// Akna–ház bekötés: a cső a ház akna felőli falánál; irányjel az aknán.
import test from "node:test";
import assert from "node:assert/strict";
import { wallPoint, pitMarks } from "../src/drop.js";

const square = (cx, cy, half) => (x, y) =>
  Math.abs(x - cx) < half && Math.abs(y - cy) < half;

test("a cső a ház akna felőli falán kívül áll", () => {
  const house = { x: 0, y: 0 },
    p = wallPoint(house, { x: 3, y: 0 }, square(0, 0, 0.5));
  assert.ok(p.x > 0.5 && p.x < 0.6, "kívül, a fal mellett: " + p.x);
  assert.equal(p.y, 0);
  const q = wallPoint(house, { x: 0, y: -4 }, square(0, 0, 0.5));
  assert.ok(q.y < -0.5 && q.y > -0.6);
});
test("ferde irányból is a falnál, az akna felé", () => {
  const p = wallPoint({ x: 1, y: 1 }, { x: 4, y: 3 }, square(1, 1, 0.4));
  assert.ok(!square(1, 1, 0.4)(p.x, p.y));
  assert.ok(Math.hypot(p.x - 1, p.y - 1) < 0.75);
  assert.ok(p.x > 1 && p.y > 1);
});
test("az aknán minden kábel irányt kap; a kimenő nyíllal", () => {
  const pit = { id: "A1", x: 0, y: 0 },
    nodes = { O1: { x: -2, y: 0 }, H3: { x: 0, y: 2 }, A2: { x: 2, y: 0 } },
    marks = pitMarks(
      pit,
      [
        { a: "O1", b: "A1" },
        { a: "A1", b: "H3" },
        { a: "A1", b: "A2" },
      ],
      (id) => nodes[id],
    );
  assert.deepEqual(
    marks.map((m) => [Math.round((m.angle * 180) / Math.PI), m.out]),
    [
      [180, false],
      [90, true],
      [0, true],
    ],
  );
});
