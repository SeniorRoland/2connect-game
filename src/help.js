// Súgó a petike-a-parkban mintájára: a jobb alsó sarokban a helyzethez illő
// billentyűlista (sárga billentyű, mellette a teendő). H ki- és bekapcsolja,
// az állapota a böngészőben megmarad (nem a field3 mentésben).
// A helpEntries mellékhatás nélküli; a DOM a setupHelp-ben jön létre.
import { G } from "./state.js";

const STORE = "2connect-help";

// s: { view, mode, ride, start, hand, near, nearRear, nearVan, trayMode }
// Eredmény: [billentyű, leírás] párok.
export function helpEntries(s) {
  if (s.view == "tray")
    return [
      ...(s.trayMode == "3d"
        ? [
            ["Kattintás", "szálvég vagy port kijelölése, a párjára kötés"],
            ["Kattintás a kötésre", "bontás"],
            ["Jobb vagy középső gombbal húzva", "forgatás"],
            ["Görgő", "nagyítás"],
            ["Dupla kattintás", "nézet alaphelyzetbe"],
          ]
        : [
            ["Kattintás · húzás", "két végpont összekötése"],
            ["Kattintás a vonalra", "bontás"],
          ]),
      ["2D · 3D", "nézetváltás a panelfejlécben"],
      ["Esc · ×", "tálca bezárása"],
      ["H", "súgó elrejtése"],
    ];
  if (s.view == "map")
    return [
      ["Zöld", "van jel"],
      ["Piros", "szakadás"],
      ["Szürke", "nincs jel"],
      ["Kék nyíl", "a szerelő"],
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
    if (s.start)
      out.push(
        ["E", "második vég rögzítése"],
        ["X", "kábel lehelyezésének megszakítása"],
      );
    else if (s.near)
      out.push([
        "E",
        s.near.id +
          (s.hand
            ? ": felszerelés"
            : s.near.t == "H"
              ? ": vizsgálat"
              : ": kábel indítása vagy vizsgálat"),
      ]);
    else if (s.hand) out.push(["E", "felszerelés a helyszínen"]);
    else if (s.nearRear) out.push(["E", "hátsó ajtó, raktér"]);
    if (s.near?.box && !s.start) out.push(["T", "kötéstálca"]);
    if (s.nearRear && !s.start) out.push(["B", "hátsó ajtó"]);
    if (s.nearVan && !s.start) out.push(["F", "beszállás"]);
    out.push(["I", "inventori"]);
  }
  out.push(["V", iso ? "belső nézet (FPS)" : "izometrikus nézet"]);
  if (iso)
    out.push(
      ["← →", "negyed fordulat"],
      ["Középső gombbal húzva", "szabad forgatás"],
      ["Bal gombbal húzva", "körülnézés"],
      ["Görgő · + − 0", "nagyítás"],
    );
  else
    out.push(
      ["Kattintás · Esc", "egér rögzítése · feloldása"],
      ["← → ↑ ↓", "nézelődés"],
    );
  out.push(
    ["M", "térkép"],
    ["N", G.sound?.muted ? "hang be" : "hang némítása"],
    ["O", "menü, útmutató, új játék"],
    ["H", "súgó elrejtése"],
  );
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
    place = () =>
      (box.style.bottom = foot.hidden
        ? "15px"
        : Math.round(innerHeight - foot.getBoundingClientRect().top + 10) +
          "px");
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
export function toggleHelp() {
  G.helpOn = !G.helpOn;
  try {
    localStorage.setItem(STORE, G.helpOn ? "1" : "0");
  } catch {}
}
// Képkockánként: csak akkor építi újra, ha a lista változott.
export function renderHelp(s, visible) {
  if (!box) return;
  box.hidden = !visible || !G.helpOn;
  if (box.hidden) return;
  const entries = helpEntries(s),
    key = JSON.stringify(entries);
  if (key == shown) return;
  shown = key;
  const dl = document.createElement("dl");
  for (const [k, d] of entries) {
    const dt = document.createElement("dt"),
      dd = document.createElement("dd");
    dt.textContent = k;
    dd.textContent = d;
    dl.append(dt, dd);
  }
  box.replaceChildren(dl);
}
