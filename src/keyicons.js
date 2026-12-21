// Ikonok a billentyűnevek helyett az alsó sávban és a H súgóban. Tiszta
// függvény: a rögzített (nem felhasználótól származó) feliratból HTML-t ad.
// - egyszerű billentyű: sapka a betűvel ("E", "Shift", "Esc", "←");
// - nyomva tartás ("E nyomva"): a betű körül balról induló, órairányban
//   körbefutó, de nem záródó nyíl;
// - egér: három gomb (bal, jobb, középső), a használt gomb telített
//   ("Kattintás", "Bal gombbal húzva", "Középső gombbal húzva", "Görgő").
// A " · " külön csoportokat választ el; a nem billentyű szó szöveg marad.

const NAMED = new Set(["Shift", "Esc", "Enter", "Tab", "Space", "Ctrl"]);
const MOUSE = {
  Kattintás: "left",
  "Bal gombbal húzva": "left",
  "Jobb gombbal húzva": "right",
  "Középső gombbal húzva": "mid",
  Görgő: "mid",
};
const isKey = (t) => [...t].length == 1 || NAMED.has(t);
const esc = (t) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

// a többbetűs név (Shift, Esc) kisebb betűvel fér el az egyforma sapkában
const cap = (t) =>
  `<kbd class="cap${[...t].length > 1 ? " long" : ""}">${esc(t)}</kbd>`;
// Nyomva tartás: a sapka köré rajzolt nyitott körív (r = 10, középpont 12;12)
// a bal pontból (2;12) órairányban a bal alsó pontig, nyílheggyel a végén.
const hold = (t) =>
  `<kbd class="cap hold"><svg viewBox="0 0 24 24" aria-hidden="true">` +
  `<path class="ring" d="M 2 12 A 10 10 0 1 1 4.93 19.07"/>` +
  `<path class="head" d="M 3.2 15.6 L 4.93 19.07 L 8.6 18.3"/>` +
  `</svg><span>${esc(t)}</span></kbd>`;
const mouse = (on) => {
  const b = (name, d) =>
    `<path class="b ${name}${on == name ? " on" : ""}" d="${d}"/>`;
  return (
    `<svg class="mouse" viewBox="0 0 16 24" aria-hidden="true">` +
    `<rect class="body" x="1" y="1" width="14" height="22" rx="7"/>` +
    b("left", "M 1 9 V 8 A 7 7 0 0 1 7.2 1.05 V 9 Z") +
    b("right", "M 15 9 V 8 A 7 7 0 0 0 8.8 1.05 V 9 Z") +
    b("mid", "M 6.6 3.4 H 9.4 V 7.6 H 6.6 Z") +
    `</svg>`
  );
};
function group(g) {
  if (MOUSE[g]) return mouse(MOUSE[g]);
  const tokens = g.split(" ");
  if (!tokens.every((t) => isKey(t) || t == "nyomva"))
    return `<span class="word">${esc(g)}</span>`;
  let out = "";
  tokens.forEach((t, i) => {
    if (t == "nyomva") return;
    out += tokens[i + 1] == "nyomva" ? hold(t) : cap(t);
  });
  return out;
}
export function keyIcon(label) {
  return (
    `<span class="keys" role="img" aria-label="${esc(label)}" title="${esc(label)}">` +
    label.split(" · ").map(group).join('<span class="sep">·</span>') +
    `</span>`
  );
}
