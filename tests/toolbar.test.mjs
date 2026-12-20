// Jobb felső ikonsor (nézetváltás, hang, súgó, térkép) és az üzenetsáv.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { toolbarButtons, noticeShown, switchView, toggleMap } = await import(
  "../src/toolbar.js"
);
const { actions } = await import("../src/actions.js");
const base = { mode: 1, view: "play", muted: false, helpOn: true, ride: false };
const by = (s, action) =>
  toolbarButtons({ ...base, ...s }).find((b) => b.action == action);

test("négy ikon a megadott sorrendben, billentyűvel, regisztrált művelettel", () => {
  const list = toolbarButtons(base);
  assert.deepEqual(
    list.map((b) => [b.action, b.key]),
    [
      ["switchView", "V"],
      ["toggleSound", "N"],
      ["toggleHelpButton", "H"],
      ["toggleMap", "M"],
    ],
  );
  for (const b of list) {
    assert.equal(typeof actions[b.action], "function", b.action);
    assert.match(b.icon, /^<svg/);
    assert.ok(b.label.includes(b.key), "a felirat a billentyűt is mutatja");
  }
});
test("az ikonok állapota: célnézet, némítás, súgó és térkép", () => {
  assert.match(by({ mode: 1 }, "switchView").label, /izometrikus/i);
  assert.match(by({ mode: 2 }, "switchView").label, /FPS/);
  assert.equal(by({ muted: true }, "toggleSound").pressed, true);
  assert.match(by({ muted: true }, "toggleSound").label, /bekapcsol/);
  assert.match(by({ muted: false }, "toggleSound").label, /némít/);
  assert.equal(by({ helpOn: false }, "toggleHelpButton").pressed, false);
  assert.equal(by({ helpOn: true }, "toggleHelpButton").pressed, true);
  assert.equal(by({ view: "map" }, "toggleMap").pressed, true);
  assert.equal(by({ view: "map" }, "switchView").disabled, true);
  assert.equal(by({ ride: true }, "switchView").disabled, false);
});
test("nézetváltás és térkép a billentyűkkel azonos szabállyal", () => {
  Object.assign(G, { mode: 1, view: "play", keys: { w: true } });
  switchView();
  assert.equal(G.mode, 2);
  switchView();
  assert.equal(G.mode, 1);
  toggleMap();
  assert.equal(G.view, "map");
  assert.deepEqual(G.keys, {});
  switchView();
  assert.equal(G.mode, 1, "térképen nincs nézetváltás");
  toggleMap();
  assert.equal(G.view, "play");
  G.view = "node"; // nyitott panelnél nincs térkép
  toggleMap();
  assert.equal(G.view, "node");
  G.view = "play";
});
test("üzenet csak a lejáratig látszik", () => {
  assert.equal(noticeShown({ notice: "Hiba", until: 100 }, 50), "Hiba");
  assert.equal(noticeShown({ notice: "Hiba", until: 100 }, 150), "");
  assert.equal(noticeShown({ notice: "", until: 100 }, 50), "");
});
