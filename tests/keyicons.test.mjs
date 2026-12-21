// Ikonok a billentyűnevek helyett (alsó sáv, H súgó): betűs billentyűsapka,
// nyomva tartásnál a betű körül balról jobbra futó, nem záródó nyíl; egér
// három gombbal (bal, jobb, középső), a használt gomb telített.
import test from "node:test";
import assert from "node:assert/strict";
const { keyIcon } = await import("../src/keyicons.js");

const caps = (html) => (html.match(/class="cap[ "]/g) || []).length;
const button = (html, name) =>
  html.match(new RegExp(`class="b ${name}( on)?"`))?.[1] == " on";

test("egyszerű billentyű: sapka a betűvel, nyíl nélkül", () => {
  const h = keyIcon("E");
  assert.equal(caps(h), 1);
  assert.match(h, />E</);
  assert.doesNotMatch(h, /hold|<svg/);
  assert.match(h, /aria-label="E"/);
});

test("nyomva tartás: a betű körül nyitott, balról induló, órairányú nyíl", () => {
  const h = keyIcon("E nyomva");
  assert.match(h, /class="cap hold"/);
  assert.match(h, />E</);
  const d = h.match(/<path class="ring" d="([^"]+)"/)[1];
  assert.match(d, /^M ?2[ ,]12/, "balról indul");
  assert.match(d, /A ?10[ ,]10[ ,]0[ ,]1[ ,]1/, "nagy ív, órairányban");
  assert.doesNotMatch(d, /z/i, "nem záródik");
  assert.match(h, /class="head"/, "nyílhegy");
  assert.match(h, /aria-label="E nyomva"/);
});

test("egér: három gomb, bal kattintásnál csak a bal telített", () => {
  const h = keyIcon("Kattintás");
  assert.match(h, /class="mouse"/);
  assert.equal(button(h, "left"), true);
  assert.equal(button(h, "right"), false);
  assert.equal(button(h, "mid"), false);
  const m = keyIcon("Középső gombbal húzva");
  assert.equal(button(m, "mid"), true);
  assert.equal(button(m, "left"), false);
  assert.equal(button(keyIcon("Bal gombbal húzva"), "left"), true);
});

test("összetett feliratok: csoportok · mentén, több sapka", () => {
  assert.equal(caps(keyIcon("W A S D")), 4);
  assert.equal(caps(keyIcon("← → ↑ ↓")), 4);
  const g = keyIcon("Görgő · + − 0");
  assert.match(g, /class="wheel on"/);
  assert.equal(caps(g), 3);
  const k = keyIcon("Kattintás · Esc");
  assert.equal(button(k, "left"), true);
  assert.match(k, />Esc</);
  assert.equal(caps(keyIcon("Shift")), 1);
  assert.match(
    keyIcon("Shift"),
    /class="cap long"/,
    "hosszú név kisebb betűvel",
  );
  assert.doesNotMatch(keyIcon("E"), /long/);
});

test("nem billentyű (pl. Célkereszt, Kék nyíl): szöveg marad", () => {
  for (const t of ["Célkereszt", "Kék nyíl", "Zöld"]) {
    const h = keyIcon(t);
    assert.equal(caps(h), 0, t);
    assert.match(h, new RegExp(t));
  }
});

test("egér: görgő külön jellel, húzásnál nyíl, jobb gomb", () => {
  const w = keyIcon("Görgő");
  assert.match(w, /class="wheel on"/);
  assert.equal((w.match(/class="arrow"/g) || []).length, 2);
  assert.equal(button(w, "mid"), false, "a görgő nem a középső gomb");
  const m = keyIcon("Középső gombbal húzva");
  assert.equal(button(m, "mid"), true);
  assert.match(m, /class="drag"/);
  assert.match(keyIcon("Bal gombbal húzva"), /class="drag"/);
  const r = keyIcon("Jobb gombbal húzva");
  assert.equal(button(r, "right"), true);
  assert.equal(button(r, "left"), false);
  assert.doesNotMatch(keyIcon("Kattintás"), /drag|wheel/);
});
