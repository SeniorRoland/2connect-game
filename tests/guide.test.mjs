// Útmutató (U, jobb felső ikonsor): tömör összefoglaló a játékról és a billentyűkről.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, sizes, types, ui } = await import("../src/state.js");
const { LEVELS } = await import("../src/town.js");
const { WEIGHT } = await import("../src/planner.js");
const { metres } = await import("../src/span.js");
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

// A kézikönyv szabályai a kód értékeivel egyeznek: változáskor ez jelez.
test("kézikönyv: a kábeltípusok, osztók, légkábel-korlátok és XP-súlyok naprakészek", () => {
  const manual = readFileSync(
    new URL("../docs/JATEK.md", import.meta.url),
    "utf8",
  );
  assert.match(manual, /^## Szabályok\r?$/m);
  for (const [p, s] of types)
    assert.match(manual, new RegExp(`\\| ${p}×${s} +\\| ${p * s} +\\|`));
  for (const size of sizes) assert.ok(manual.includes("1:" + size));
  for (const { name, span } of Object.values(LEVELS))
    assert.match(
      manual,
      new RegExp(`\\| ${name} +\\|.*\\| ${metres(span)} m +\\|`),
    );
  assert.ok(
    manual.includes(
      WEIGHT.map((w) => String(w).replace(".", ","))
        .join(", ")
        .replace(/, (?=[^ ]+$)/, " és "),
    ),
  );
  assert.doesNotMatch(manual, /visszakerül a raktárba/);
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
