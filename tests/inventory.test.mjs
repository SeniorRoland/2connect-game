import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G, ui } = await import("../src/state.js");
const { freshClassic } = await import("../src/town.js");
const { showCarried, equip } = await import("../src/equipment.js");
const { actions } = await import("../src/actions.js");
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
  // megnyitáskor a kijelölés a kézben lévő elemen áll
  assert.match(slotOf(html, "1×4"), /selected/);
});

test("kompakt inventori: kattintásra kijelölés, dupla kattintásra kézbe és bezárás", () => {
  setup();
  equip("none", 0);
  showCarried();
  let html = ui.innerHTML;
  assert.match(html, /Üres a kezed/);
  assert.match(slotOf(html, "1×1"), /data-action="selectSlot"/);
  assert.match(slotOf(html, "1×1"), /data-dbl="equip"/);
  // az osztó kijelölhető, de kézbe nem vehető
  assert.match(slotOf(html, "PLC 1:2"), /data-action="selectSlot"/);
  assert.doesNotMatch(slotOf(html, "PLC 1:2"), /data-dbl/);
  G.invSel = "KD";
  showCarried();
  html = ui.innerHTML;
  assert.match(slotOf(html, "KD"), /selected/);
  assert.match(html, /<p class="inv-info">[^<]*Kötődoboz/);
  assert.equal(typeof actions.selectSlot, "function");
  actions.equip("cable", 0);
  assert.equal(G.hand, "Kábel 1×1");
  assert.equal(ui.hidden, true);
  // más panel nem marad kompakt
  showCarried();
  assert.ok(ui.classList.contains("compact"));
  menu();
  assert.equal(ui.hidden, false);
  assert.ok(!ui.classList.contains("compact"));
});

test("pontképernyő: az inventori kábelei és doboza ikonos slotként, szöveges gomb nélkül", async () => {
  setup();
  G.hand = "";
  const { inspect } = await import("../src/equipment.js");
  const pole = G.g.nodes.find((n) => n.t == "O" && !n.box);
  assert.ok(pole, "van doboz nélküli oszlop");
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
