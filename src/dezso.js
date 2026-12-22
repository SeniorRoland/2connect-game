// Dezső: a rejtett kódjára (cheat.js) húsz másodpercre megmutatja a térképen a
// referenciatervet, és közben nagyon sajnálja, hogy szólnia kell. A hálózathoz
// és a készlethez nem nyúl. Húsz másodperc után, vagy ha a játékos közben
// bezárja a térképet, minden visszaáll.
import { G } from "./state.js";
import { hide } from "./runtime.js";
import { release } from "./pointer.js";
import { ensurePlan } from "./planner.js";

export const DEZSO_MS = 20000;
// Állapotonként négy sor, egyenként 5 másodpercig.
export const SORRY = {
  // még semmi sincs megépítve
  empty: [
    "Jaj, elnézést, hogy zavarom! Dezső vagyok. Ez így sajnos… nem jó megoldás. Mert még nincs is. Bocsánat!",
    "Az én hibám, hogy nem szóltam előbb! Már reggel itt kellett volna állnom ezzel a térképpel. Úgy szégyellem magam!",
    "Tessék, ez lenne a jó. Ne haragudjon, hogy én mutatom, biztosan rosszul is tartom. Elnézést, elnézést!",
    "Már megyek is, bocsánat, hogy itt voltam! És azért is, hogy elmegyek. Tényleg végtelenül sajnálom!",
  ],
  // van hálózat, de nem világít minden ház
  wrong: [
    "Jaj, elnézést! Dezső vagyok. Borzasztóan sajnálom, de… ez a megoldás nem jó. Ne haragudjon, kérem!",
    "Nem Ön rontotta el, én! Láttam, hogy nem jó, és nem mertem szólni. Bocsásson meg, ha tud. Én nem tudok magamnak.",
    "Ez lenne a jó megoldás. Elnézést, hogy pont én mutatom, biztosan rosszul is tartom a térképet. Úgy röstellem!",
    "Bocsánat, már itt sem vagyok! Olyan szépen dolgozott, erre jövök én… Tényleg, végtelenül sajnálom! Elnézést!",
  ],
  // minden ház világít
  won: [
    "Jaj, elnézést! Dezső vagyok. Azt jöttem mondani, hogy nem jó a megoldás… de hát jó. Istenem, de sajnálom!",
    "Hogy kételkedhettem Önben?! Az én hibám, mindig az enyém. Bocsásson meg, ha tud. Én nem tudok magamnak.",
    "Azért itt a terv, ha már kihoztam. Elnézést, biztosan rosszul is tartom. Ne is nézzen ide, úgy szégyellem!",
    "Már megyek is, bocsánat, hogy zavartam! És hogy húsz másodpercig tartott. Tényleg, végtelenül sajnálom!",
  ],
};
export function sorryKind(g, active) {
  if (g.nodes.every((n) => n.t != "H" || active?.has(n.id))) return "won";
  return g.edges.length ? "wrong" : "empty";
}
export const sorryLine = (kind, ms) =>
  SORRY[kind][
    Math.max(
      0,
      Math.min(SORRY[kind].length - 1, Math.floor((ms / DEZSO_MS) * 4)),
    )
  ];

let root = null,
  text = null;
export function showDezso(now = performance.now()) {
  ensurePlan(G.g);
  const back = G.view == "map" ? "map" : "play";
  hide();
  release(G.mode == 1 && !G.ride);
  G.view = "map";
  G.keys = {};
  G.until = 0; // a gépelés közben felugrott üzenet eltűnik
  G.dezso = { from: now, kind: sorryKind(G.g, G.active), back };
  stepDezso(now);
}
// Képkockánként a loop.js hívja.
export function stepDezso(now) {
  const d = G.dezso;
  if (d && (G.view != "map" || now - d.from >= DEZSO_MS)) {
    G.dezso = null;
    if (G.view == "map" && d.back != "map") hide();
  }
  if (!root) return;
  if (root.hidden == !!G.dezso) root.hidden = !G.dezso;
  if (!G.dezso) return;
  const line = sorryLine(d.kind, now - d.from);
  if (text.textContent != line) text.textContent = line;
}
export function setupDezso() {
  root = document.createElement("div");
  root.id = "dezso";
  root.hidden = true;
  root.setAttribute("role", "status");
  const face = document.createElement("span");
  face.className = "face";
  face.setAttribute("aria-hidden", "true");
  face.textContent = "🙇";
  const box = document.createElement("div"),
    name = document.createElement("b");
  name.textContent = "Dezső";
  text = document.createElement("p");
  box.append(name, text);
  root.append(face, box);
  document.body.append(root);
}
