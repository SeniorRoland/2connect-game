// Szereplők közti távolság („aura”): gyalog a szerelő és a járókelők
// vállközelségig megközelíthetik egymást, az autó ütközése változatlan.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { personBlocksMovement } = await import("../src/loop.js");
const { clearPath } = await import("../src/population.js");

const step = (person, x) =>
  personBlocksMovement(person, { x: 0.5, y: 0 }, { x, y: 0 }, false, 0);

test("gyalog a szerelő 0,14-ig megközelítheti a járókelőt", () => {
  const person = { x: 0, y: 0 };
  assert.equal(step(person, 0.14), false, "0,14-re még odaléphet");
  assert.equal(step(person, 0.1), true, "0,1-nél közelebb nem");
});

test("autóval a járókelő ütközése változatlan", () => {
  assert.equal(
    personBlocksMovement(
      { x: 0.52, y: 0 },
      { x: 0, y: 0 },
      { x: 0.02, y: 0 },
      true,
      0,
    ),
    true,
  );
});

test("a járókelő közel mehet a szerelőhöz és egymáshoz", () => {
  town.freshClassic(8);
  Object.assign(G, {
    ride: false,
    me: { x: 0, y: 0 },
    van: { x: 4, y: 4, a: 0 },
    people: [],
  });
  G.g.trees = [];
  G.g.nodes = [];
  const other = { x: 0.6, y: 0 };
  G.people = [other];
  assert.equal(clearPath({ x: 0.18, y: 0 }, null), true, "szerelőtől 0,18");
  assert.equal(clearPath({ x: 0.1, y: 0 }, null), false, "szerelőtől 0,1");
  assert.equal(clearPath({ x: 0.38, y: 0 }, null), true, "társától 0,22");
  assert.equal(clearPath({ x: 0.5, y: 0 }, null), false, "társától 0,1");
});
