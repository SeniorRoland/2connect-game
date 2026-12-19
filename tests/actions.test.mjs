import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, ui } = await import("../src/state.js");
const { freshClassic } = await import("../src/town.js");
const { node, trace } = await import("../src/network.js");
const { inventory, showCarried, inspect } = await import("../src/equipment.js");
const { tray } = await import("../src/tray.js");
const { menu } = await import("../src/menu.js");
const { actions } = await import("../src/actions.js");

test("minden panelgomb regisztrált műveletet hív", () => {
  freshClassic(8);
  G.me = { x: 0, y: 0 };
  G.van = { x: 0, y: 0, a: 0 };
  G.doorOpen = true;
  let html = "";
  const grab = (render) => {
    render();
    html += ui.innerHTML;
  };
  grab(() => inventory("cable"));
  grab(() => inventory("box"));
  grab(() => inventory("splitter"));
  grab(() => showCarried());
  grab(() => menu());
  const house = G.g.nodes.find((n) => n.t == "H");
  G.g.edges = [
    { id: 1, a: "KP", b: "O1", k: 2 },
    { id: 2, a: "O1", b: house.id, k: 2, bad: true },
  ];
  node("O1").box = true;
  trace();
  grab(() => inspect(node("O1")));
  G.sel = "O1";
  grab(() => tray());
  const names = [...html.matchAll(/data-(?:action|change)="([^"]+)"/g)].map(
    (m) => m[1],
  );
  assert.ok(names.length > 15, String(names.length));
  for (const name of names)
    assert.equal(typeof actions[name], "function", name);
  assert.doesNotMatch(html, /\son(click|change|drag\w*|drop)=/);
});
