// A szálkötés-tálca rajzsegédei: színek, spline, átmeneti szín, horgonypontok.
import test from "node:test";
import assert from "node:assert/strict";
import {
  FIBER_COLORS,
  fiberColor,
  paszmaColor,
  splinePath,
  linkEnds,
} from "../src/traydraw.js";

test("a szál színe a pászmán belüli sorszám szerint (12 színes szabvány)", () => {
  assert.equal(FIBER_COLORS.length, 12);
  assert.equal(fiberColor("C1·P1·Sz1"), FIBER_COLORS[0]);
  assert.equal(fiberColor("C3·P2·Sz12"), FIBER_COLORS[11]);
  assert.equal(fiberColor("C3·P2·Sz13"), FIBER_COLORS[0]);
  assert.notEqual(fiberColor("C1·P1·Sz1"), fiberColor("C1·P1·Sz2"));
});
test("osztóport semleges színű, a pászma saját színt kap", () => {
  assert.equal(fiberColor("D1"), fiberColor("D2·3"));
  assert.ok(!FIBER_COLORS.includes(fiberColor("D1")));
  assert.equal(paszmaColor(1), FIBER_COLORS[0]);
  assert.equal(paszmaColor(4), FIBER_COLORS[3]);
});
test("a kötés vízszintes érintőjű spline, nem egyenes", () => {
  assert.equal(splinePath(0, 10, 100, 50), "M0 10C50 10 50 50 100 50");
  assert.match(splinePath(1.26, 2, 3, 4.04), /^M1\.3 2C/);
});
test("a végpontok a két elem egymás felé eső szélén; balról jobbra rendezve", () => {
  const a = { left: 0, right: 40, top: 0, bottom: 20 },
    b = { left: 100, right: 140, top: 50, bottom: 70 };
  assert.deepEqual(linkEnds(a, b), {
    x1: 40,
    y1: 10,
    x2: 100,
    y2: 60,
    flip: false,
  });
  assert.deepEqual(linkEnds(b, a), {
    x1: 40,
    y1: 10,
    x2: 100,
    y2: 60,
    flip: true,
  });
});
