// Rejtett kódok: az egyik a referenciaterv szerint megépíti a pályát, a másik
// Dezsőt hívja (dezso.js), aki húsz másodpercre megmutatja a tervet.
// A keyboard.js-től független figyelő, így a gyorsbillentyűk változatlanok;
// ami gépelés közben megnyílt, azt a kód végén a finish zárja be.
import { G, sizes, splitterTypes } from "./state.js";
import { hide, save, say } from "./runtime.js";
import { trace } from "./network.js";
import { ensureInventory } from "./equipment.js";
import { applyPlan, ensurePlan, usedTotals } from "./planner.js";
import { traySplitterCounts } from "./tray.js";
import { cancelE, closeRadial } from "./radial.js";
import { showDezso } from "./dezso.js";

const LONGEST = 8, // a leghosszabb kód
  MODIFIERS = ["Shift", "CapsLock", "NumLock"],
  // a csúszka, a jelölőnégyzet és a gomb nem szövegmező
  NOT_TEXT = ["range", "checkbox", "radio", "button", "submit"];

const inTextField = (el) =>
  !!el?.isContentEditable ||
  el?.tagName == "TEXTAREA" ||
  (el?.tagName == "INPUT" && !NOT_TEXT.includes(el.type));

// A legutóbbi leütések (legfeljebb a kód hossza) az e esemény után.
function typed(buffer, e) {
  if (e.repeat || inTextField(e.target) || MODIFIERS.includes(e.key))
    return buffer;
  if (e.ctrlKey || e.altKey || e.metaKey || e.key?.length != 1) return "";
  return (buffer + e.key.toLowerCase().replace("ő", "o")).slice(-LONGEST);
}

const homesLit = () =>
  G.g.nodes.every((n) => n.t != "H" || G.active?.has(n.id));

// `count` darab levonása a készletekből sorban; ha (régi mentésnél) nincs
// elég, nulláig fogy. Visszaadja, melyik készletből mennyi ment el.
function take(lists, i, count) {
  return lists.map((list) => {
    const n = Math.min(count, list[i]);
    list[i] -= n;
    count -= n;
    return n;
  });
}

// A meglévő hálózat anyaga a raktérbe kerül, majd a terv épül meg a raktér,
// utána az inventori anyagából.
function rebuild(g) {
  const { carried } = g,
    old = usedTotals(g);
  old.cables.forEach((n, k) => (g.stock[k] += n));
  g.boxes += old.boxes;
  for (const n of g.nodes) {
    const [plc, fbt] = traySplitterCounts(n);
    plc.forEach((v, i) => (g.split[i] += v));
    fbt.forEach((v, i) => (g.splitFBT[i] += v));
    // a korábbi kábelekre mutató tálcaállapot és visszavonás érvénytelen
    n.history = [];
    if (n.tray) Object.assign(n.tray, { left: null, right: null });
  }
  applyPlan(g, ensurePlan(g).plan);
  const used = usedTotals(g);
  used.cables.forEach((n, k) => take([g.stock, carried.cables], k, n));
  const boxes = Math.min(used.boxes, g.boxes);
  g.boxes -= boxes;
  take([carried.boxes], 0, used.boxes - boxes);
  // a terv PLC osztókkal számol; ha az elfogy, a többi helyre FBT kerül
  sizes.forEach((size, i) => {
    const [a, b] = take(
        [g.split, carried.splitters[0], g.splitFBT, carried.splitters[1]],
        i,
        used.split[i],
      ),
      all = g.nodes.flatMap((n) => n.splitters.filter((s) => s.size == size));
    all.forEach((s, j) => (s.tech = splitterTypes[j < a + b ? 0 : 1]));
  });
}

// Lezárja, ami a gépelés közben vagy előtte nyitva maradt, majd épít.
function finish() {
  cancelE();
  closeRadial();
  G.start = null;
  G.planLayer = false;
  hide();
  if (homesLit()) return say("Itt már minden ház világít. A főnök is.");
  ensureInventory();
  G.hand = "";
  delete G.g.ticket; // a kóddal megoldott hibajegy nem számít
  rebuild(G.g);
  // a kóddal befejezett játék nem kerül az eredménytáblába (start.js)
  G.g.recorded = true;
  trace();
  say("Kész a teljes pálya. A számlán: „egyéb szerelés, 8 leütés”.");
  save();
}

// Dezső kódjában az E felengedéskor játékműveletet végezne (kábelt húz, dobozt
// szerel). Ezért a D utáni E lenyomásakor készül egy másolat, és ha a kód
// végére a játék megváltozott, az áll vissza. Csak a megkezdett kód számít.
let before = null;
const snapshot = () => ({
  g: structuredClone(G.g),
  hand: G.hand,
  start: G.start,
  door: G.doorOpen,
  owner: G.g,
});
const content = (g) => JSON.stringify({ ...g, playMs: 0 });
function restore() {
  const old = before;
  before = null;
  if (!old || old.owner !== G.g || (G.g.won && !old.g.won)) return;
  Object.assign(G, { hand: old.hand, start: old.start, doorOpen: old.door });
  if (content(old.g) == content(G.g)) return;
  const { playMs } = G.g;
  for (const k of Object.keys(G.g)) delete G.g[k];
  Object.assign(G.g, old.g);
  if (playMs != null) G.g.playMs = playMs;
  trace();
}
function dezso() {
  cancelE();
  closeRadial();
  restore();
  showDezso();
  save();
}
const CODES = { gtmr2026: finish, dezso };

export function setupCheat() {
  let buffer = "";
  addEventListener("keydown", (e) => {
    if (G.view == "start" || G.view == "intro" || !G.g) return (buffer = "");
    buffer = typed(buffer, e);
    if (e.key.toLowerCase() == "e" && !e.repeat && buffer.endsWith("de"))
      before = snapshot();
    const code = Object.keys(CODES).find((k) => buffer.endsWith(k));
    if (!code) return;
    buffer = "";
    CODES[code]();
  });
}
