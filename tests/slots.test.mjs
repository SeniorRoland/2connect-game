// Grafikus inventori: tárgytípusonként egy slot darabszámmal, rajzzal.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { slotList, itemIcon, slotOfHand, slotLabel } = await import(
  "../src/slots.js"
);
const g = {
  stock: [3, 0, 2, 1],
  boxes: 4,
  split: [1, 0, 2],
  splitFBT: [0, 5, 0],
  carried: {
    cables: [0, 2, 0, 0],
    boxes: [1],
    splitters: [
      [0, 1, 0],
      [0, 0, 3],
    ],
  },
};

test("minden tárgytípusnak egy slot, a raktérben és az inventoriban is", () => {
  for (const side of ["stock", "carried"]) {
    const slots = slotList(g, side);
    assert.equal(slots.length, 4 + 1 + 6, side);
    assert.equal(new Set(slots.map((s) => s.code)).size, slots.length);
  }
  const stock = slotList(g, "stock");
  assert.deepEqual(
    stock.map((s) => s.count),
    [3, 0, 2, 1, 4, 1, 0, 2, 0, 5, 0],
  );
  const carried = slotList(g, "carried");
  assert.deepEqual(
    carried.map((s) => s.count),
    [0, 2, 0, 0, 1, 0, 1, 0, 0, 0, 3],
  );
});

test("a slot azonosítója és típusa szövegként", () => {
  const s = slotList(g, "carried");
  assert.deepEqual(
    [s[1], s[4], s[10]].map(({ code, type }) => [code, type]),
    [
      ["1×4", "Kábel"],
      ["KD", "Kötődoboz"],
      ["FBT 1:8", "Osztó"],
    ],
  );
  assert.deepEqual([s[10].kind, s[10].i, s[10].tech], ["splitter", 2, 1]);
});

test("szűrés egy tárolóra (FPS-ben a célzott polc)", () => {
  assert.deepEqual(
    [...new Set(slotList(g, "stock", "splitter").map((s) => s.kind))],
    ["splitter"],
  );
  assert.equal(slotList(g, "stock", "cable").length, 4);
});

test("minden tárgynak saját rajza van; az osztó kimenetei látszanak", () => {
  const icons = slotList(g, "stock").map((s) => itemIcon(s));
  assert.equal(new Set(icons).size, icons.length, "különböző rajzok");
  for (const icon of icons) assert.match(icon, /^<svg [^>]*aria-hidden="true"/);
  const outputs = (s) => (itemIcon(s).match(/class="out"/g) || []).length;
  assert.deepEqual(
    slotList(g, "stock", "splitter").map(outputs),
    [2, 4, 8, 2, 4, 8],
  );
});

test("a kézben levő eszköz slotja", () => {
  assert.equal(slotOfHand("Kábel 2×6", 2), "2×6");
  assert.equal(slotOfHand("Doboz", 0), "KD");
  assert.equal(slotOfHand("", 0), null);
});

test("a kábelslot felirata a típus: pászma × szálszám", () => {
  const cables = slotList(g, "carried", "cable");
  assert.deepEqual(cables.map(slotLabel), ["1×1", "1×4", "2×6", "4×6"]);
  // az osztó és a kötődoboz típusát az ikon mutatja, nincs felirat
  for (const s of slotList(g, "carried").filter((s) => s.kind != "cable"))
    assert.equal(slotLabel(s), null);
});
