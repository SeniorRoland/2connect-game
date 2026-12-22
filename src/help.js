// Súgó a petike-a-parkban mintájára: a jobb alsó sarokban a helyzethez illő
// billentyűlista (sárga billentyű, mellette a teendő). H ki- és bekapcsolja,
// az állapota a böngészőben megmarad (nem a field3 mentésben).
// A helpEntries mellékhatás nélküli; a DOM a setupHelp-ben jön létre.
import { G } from "./state.js";
import { keyIcon } from "./keyicons.js";

const STORE = "2connect-help";

// s: { view, mode, ride, start, hand, near, nearRear, nearVan, won, shortage, ticket,
//      fsSupported, fullscreen, escLocked }
// Eredmény: [billentyű, leírás] párok.
export function helpEntries(s) {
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
  G.helpOn = stored != "0";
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
  const entries = helpEntries(s),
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
    dt.innerHTML = keyIcon(k);
    dd.textContent = d;
    dl.append(dt, dd);
  }
  box.replaceChildren(dl);
  fit();
}
