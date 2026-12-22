import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, ui } = await import("../src/state.js");
const { freshClassic } = await import("../src/town.js");
const { showCarried, equip } = await import("../src/equipment.js");
const { actions } = await import("../src/actions.js");
const { clickAction } = await import("../src/pointer.js");
const { setupKeyboard } = await import("../src/keyboard.js");
const { menu } = await import("../src/menu.js");

// a slot HTML-je a kód alapján (data-code="…")
const slotOf = (html, code) =>
  html.match(
    new RegExp('<div class="slot[^"]*"[^>]*data-code="' + code + '"[^>]*>'),
  )?.[0] ?? "";

function setup() {
  freshClassic(8);
  G.start = null;
  G.g.carried = {
    cables: [2, 3, 0, 1],
    boxes: [1],
    splitters: [
      [1, 0, 0],
      [0, 0, 0],
    ],
  };
}

test("kompakt inventori: a kézben lévő elem jelvényt kap, a fejléc ikonnal mutatja", () => {
  setup();
  equip("cable", 1);
  showCarried();
  const html = ui.innerHTML;
  assert.ok(ui.classList.contains("compact"));
  assert.match(slotOf(html, "1×4"), /in-hand/);
  assert.match(
    html,
    /data-code="1×4"[^]*?<span class="hand-tag">kézben<\/span>/,
  );
  assert.doesNotMatch(slotOf(html, "1×1"), /in-hand/);
  assert.match(html, /<div class="hand-now">[^]*Kábel 1×4/);
  assert.doesNotMatch(html, /<p>Kézben:/);
});

test("kompakt inventori: egy kattintásra kézbe és bezárás", () => {
  setup();
  equip("none", 0);
  showCarried();
  const html = ui.innerHTML;
  assert.match(html, /Üres a kezed/);
  assert.match(slotOf(html, "1×1"), /data-action="equipSlot"/);
  assert.match(slotOf(html, "KD"), /data-action="equipSlot"/);
  // az osztó és az elfogyott kábel nem vehető kézbe, csak leírást ad
  assert.match(slotOf(html, "PLC 1:2"), /data-action="selectSlot"/);
  assert.match(slotOf(html, "2×6"), /data-action="selectSlot"/);
  assert.doesNotMatch(html, /data-dbl/);
  actions.equipSlot("cable", 0);
  assert.equal(G.hand, "Kábel 1×1");
  assert.equal(ui.hidden, true);
  // más panel nem marad kompakt
  showCarried();
  assert.ok(ui.classList.contains("compact"));
  menu();
  assert.equal(ui.hidden, false);
  assert.ok(!ui.classList.contains("compact"));
});

test("kézbe vétel után a megszokásból jövő második kattintás nem építkezik", () => {
  setup();
  const hub = G.g.nodes.find((n) => n.t == "K");
  G.ride = false;
  G.near = hub;
  showCarried();
  actions.equipSlot("cable", 0);
  clickAction();
  assert.equal(G.start, null, "a védett időn belül nem indul kábel");
  G.clickGuard = performance.now() - 1;
  clickAction();
  assert.equal(G.start, hub.id, "utána a kattintás indítja");
  G.start = null;
  G.near = null;
});

test("I: az inventorit be is zárja, a raktárképernyőről oda vált", () => {
  setup();
  const key = () =>
    window.onkeydown({ key: "i", repeat: false, preventDefault() {} });
  setupKeyboard();
  G.ride = false;
  showCarried();
  key();
  assert.equal(ui.hidden, true);
  assert.equal(G.view, "play");
  key();
  assert.equal(G.view, "inventory");
  G.view = "bag";
  key();
  assert.equal(G.view, "inventory");
  // más panelen nem hat
  menu();
  key();
  assert.equal(G.view, "menu");
  actions.hide();
});

test("pontképernyő: az inventori kábelei és doboza ikonos slotként, szöveges gomb nélkül", async () => {
  setup();
  G.hand = "";
  const { inspect } = await import("../src/equipment.js");
  const pole = G.g.nodes.find((n) => n.t == "O" && !n.box);
  assert.ok(pole, "van doboz nélküli oszlop");
  // betáplálatlan oszlopról kábel nem indítható: csak a doboz látszik
  inspect(pole);
  assert.doesNotMatch(ui.innerHTML, /data-args='\["cable"/);
  assert.match(ui.innerHTML, /data-args='\["box",0\]'/);
  G.g.edges.push({ id: 99, a: "KP", b: pole.id, k: 0 });
  inspect(pole);
  const html = ui.innerHTML,
    use = html.split("<h3>Használat az inventoriból</h3>")[1] ?? "";
  assert.ok(use, "van használati rész");
  assert.doesNotMatch(
    use,
    /indítása \(|felszerelése \(/,
    "nincs szöveges gomb",
  );
  const slots = use.match(
    /<button[^>]*class="slot use-slot"[^>]*>[^]*?<\/button>/g,
  );
  // kábelek: 2, 3, 0, 1 darab → három típus; plusz a kötődoboz
  assert.equal(slots.length, 4);
  for (const s of slots) {
    assert.match(s, /data-action="equipAndAct"/);
    assert.match(s, /<svg viewBox="0 0 48 48"/, "itemIcon");
    assert.match(s, /aria-label="[^"]+"/);
  }
  assert.match(slots[0], /<span class="code">1×1<\/span>/);
  assert.match(slots[0], /<span class="count"[^>]*>2<\/span>/);
  assert.match(slots[0], /data-args='\["cable",0\]'/);
  assert.match(slots[3], /data-args='\["box",0\]'/);
});
