// Útmutató (U, jobb felső ikonsor): tömör összefoglaló a játékról és a billentyűkről.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, ui } = await import("../src/state.js");
const { guideSections, guide } = await import("../src/guide.js");
const { actions } = await import("../src/actions.js");

test("három rész: cél, működés, irányítás", () => {
  const parts = guideSections();
  assert.deepEqual(
    parts.map((p) => p.title),
    ["A cél", "Így működik", "Irányítás"],
  );
  const steps = parts[1].steps;
  assert.ok(steps.length >= 4 && steps.length <= 6, String(steps.length));
  const keys = parts[2].groups.flatMap((g) => g.keys.map(([k]) => k));
  for (const k of ["V", "H", "M", "O", "U", "E nyomva", "I", "K"])
    assert.ok(keys.includes(k), k);
});

test("a panel tömör, ikonos billentyűkkel", () => {
  G.view = "play";
  guide();
  assert.equal(G.view, "guide");
  const html = ui.innerHTML;
  assert.match(html, /<h2>Útmutató<\/h2>/);
  assert.match(html, /kbd class="cap/);
  assert.match(html, /class="mouse"/);
  assert.match(html, /class="cap hold"/);
  assert.ok(html.length < 9000, String(html.length));
  assert.equal(typeof actions.guide, "function");
  G.view = "play";
});
