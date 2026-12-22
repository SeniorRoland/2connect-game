// A mentés fájlba írása és visszatöltése. A betöltött fájl idegen adat: csak
// az ellenőrzött szerkezet jut a játékba (checkSave), a szövegekben nem lehet
// HTML-jelölés (a panelek innerHTML-t használnak), és hibánál a mostani játék
// érintetlen marad. A mentés formátuma a field3-é (runtime.js saveData).
import { G, boxTypes, sizes, types, ui } from "./state.js";
import { LEVELS } from "./town.js";
import { LAYOUT } from "./layout.js";
import { btn, hide, save, saveData, say } from "./runtime.js";
import { panel } from "./equipment.js";
import { resetCamera } from "./camera.js";
import { COMPLAINTS } from "./ticket.js";
import {
  currentResume,
  loadSaved,
  mergeResults,
  readResults,
  resumeGame,
  resumeInfo,
  showCard,
  toStart,
  writeResults,
} from "./start.js";

export const APP = "GTMR",
  FORMAT = 1,
  MAX_BYTES = 5_000_000;
const BAD = "Ez nem GTMR-mentés, vagy a fájl sérült.",
  NEWER = "Ezt a mentést a játék újabb változata készítette.";

export const exportJson = (now = new Date()) =>
  JSON.stringify({
    app: APP,
    format: FORMAT,
    date: now.toISOString(),
    save: saveData(),
    results: readResults(),
  });
export const fileName = (town, now = new Date()) =>
  "gtmr-" +
  (String(town || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "mentes") +
  "-" +
  now.toISOString().slice(0, 10) +
  ".json";

const isObject = (v) => !!v && typeof v == "object" && !Array.isArray(v),
  number = (v, max = 1e15) =>
    typeof v == "number" && isFinite(v) && Math.abs(v) <= max,
  count = (v, max = 99999) => Number.isInteger(v) && v >= 0 && v <= max,
  counts = (v, length) =>
    Array.isArray(v) && v.length == length && v.every((x) => count(x)),
  list = (v, max, ok) => Array.isArray(v) && v.length <= max && v.every(ok),
  optional = (v, ok) => v == null || ok(v),
  text = (v) => typeof v == "string" && v.length <= 100,
  place = (p) => isObject(p) && number(p.x, 100) && number(p.y, 100);
// Egyetlen szövegben és kulcsban sem lehet HTML-jelölés.
const clean = (v) =>
  typeof v == "string"
    ? !/[<>&"'`]/.test(v)
    : !v || typeof v != "object"
      ? true
      : Object.entries(v).every(([k, x]) => clean(k) && clean(x));

const isLink = (l) =>
  list(l, 3, text) &&
  l.length >= 2 &&
  // a játék portjai, a régi mentések C és D jelölésével együtt (ids.js)
  /^([KC]\d+·P\d+·Sz\d+|[SD]\d+(·\d+)?)$/.test(l[0]) &&
  /^([KC]\d+·P\d+·Sz\d+|[SD]\d+(·\d+)?|CUT)$/.test(l[1]);
function isNode(n) {
  return (
    place(n) &&
    ["K", "O", "A", "H"].includes(n.t) &&
    /^(KP?|[OAH]\d+)$/.test(n.id) &&
    /^#[0-9a-f]{6}$/i.test(n.roof) &&
    optional(n.lot, (v) => count(v, LAYOUT.lots.length - 1)) &&
    optional(n.houseSize, (v) => number(v, 100)) &&
    optional(n.apartments, (v) => count(v, 100) && v > 0) &&
    optional(n.links, (v) => list(v, 1000, isLink)) &&
    optional(n.sp, (v) => list(v, 200, (x) => !x || sizes.includes(x))) &&
    optional(n.splitters, (v) => list(v, 200, (x) => !x || isObject(x)))
  );
}
function isTicket(t, ids) {
  return (
    isObject(t) &&
    count(t.no) &&
    ids.has(t.house) &&
    count(t.text, COMPLAINTS.length - 1) &&
    number(t.ms) &&
    list(t.seen, 1000, (id) => ids.has(id)) &&
    isObject(t.before) &&
    Object.values(t.before).every((v) => count(v)) &&
    list(t.between, 2, (id) => ids.has(id)) &&
    t.between.length == 2
  );
}
function isPlan(p, ids) {
  return (
    isObject(p) &&
    list(p.edges, 2000, (e) => isObject(e) && isCable(e, ids)) &&
    list(p.boxes, 1000, (id) => ids.has(id)) &&
    isObject(p.splitters) &&
    Object.values(p.splitters).every((v) =>
      list(v, 200, (s) => isObject(s) && sizes.includes(s.size)),
    ) &&
    isObject(p.totals) &&
    counts(p.totals.cables, types.length) &&
    count(p.totals.boxes) &&
    counts(p.totals.split, sizes.length) &&
    number(p.cost)
  );
}
// A játékos terve (draft.js): egy pontba legfeljebb egy tervezett kábel fut.
function isDraft(d, ids) {
  return (
    isObject(d) &&
    list(d.edges, 1000, (e) => isObject(e) && isCable(e, ids)) &&
    new Set(d.edges.map((e) => e.b)).size == d.edges.length &&
    isObject(d.splitters) &&
    Object.entries(d.splitters).every(
      ([id, v]) => ids.has(id) && list(v, 200, (s) => sizes.includes(s)),
    )
  );
}
const isCable = (e, ids) =>
  ids.has(e.a) && ids.has(e.b) && e.a != e.b && count(e.k, types.length - 1);
// A field3 tartalma betölthető-e.
export function checkSave(data) {
  const g = data?.g;
  if (!isObject(g) || !clean(data)) return false;
  if (!list(g.nodes, 1000, isNode)) return false;
  const ids = new Set(g.nodes.map((n) => n.id)),
    edgeIds = new Set(
      (Array.isArray(g.edges) ? g.edges : []).map((e) => e?.id),
    );
  return (
    ids.size == g.nodes.length &&
    g.nodes.filter((n) => n.t == "K").length == 1 &&
    g.nodes.some((n) => n.t == "H") &&
    list(
      g.edges,
      2000,
      (e) => isObject(e) && count(e.id) && e.id > 0 && isCable(e, ids),
    ) &&
    edgeIds.size == g.edges.length &&
    new Set(g.edges.map((e) => e.b)).size == g.edges.length &&
    optional(g.town, text) &&
    optional(g.difficulty, (v) => Object.hasOwn(LEVELS, v)) &&
    optional(g.townGeometry, (v) => count(v, 3)) &&
    optional(g.trees, (v) =>
      list(v, 5000, (t) => list(t, 4, (x) => number(x, 100)) && t.length >= 2),
    ) &&
    optional(g.roads, (v) =>
      list(v, 100, (road) =>
        list(
          road,
          2000,
          (p) => list(p, 2, (x) => number(x, 100)) && p.length == 2,
        ),
      ),
    ) &&
    counts(g.stock, types.length) &&
    count(g.boxes) &&
    counts(g.split, sizes.length) &&
    // splitFBT és kétsoros carried.splitters: a kétféle osztó idejéből
    optional(g.splitFBT, (v) => counts(v, sizes.length)) &&
    optional(
      g.carried,
      (v) =>
        isObject(v) &&
        counts(v.cables, types.length) &&
        counts(v.boxes, boxTypes.length) &&
        (counts(v.splitters, sizes.length) ||
          (list(v.splitters, 2, (x) => counts(x, sizes.length)) &&
            v.splitters.length == 2)),
    ) &&
    optional(
      g.progress,
      (v) => isObject(v) && number(v.xp) && list(v.rewarded, 1000, text),
    ) &&
    [g.serial, g.boxSerial, g.span, g.playMs, g.won, g.repairs, g.tool].every(
      (v) => optional(v, number),
    ) &&
    optional(g.plan, (v) => isPlan(v, ids)) &&
    optional(g.draft, (v) => isDraft(v, ids)) &&
    optional(g.tutor, (v) => ids.has(v)) &&
    optional(g.ticket, (v) => isTicket(v, ids)) &&
    optional(
      g.tickets,
      (v) => isObject(v) && count(v.done) && optional(v.best, number),
    ) &&
    place(data.me) &&
    place(data.van) &&
    optional(data.van.a, number) &&
    number(data.angle) &&
    optional(data.hand, text) &&
    (!data.start || ids.has(data.start))
  );
}

// A fájl szövege → { save, results, date } vagy { error }.
export function parseFile(json) {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    return { error: BAD };
  }
  if (!isObject(data) || data.app != APP) return { error: BAD };
  if (number(data.format) && data.format > FORMAT) return { error: NEWER };
  if (data.format !== FORMAT || !checkSave(data.save)) return { error: BAD };
  // a visszavonás előzménye és a tálca nézetállapota nem jön át
  for (const n of data.save.g.nodes) {
    delete n.history;
    delete n.tray;
  }
  return {
    save: data.save,
    results: (Array.isArray(data.results) ? data.results : []).filter(
      (r) =>
        isObject(r) && clean(r) && text(r.date) && !isNaN(Date.parse(r.date)),
    ),
  };
}

// Az ellenőrzött mentés betöltése; ha mégsem megy, a korábbi játék áll vissza.
export function applySave({ save: data, results }) {
  const before = G.g ? JSON.stringify(saveData()) : null;
  if (!loadSaved(JSON.stringify(data))) {
    if (before) loadSaved(before);
    return false;
  }
  Object.assign(G, {
    mode: 1, // mint indításkor: belső nézet
    ride: false,
    doorOpen: false,
    planLayer: false,
    vehicleSpeed: 0,
    wheelTurn: 0,
    wheelSpin: 0,
  });
  resetCamera();
  writeResults(mergeResults(readResults(), results));
  return true;
}

export function downloadSave() {
  if (!G.g) return;
  const url = URL.createObjectURL(
      new Blob([exportJson()], { type: "application/json" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = fileName(G.g.town);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  say("Mentés fájlba: " + a.download);
}

// A beolvasott, még meg nem erősített mentés.
let pending = null;
const onStart = () => G.view == "start";
function show(title, body) {
  if (onStart())
    return showCard(
      '<div class="start-card confirm"><h2>' +
        title +
        "</h2>" +
        body +
        "</div>",
    );
  G.view = "menu";
  panel(title, body);
}
const failed = (message) =>
  show(
    "A betöltés nem sikerült",
    "<p>" +
      message +
      " A mostani játékod nem változott.</p>" +
      btn("Rendben", "cancelImport"),
  );
const summary = (r) =>
  "<b>" +
  (r.town || "névtelen település") +
  "</b>" +
  (LEVELS[r.level] ? " · " + LEVELS[r.level].name : "") +
  " · " +
  r.total +
  " ház · " +
  r.xp +
  " XP";
// A kiválasztott fájl szövege: ellenőrzés, majd megerősítés.
export function offerImport(json) {
  pending = null;
  const file = parseFile(json);
  if (file.error) return failed(file.error);
  pending = file;
  const now = currentResume();
  show(
    "Mentés betöltése",
    "<p>A fájlban: " +
      summary(resumeInfo(file.save)) +
      "</p>" +
      (now
        ? "<p>A mostani játék (" +
          summary(now) +
          ") elvész, ha előbb nem mented fájlba.</p>"
        : "") +
      btn("Betöltés", "confirmImport") +
      btn("Mégse", "cancelImport"),
  );
}
export function confirmImport() {
  const file = pending;
  pending = null;
  if (!file) return cancelImport();
  if (!applySave(file)) return failed(BAD);
  resumeGame();
  save();
  say("Mentés betöltve: " + (G.g.town || ""));
}
export function cancelImport() {
  pending = null;
  if (onStart()) toStart();
  else hide();
}
// Fájlválasztó; a böngésző csak kattintásra nyitja meg.
export function pickSave() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    if (file.size > MAX_BYTES) return failed(BAD);
    try {
      offerImport(await file.text());
    } catch {
      failed("A fájl nem olvasható.");
    }
  };
  input.click();
}
