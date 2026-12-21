// Ikonok a billentyűnevek helyett az alsó sávban és a H súgóban. Tiszta
// függvény: a rögzített (nem felhasználótól származó) feliratból HTML-t ad.
// - egyszerű billentyű: sapka a betűvel ("E", "Shift", "Esc", "←");
// - nyomva tartás ("E nyomva"): a betű körül balról induló, órairányban
//   körbefutó, de nem záródó nyíl;
// - egér: három gomb (bal, jobb, középső), a használt gomb a rajz színével
//   kitöltve; húzásnál mellette négyirányú nyíl, görgőnél a középső gomb
//   helyén kitöltött görgő fel-le nyíllal ("Kattintás", "Bal gombbal húzva",
//   "Jobb gombbal húzva", "Középső gombbal húzva", "Görgő").
// A " · " külön csoportokat választ el; a nem billentyű szó szöveg marad.

const NAMED = new Set(["Shift", "Esc", "Enter", "Tab", "Space", "Ctrl"]);
// [gomb, mód]: kattintás, húzás (a gomb mellett négyirányú nyíl) vagy görgő
// (a középső gomb helyén kitöltött görgő, mellette fel-le nyíl)
const MOUSE = {
  Kattintás: ["left", "click"],
  "Bal gombbal húzva": ["left", "drag"],
  "Jobb gombbal húzva": ["right", "drag"],
  "Középső gombbal húzva": ["mid", "drag"],
  Görgő: ["mid", "wheel"],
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
const mouse = ([on, kind]) => {
  const b = (name, d) =>
      `<path class="b ${name}${on == name && kind != "wheel" ? " on" : ""}" d="${d}"/>`,
    side = kind != "click";
  return (
    `<svg class="mouse${side ? " wide" : ""}" viewBox="0 0 ${side ? 23 : 16} 24" aria-hidden="true">` +
    `<rect class="body" x="1" y="1" width="14" height="22" rx="7"/>` +
    b("left", "M 1 9 V 8 A 7 7 0 0 1 7.2 1.05 V 9 Z") +
    b("right", "M 15 9 V 8 A 7 7 0 0 0 8.8 1.05 V 9 Z") +
    (kind == "wheel"
      ? `<rect class="wheel on" x="6.4" y="2.6" width="3.2" height="5.6" rx="1.6"/>` +
        `<path class="arrow" d="M 19.5 3 L 22.5 7.5 H 16.5 Z"/>` +
        `<path class="arrow" d="M 19.5 21 L 22.5 16.5 H 16.5 Z"/>`
      : b("mid", "M 6.6 3.4 H 9.4 V 7.6 H 6.6 Z")) +
    (kind == "drag"
      ? `<path class="drag" d="M 19.5 7 V 17 M 16.5 12 H 22.5 M 18 8.5 L 19.5 7 L 21 8.5 M 18 15.5 L 19.5 17 L 21 15.5 M 18 10.5 L 16.5 12 L 18 13.5 M 21 10.5 L 22.5 12 L 21 13.5"/>`
      : "") +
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
