// Grafikus inventori: tárgytípusonként egy slot (azonos típus egy helyen,
// darabszámmal), saját rajzzal, rövid azonosítóval és típusnévvel.
// Mellékhatás nélküli; a panelek az equipment.js-ben készülnek.
import { boxTypes, sizes, splitterTypes, types } from "./state.js";

// A kábeldob színe a szálszám szerint (1, 4, 12, 24 szál).
const CABLE_COLORS = ["#f2b233", "#3b8eea", "#a46be8", "#e0524f"],
  SPLITTER_COLORS = ["#c9d2d8", "#f08a3c"];

// side: "stock" (az autó raktere) vagy "carried" (inventori);
// only: csak egy tároló ("cable", "box", "splitter").
export function slotList(g, side, only = null) {
  const stock = side == "stock",
    out = [];
  if (!only || only == "cable")
    types.forEach((t, i) =>
      out.push({
        kind: "cable",
        i,
        tech: 0,
        code: t.join("×"),
        type: "Kábel",
        count: stock ? g.stock[i] : g.carried.cables[i],
      }),
    );
  if (!only || only == "box")
    boxTypes.forEach((name, i) =>
      out.push({
        kind: "box",
        i,
        tech: 0,
        code: "KD",
        type: name,
        count: stock ? g.boxes : g.carried.boxes[i],
      }),
    );
  if (!only || only == "splitter")
    splitterTypes.forEach((tech, t) =>
      sizes.forEach((size, i) =>
        out.push({
          kind: "splitter",
          i,
          tech: t,
          code: tech + " 1:" + size,
          type: "Osztó",
          count: stock
            ? (t == 0 ? g.split : g.splitFBT)[i]
            : g.carried.splitters[t][i],
        }),
      ),
    );
  return out;
}

// A raktárképernyő csoportjai, mindkét oldalon azonos sorrendben:
// kábelek, osztók, kötésszerelvények (kötődobozok).
export const GROUPS = [
  ["cable", "Kábelek"],
  ["splitter", "Osztók"],
  ["box", "Kötésszerelvények"],
];
export function slotGroups(g, side) {
  return GROUPS.map(([key, title]) => ({
    key,
    title,
    slots: slotList(g, side, key),
  }));
}

// A slot alatti rövid felirat: a kábelnél a típus (pászma × szálszám), mert a
// dob rajzán csak az összes szálszám látszik; az osztót és a dobozt az ikon mutatja.
export function slotLabel(s) {
  return s.kind == "cable" ? s.code : null;
}

// A kézben levő eszköz slotjának azonosítója (kiemeléshez).
export function slotOfHand(hand, tool) {
  if (hand == "Doboz") return "KD";
  if (hand && hand.startsWith("Kábel") && types[tool])
    return types[tool].join("×");
  return null;
}

// A tárgy rajza (48×48 SVG; csak állandó jelölés, felhasználói adat nincs).
export function itemIcon({ kind, i, tech }) {
  const open =
      '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">',
    close = "</svg>";
  if (kind == "cable") {
    const c = CABLE_COLORS[i],
      [tubes, fibers] = types[i];
    // kábeldob: két perem, a tengelyen a kábel menetei, a közepén a szálszám
    let turns = "";
    for (let k = 0; k < tubes; k++)
      turns +=
        '<rect x="' +
        (12 + k * (24 / tubes)) +
        '" y="14" width="' +
        (24 / tubes - 1) +
        '" height="20" rx="2" fill="' +
        c +
        '"/>';
    return (
      open +
      '<ellipse cx="9" cy="24" rx="5" ry="17" fill="#7b5a3a"/>' +
      turns +
      '<ellipse cx="39" cy="24" rx="5" ry="17" fill="#9a7148"/>' +
      '<circle cx="39" cy="24" r="3" fill="#3b2a1a"/>' +
      '<text x="24" y="28" text-anchor="middle" font-size="10" font-weight="bold" fill="#102338">' +
      tubes * fibers +
      "</text>" +
      close
    );
  }
  if (kind == "box")
    return (
      open +
      '<rect x="8" y="10" width="32" height="28" rx="4" fill="#14b8ac"/>' +
      '<rect x="8" y="10" width="32" height="7" rx="3" fill="#0e8f86"/>' +
      '<circle cx="16" cy="38" r="2.5" fill="#2b3a44"/><circle cx="32" cy="38" r="2.5" fill="#2b3a44"/>' +
      close
    );
  // osztó: bal oldalon egy bemenet, jobb oldalon N kimenet
  const n = sizes[i],
    body = SPLITTER_COLORS[tech];
  let outs = "";
  for (let k = 0; k < n; k++) {
    const y = 10 + ((k + 0.5) * 28) / n;
    outs +=
      '<line class="out" x1="30" y1="' +
      y +
      '" x2="44" y2="' +
      y +
      '" stroke="#65efc5" stroke-width="' +
      (n > 4 ? 1.5 : 2.5) +
      '"/>';
  }
  return (
    open +
    '<line x1="3" y1="24" x2="16" y2="24" stroke="#ffd166" stroke-width="3"/>' +
    '<path d="M16 14 L30 9 L30 39 L16 34 Z" fill="' +
    body +
    '"/>' +
    outs +
    '<text x="24" y="47" text-anchor="middle" font-size="9" font-weight="bold" fill="#ffffff">1:' +
    n +
    "</text>" +
    close
  );
}
