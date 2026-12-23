// Súgó a petike-a-parkban mintájára: a jobb alsó sarokban a helyzethez illő
// billentyűlista (sárga billentyű, mellette a teendő). H ki- és bekapcsolja,
// az állapota a böngészőben megmarad (nem a field3 mentésben).
// A helpEntries mellékhatás nélküli; a DOM a setupHelp-ben jön létre.
import { G } from "./state.js";
import { controlIcon } from "./touchmode.js";

const STORE = "2connect-help";

// s: { view, mode, ride, start, hand, near, nearRear, nearVan, won, shortage, ticket,
//      heist, fsSupported, fullscreen, escLocked }
// Eredmény: [billentyű, leírás] párok.
// Érintéses módban a karok és a gombok (a felirat ikonja: touchmode.js).
export function touchEntries(s) {
  if (s.heist) return heistTouch(s);
  if (s.view == "map")
    return [
      ["Tervezés", s.planning ? "vége a × gombbal" : "saját terv rajzolása"],
      ...(s.planning
        ? [["Koppintás", "pont: kijelölés, új szakasz · vonal: törlés"]]
        : []),
      ["Térkép ikon", "vissza"],
    ];
  const iso = s.mode == 2,
    out = [];
  if (s.ride)
    out.push(["Bal kar", "gáz, fék, kormány"], ["F", "kiszállás, állva"]);
  else {
    out.push(["Bal kar", "mozgás, a peremén futás"]);
    if (!iso) out.push(["Jobb kar", "nézelődés"]);
    out.push(
      ["Kattintás", "a gombra írt művelet a közeli (nézett) ponton"],
      ["E nyomva", "gyorsmenü: koppints egy elemre"],
      ["I", "inventori, más elem kézbe vétele"],
    );
    if (s.near?.box && s.near.t != "H" && !s.start)
      out.push(["T", "kötéstálca"]);
    if (s.nearRear && !s.start) out.push(["B", "hátsó ajtó"]);
    if (s.nearVan && !s.start) out.push(["F", "beszállás"]);
    if (s.start) out.push(["X", "kábel lehelyezésének megszakítása"]);
  }
  if (iso) out.push(["Húzás", "körülnézés"], ["Két ujj", "nagyítás"]);
  if (s.ticket || s.shortage) out.push(["J", "tipp"]);
  return out;
}
// Glincs Titkos Akciója (glincs.js): a Glincs irányítása; az építés billentyűi itt nem élnek.
const TREE_HELP = [
  "G",
  "karácsonyfa-alak 15 másodpercig: állj mozdulatlanul, és nem vesznek észre",
];
const HEIST_RULES = [
  ["Sorrend", "a házaktól befelé: kötések, kábel, a végén a dobozok"],
  ["Körözés", "a kék kör a veszélyes zóna: menj ki belőle, és várj"],
];
function heistTouch(s) {
  if (s.view == "map") return [["Térkép ikon", "vissza"], ...HEIST_RULES];
  const out = s.ride
    ? [
        ["Bal kar", "gáz, fék, kormány"],
        ["F", "kiszállás, állva"],
      ]
    : [
        ["Bal kar", "mozgás, a peremén futás"],
        ...(s.mode == 2 ? [] : [["Jobb kar", "nézelődés"]]),
        ["E nyomva", "munka: tartsd nyomva a gombot, közben állj"],
        ["C", "guggolás: feleakkora távolságból látnak"],
        TREE_HELP,
        ...(s.nearVan ? [["F", "beszállás"]] : []),
      ];
  if (s.mode == 2) out.push(["Húzás", "körülnézés"], ["Két ujj", "nagyítás"]);
  return [...out, ...HEIST_RULES];
}
function heistKeys(s) {
  const iso = s.mode == 2,
    end = [
      ["M", s.view == "map" ? "vissza" : "térkép"],
      ["H", "súgó elrejtése"],
    ];
  if (s.view == "map") return [...HEIST_RULES, ...end];
  const out = s.ride
    ? [
        ["W S", "gáz és fék"],
        ["A D", "kormányzás"],
        ["F", "kiszállás"],
      ]
    : [
        ["W A S D", iso ? "mozgás a képernyő irányában" : "mozgás"],
        [
          "Shift",
          "futás: sokkal gyorsabb vagy a rendőröknél, de a kutyák meghallják",
        ],
        ["E nyomva", "bontás, pakolás az autóba, zsákmány felvétele"],
        ["C", "guggolás: feleakkora távolságból látnak"],
        TREE_HELP,
        ...(s.nearVan ? [["F", "beszállás"]] : []),
      ];
  out.push(["V", iso ? "belső nézet (FPS)" : "izometrikus nézet"]);
  out.push(
    ...(iso
      ? [
          ["← →", "negyed fordulat"],
          ["Görgő · + − Z", "nagyítás, Z: alaphelyzet"],
        ]
      : [["Kattintás · Esc", "egér rögzítése · feloldása"]]),
    ...HEIST_RULES,
    ["O", "szünet, feladás"],
    ...end,
  );
  return out;
}
export function helpEntries(s) {
  if (s.heist) return heistKeys(s);
  if (s.view == "map")
    return [
      ["P", s.planning ? "tervezés vége" : "saját terv rajzolása"],
      ...(s.planning
        ? [
            ["Kattintás", "pont: kijelölés, új szakasz · vonal: törlés"],
            ["1 2 3 4", "a tervezett kábel típusa"],
          ]
        : s.won
          ? [["R", "referenciaterv be / ki"]]
          : []),
      ["M", "vissza"],
      ["H", "súgó elrejtése"],
    ];
  const iso = s.mode == 2,
    out = [];
  if (s.ride)
    out.push(["W S", "gáz és fék"], ["A D", "kormányzás"], ["F", "kiszállás"]);
  else {
    if (iso) out.push(["W A S D", "mozgás a képernyő irányában"]);
    else out.push(["W S", "előre, hátra"], ["A D", "oldalazás"]);
    out.push(["Shift", "futás"]);
    if (!iso)
      out.push([
        "Célkereszt",
        "nézz a pontra vagy az autó hátuljára: csak a nézett objektum kezelhető",
      ]);
    if (s.start)
      out.push(
        ["Kattintás · E", "második vég rögzítése"],
        ["X", "kábel lehelyezésének megszakítása"],
      );
    else if (s.near)
      out.push([
        "E",
        s.near.id +
          (s.hand
            ? ": kezelés (jel, kábelek, törlés, javítás)"
            : s.near.t == "H"
              ? ": vizsgálat"
              : ": kezelés (kábel indítása, doboz, törlés)"),
      ]);
    if (s.hand && !s.start)
      out.push(["Kattintás", "a kézben levő eszköz használata a ponton"]);
    else if (s.nearRear) out.push(["E", "hátsó ajtó, raktárképernyő"]);
    if (s.near?.box && s.near.t != "H" && !s.start)
      out.push(["T", "kötéstálca"]);
    if (s.nearRear && !s.start) out.push(["B", "hátsó ajtó"]);
    if (s.nearVan && !s.start) out.push(["F", "beszállás"]);
    out.push(["I", "inventori, más elem kézbe vétele"]);
    if (!s.start) out.push(["1 2 3 4 · 5 · 0", "kábelek · doboz · üres kéz"]);
    out.push(["E nyomva", "gyorsmenü: A/D körbe, W kifelé, elengedve választ"]);
    if (iso && !s.hand)
      out.push(["Kattintás", "alapakció (az alsó sáv mutatja, mit csinál)"]);
  }
  out.push(["V", iso ? "belső nézet (FPS)" : "izometrikus nézet"]);
  if (iso)
    out.push(
      ["← →", "negyed fordulat"],
      ["Középső gombbal húzva", "szabad forgatás"],
      ["Bal gombbal húzva", "körülnézés"],
      ["Görgő · + − Z", "nagyítás, Z: alaphelyzet"],
    );
  else
    out.push(
      [
        // teljes képernyőn elfogott Esc: csak a nyomva tartott Esc enged el
        s.fullscreen && s.escLocked
          ? "Kattintás · Esc nyomva"
          : "Kattintás · Esc",
        "rögzítés, rögzítve alapakció · feloldás",
      ],
      ["← → ↑ ↓", "nézelődés"],
    );
  if (s.ticket) out.push(["J", "tipp: hol lehet a hiba"]);
  else if (s.shortage) out.push(["J", "tipp: kevés az anyag a befejezéshez"]);
  out.push(
    ["M", s.start ? "térkép, a légkábel hatókörével" : "térkép"],
    ["N", G.sound?.muted ? "hang be" : "hang némítása"],
    ["U", "útmutató"],
    ["O", "menü: hang, téma, új játék"],
  );
  if (s.fsSupported)
    out.push([
      "K",
      s.fullscreen ? "kilépés a teljes képernyőből" : "teljes képernyő",
    ]);
  out.push(["H", "súgó elrejtése"]);
  return out;
}

let box = null,
  shown = "";
export function setupHelp() {
  box = document.createElement("div");
  box.id = "help";
  document.body.append(box);
  // az alsó sáv (footer) fölött, akármilyen magas; csak méretváltozáskor mér
  const foot = document.querySelector("footer"),
    place = () => {
      box.style.bottom = foot.hidden
        ? "15px"
        : Math.round(innerHeight - foot.getBoundingClientRect().top + 10) +
          "px";
      fit();
    };
  if (foot && typeof ResizeObserver == "function") {
    new ResizeObserver(place).observe(foot);
    addEventListener("resize", place);
  }
  let stored = null;
  try {
    stored = localStorage.getItem(STORE);
  } catch {}
  // kis képernyőn a súgó sokat takar: érintéses módban csak kérésre látszik
  G.helpOn = stored ? stored != "0" : !G.touch;
}
// Ha a lista nem fér el a felső ikonsor alatt, előbb sűrűbb lesz (tight), és ha
// úgy is hosszú, kéthasábos (cols).
function fit() {
  if (!box || box.hidden) return;
  box.classList.remove("tight", "cols");
  const tools = document.querySelector("#tools"),
    top = (tools?.getBoundingClientRect().bottom || 0) + 8;
  for (const cls of ["tight", "cols"]) {
    if (box.getBoundingClientRect().top >= top) return;
    box.classList.add(cls);
  }
}
export function toggleHelp() {
  G.helpOn = !G.helpOn;
  try {
    localStorage.setItem(STORE, G.helpOn ? "1" : "0");
  } catch {}
}
// Képkockánként: csak akkor építi újra, ha a lista változott.
export function renderHelp(s, visible) {
  if (!box) return;
  const was = box.hidden;
  box.hidden = !visible || !G.helpOn;
  if (box.hidden) return;
  const entries = G.touch ? touchEntries(s) : helpEntries(s),
    key = JSON.stringify(entries);
  if (key == shown) {
    if (was) fit(); // újra látszik: közben változhatott az ablak
    return;
  }
  shown = key;
  const dl = document.createElement("dl");
  for (const [k, d] of entries) {
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    // a billentyű ikonként (keyicons.js); a felirat rögzített, nem felhasználói adat
    dt.innerHTML = controlIcon(k);
    dd.textContent = d;
    dl.append(dt, dd);
  }
  box.replaceChildren(dl);
  fit();
}
