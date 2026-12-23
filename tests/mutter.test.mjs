// A Glincs morgolódása: helyzetválasztás, ismétlődés, időzítés.
import test from "node:test";
import assert from "node:assert/strict";
import * as M from "../src/mutter.js";

test("mondatok: egyediek, rövidek, helyzetenként van miből választani", () => {
  const all = Object.values(M.LINES).flat();
  assert.equal(new Set(all).size, all.length, "nincs két azonos mondat");
  assert.ok(all.length >= 200, String(all.length));
  for (const [mood, list] of Object.entries(M.LINES)) {
    assert.ok(list.length >= 6, mood);
    for (const line of list) assert.ok(line.length <= 72, line);
  }
  assert.ok(!/\bGTA|grin|gtmr2026|dezso/i.test(all.join(" ")));
});
test("húzás: a teljes készlet előtt nincs ismétlés, utána sem egymás után", () => {
  const bags = {},
    n = M.LINES.walk.length;
  let last = null;
  for (let round = 0; round < 20; round++) {
    const got = Array.from({ length: n }, () => M.drawLine(bags, "walk"));
    assert.equal(new Set(got).size, n);
    assert.notEqual(got[0], last);
    last = got.at(-1);
  }
});
test("raccsolás: minden kimondott mondatban l áll az r helyén", () => {
  assert.equal(
    M.lisp("Rükverc, kettes, bosszú! Micsoda rendőr!"),
    "Lükvelc, kettes, bosszú! Micsoda lendől!",
  );
  const m = M.freshMutter(),
    said = new Set();
  for (const [mood, list] of Object.entries(M.LINES))
    for (let i = 0; i < list.length; i++) {
      M.speak(m, mood);
      assert.ok(!/r/i.test(m.text), m.text);
      said.add(m.text);
    }
  assert.equal(said.size, Object.values(M.LINES).flat().length);
});
test("helyzet: mindegyikhez a maga morgása", () => {
  const base = { notice: 0, stars: 0, left: 20 },
    cases = [
      [{}, "idle"],
      [{ moving: true }, "walk"],
      [{ moving: true, run: true }, "run"],
      [{ run: true }, "idle"],
      [{ crouch: true }, "sneak"],
      [{ full: true }, "full"],
      [{ left: 3 }, "finish"],
      [{ work: "splice" }, "splice"],
      [{ work: "cable" }, "cable"],
      [{ work: "box" }, "box"],
      [{ work: "unload" }, "unload"],
      [{ work: "pick" }, "pick"],
      [{ notice: 0.5 }, "watched"],
      [{ dog: true }, "dog"],
      [{ stars: 2, chased: true, moving: true, run: true }, "chase"],
      [{ stars: 2 }, "hunted"],
      [{ stars: 2, outside: true }, "safe"],
      [{ tree: true, hid: true }, "tree"],
      [{ tree: true, moving: true }, "treeWalk"],
      [{ tree: true, chased: true }, "treeSeen"],
      [{ ride: true }, "parked"],
      [{ ride: true, moving: true }, "drive"],
      [{ ride: true, moving: true, chased: true }, "driveChase"],
    ];
  for (const [s, mood] of cases) {
    assert.equal(M.moodOf({ ...base, ...s }), mood);
    assert.ok(M.LINES[mood], mood);
  }
});
test("időzítés: folyton morog, kis szünetekkel; a sürgős félbeszakít", () => {
  const m = M.freshMutter(),
    run = (s, mood) => {
      let quiet = 0;
      for (let i = 0; i < s * 20; i++) {
        M.stepMutter(m, 0.05, mood);
        quiet += m.text ? 0 : 0.05;
      }
      return quiet;
    };
  assert.ok(run(120, "walk") < 60, "az idő nagyobb részében van felirat");
  // nem sürgős helyzet kivárja a mondat végét
  M.speak(m, "walk");
  run(0.5, "idle");
  assert.equal(m.mood, "walk");
  // sürgős: félbeszakít, de villogni nem hagyja
  M.speak(m, "walk");
  run(0.5, "chase");
  assert.equal(m.mood, "walk");
  run(1, "chase");
  assert.equal(m.mood, "chase");
  const text = m.text;
  run(1.5, "chase");
  assert.equal(m.text, text, "ugyanabban a helyzetben nem vágja el magát");
});
test("a mondat kiírása elég hosszú az elolvasáshoz", () => {
  for (const line of Object.values(M.LINES).flat())
    assert.ok(M.holdTime(line) >= line.length / 20 + 1.5, line);
});
