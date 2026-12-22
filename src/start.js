// Kezdőképernyő és eredmények. A befejezett játékok eredményei a field3
// mentéstől külön kulcsban élnek; a tiszta függvények Node-ból tesztelhetők.
import { G, ui } from "./state.js";
import { VAN } from "./van.js";
import { settle } from "./collide.js";
import { startIntro } from "./intro.js";
import {
  LEVELS,
  applyGeometry,
  upgradeTrees,
  freshLevel,
  mapHalf,
  plantTrees,
  upgradeTown,
} from "./town.js";
import { trace } from "./network.js";
import { metres } from "./span.js";
import { btn, hide, save } from "./runtime.js";
import { ensureInventory } from "./equipment.js";
import { ensurePlan } from "./planner.js";
import { migrateIds } from "./ids.js";
import { costPercent } from "./menu.js";
import { release } from "./pointer.js";
import { winterOn } from "./winter.js";
import { firstTutor } from "./tutor.js";
import { FULL_NAME, NAME, VERSION, WINTER_NAME } from "./name.js";

export const RESULTS_KEY = "2connect.eredmenyek";
export const MAX_RESULTS = 10;

// Beágyazott (sandbox) oldalon a localStorage elérése is kivételt dobhat
// (már a globalThis.localStorage olvasása is), ezért a tár a try-on belül.
export function readResults(store) {
  try {
    store ??= globalThis.localStorage;
    const list = JSON.parse(store?.getItem(RESULTS_KEY) ?? "[]");
    // idegen vagy kézzel szerkesztett érték: csak az objektum elemek maradnak
    return Array.isArray(list)
      ? list.filter((r) => r && typeof r == "object" && !Array.isArray(r))
      : [];
  } catch {
    return [];
  }
}
export function writeResults(list, store) {
  try {
    store ??= globalThis.localStorage;
    store.setItem(RESULTS_KEY, JSON.stringify(list));
  } catch {}
}
export const addResult = (list, result) =>
  [result, ...list].slice(0, MAX_RESULTS);

// Két eredménylista egyesítése (mentésfájl): dátum szerint a legújabbak,
// ismétlés nélkül.
export const mergeResults = (a, b) =>
  [...new Map([...b, ...a].map((r) => [r.date, r])).values()]
    .sort((x, y) => String(y.date).localeCompare(String(x.date)))
    .slice(0, MAX_RESULTS);

// Szintenként a legkisebb költség-% indexe; holtversenyben a régebbi (a lista
// a legújabbal kezdődik, így a nagyobb index nyer).
export function bestByLevel(list) {
  const best = {};
  list.forEach((r, i) => {
    if (!r?.level || typeof r.percent != "number") return;
    const b = best[r.level];
    if (b === undefined || r.percent <= list[b].percent) best[r.level] = i;
  });
  return best;
}

// A „Folytatás” kártya adatai; értelmezhetetlen mentésnél null. A kész (won)
// pálya is folytatható: hibajegyekkel vagy továbbépítéssel.
export function resumeInfo(saved, active = 0) {
  const g = saved?.g;
  if (!g || !Array.isArray(g.nodes)) return null;
  if (g.won && !g.nodes.some((n) => n.t == "H")) return null;
  return {
    ...(g.won ? { won: true, ticket: g.ticket?.house || null } : {}),
    town: g.town || "",
    level: g.difficulty || null,
    active,
    total: g.nodes.filter((n) => n.t == "H").length,
    xp: g.progress?.xp || 0,
  };
}

// Játékidő a képkocka idejéből (s): csak az új játéknál (startGame: 0-ról)
// nő, a régi mentésé hiányzik („–”); 1 s-nál hosszabb szünet nem számít.
export function addPlayTime(g, seconds) {
  if (typeof g?.playMs == "number" && seconds >= 0 && seconds < 1)
    g.playMs += seconds * 1000;
}
export function formatTime(ms) {
  if (typeof ms != "number" || !isFinite(ms)) return "–";
  const s = Math.floor(ms / 1000),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    pad = (n) => String(n).padStart(2, "0");
  return h ? h + ":" + pad(m) + ":" + pad(s % 60) : m + ":" + pad(s % 60);
}

const escapeHtml = (text) =>
  String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

// Győzelemkor egyszer: a rekord a mentésen jelölve (g.recorded), így a
// betöltött kész játék vagy a második jelzés nem ír újra.
export function recordWin(store) {
  const g = G.g;
  if (!g || g.recorded) return;
  g.recorded = true;
  writeResults(
    addResult(readResults(store), {
      date: new Date().toISOString(),
      level: g.difficulty || null,
      town: g.town || "",
      xp: g.progress?.xp || 0,
      percent: costPercent(),
      playMs: typeof g.playMs == "number" ? Math.round(g.playMs) : null,
    }),
    store,
  );
}

// A field3 mentés visszaállítása (régi mentések átalakításával); hibánál
// false, és nincs betöltött játék.
export function loadSaved(json) {
  try {
    ({
      g: G.g,
      me: G.me,
      van: G.van,
      angle: G.angle,
      hand: G.hand,
      start: G.start,
      mode: G.mode,
    } = migrateIds(JSON.parse(json)));
    // régi mentés: a referenciaterv pótlása (a készlet változatlan)
    ensurePlan(G.g);
    // Csak az 1-es (jelzés nélküli) mentés régi geometriájú; a 2-es és a 3-as nem.
    let oldGeometry = (G.g.townGeometry || 1) < 2;
    upgradeTown();
    applyGeometry();
    if (!G.g.treeLayout) plantTrees();
    else upgradeTrees(); // régi mentés: fajta és új fák (town.js)
    for (let [p, radius] of oldGeometry
      ? [
          [G.me, 0.41],
          [G.van, VAN.relocate],
        ]
      : []) {
      let blocked = (point) =>
        G.g.nodes.some(
          (n) =>
            "HK".includes(n.t) &&
            Math.hypot(n.x - point.x, n.y - point.y) < radius,
        );
      if (blocked(p)) {
        let original = { x: p.x, y: p.y },
          found = false;
        for (let r = 0.1; r <= 2 && !found; r += 0.1)
          for (let i = 0; i < 32; i++) {
            let candidate = {
              x: original.x + r * Math.cos((i * Math.PI) / 16),
              y: original.y + r * Math.sin((i * Math.PI) / 16),
            };
            if (
              Math.abs(candidate.x) < mapHalf &&
              Math.abs(candidate.y) < mapHalf &&
              !blocked(candidate)
            ) {
              Object.assign(p, candidate);
              found = true;
              break;
            }
          }
      }
    }
    // tárgyban (pl. játszótéri eszközben, dombban) senki nem indul
    settle();
    ensureInventory();
    for (let n of G.g.nodes || []) {
      n.links ||= [];
      n.sp ||= [];
      n.splitters ||= [];
      n.tray ||= {
        left: null,
        right: null,
        filter: "all",
        collapsed: [],
        tableFilter: false,
      };
      n.history ||= [];
    }
    trace();
    hide();
    return true;
  } catch {
    G.g = undefined;
    return false;
  }
}

// A folytatható játék összegzése, vagy null.
export function currentResume() {
  if (!G.g) return null;
  const active = G.g.nodes.filter(
    (n) => n.t == "H" && G.active?.has(n.id),
  ).length;
  return resumeInfo({ g: G.g }, active);
}

// A nehézség jele: három házikó helyéből annyi telt, ahányadik a szint.
const HOUSE = (x) =>
  `M${x + 2} 10 L${x + 10} 3 L${x + 18} 10 H${x + 16} V18 H${x + 4} V10 Z`;
function levelIcon(n) {
  let paths = "";
  for (let i = 0; i < 3; i++)
    paths += `<path class="${i < n ? "hz" : "hz0"}" d="${HOUSE(i * 20)}"/>`;
  return (
    '<svg class="level-icon" viewBox="0 0 60 20" aria-hidden="true">' +
    paths +
    "</svg>"
  );
}
// Humoros sorok: szlogen a cím alatt és egy félmondat szintenként. A játék
// adatai (név, házszám, tartalék) mellettük mindig kiírva maradnak.
const JOKES = {
  winter: {
    slogan: "Rudolf jelszintje: kiváló. Orra: piros.",
    easy: "Bemelegítés, forró teával",
    normal: "Rendes munkanap, rendes létrával",
    hard: "A főnök szerint „csak egy délután”",
  },
  summer: {
    slogan: "A hiba ismert. A határidő is.",
    easy: "Bemelegítés, hideg limonádéval",
    normal: "Rendes munkanap, rendes létrával",
    hard: "A főnök szerint „csak egy délután”",
  },
};
const jokes = (winter) => (winter ? JOKES.winter : JOKES.summer);
// A háttérkép relatív címe az évszak szerint (tools/start-image készíti).
export const startImage = (winter) =>
  (import.meta.env?.BASE_URL ?? "./") +
  "images/start-" +
  (winter ? "winter" : "summer") +
  ".webp";
const levelCard = (key, L, i, quip) =>
  '<div class="level-card">' +
  btn(
    levelIcon(i + 1) +
      "<b>" +
      L.name +
      "</b><small>" +
      L.count +
      " ház · " +
      (L.reserve
        ? "+" + Math.round(L.reserve * 100) + "% tartalék"
        : "pontos készlet") +
      " · légkábel " +
      metres(L.span) +
      " m" +
      '</small><span class="quip">' +
      quip +
      "</span>",
    "startGame",
    key,
  ) +
  "</div>";

function resultsHtml(list) {
  if (!list.length) return '<p class="none">Még nincs befejezett játék.</p>';
  const best = new Set(Object.values(bestByLevel(list)));
  return (
    "<table><tr><th>Dátum</th><th>Szint</th><th>Település</th><th>XP</th><th>Költség</th><th>Idő</th></tr>" +
    list
      .map((r, i) => {
        const d = new Date(r.date);
        return (
          "<tr" +
          (best.has(i)
            ? ' class="best" title="A szint legjobb eredménye"'
            : "") +
          "><td>" +
          (isNaN(d) ? "–" : d.toLocaleDateString("hu-HU")) +
          "</td><td>" +
          escapeHtml(LEVELS[r.level]?.name || "–") +
          "</td><td>" +
          escapeHtml(r.town) +
          "</td><td>" +
          (Number(r.xp) || 0) +
          "</td><td>" +
          (typeof r.percent == "number" ? r.percent + "%" : "–") +
          "</td><td>" +
          formatTime(r.playMs) +
          "</td></tr>"
        );
      })
      .join("") +
    "</table>"
  );
}

// A kezdőképernyő tartalma: cím, folytatás (ha van), szintek, eredmények.
export function startHtml(
  resume,
  results,
  winter = winterOn(),
  version = VERSION,
) {
  const joke = jokes(winter);
  return (
    '<div class="start-card"><div class="start-main"><h1>' +
    NAME +
    "</h1>" +
    (version
      ? '<span class="version" title="A játék verziója">v' +
        escapeHtml(version) +
        "</span>"
      : "") +
    '<p class="full">' +
    FULL_NAME +
    "</p>" +
    (winter ? '<p class="sub">' + WINTER_NAME + "</p>" : "") +
    '<p class="joke">' +
    joke.slogan +
    '</p><div class="fiber" aria-hidden="true"></div>' +
    (resume
      ? '<div class="resume">' +
        btn(
          "<b>Folytatás</b><span>" +
            escapeHtml(resume.town) +
            (LEVELS[resume.level] ? " · " + LEVELS[resume.level].name : "") +
            " · " +
            resume.active +
            " / " +
            resume.total +
            " ház · " +
            resume.xp +
            " XP" +
            (resume.ticket
              ? " · hibajegy: " + escapeHtml(resume.ticket)
              : resume.won
                ? " · kész pálya"
                : "") +
            "</span>",
          "resumeGame",
        ) +
        "</div>"
      : "") +
    '<h2>Új játék</h2><div class="levels">' +
    Object.entries(LEVELS)
      .map(([key, L], i) => levelCard(key, L, i, joke[key]))
      .join("") +
    '</div><div class="from-file">' +
    btn("Mentés betöltése fájlból…", "pickSave") +
    '</div></div><div class="start-results"><h2>Eredmények</h2><div class="results" tabindex="0" role="region" aria-label="Eredmények">' +
    resultsHtml(results) +
    "</div></div></div>"
  );
}
export function confirmHtml(level, resume) {
  return (
    '<div class="start-card confirm"><h2>Új játék indítása?</h2><p>A félbehagyott játék (' +
    escapeHtml(resume.town) +
    ") elvész, helyette új " +
    escapeHtml(LEVELS[level]?.name || "") +
    " település készül.</p>" +
    btn("Igen, új játék", "startGame", level, true) +
    btn("Mégse", "toStart") +
    "</div>"
  );
}

let root = null,
  image = null,
  panel = null;
// Az évszak képe; csak az éppen kellő tölt le. Hiba esetén rejtve marad, és
// az éjszakai égbolt a háttér.
function showImage() {
  const src = startImage(winterOn());
  if (image.getAttribute("src") != src || image.hidden) image.src = src;
}
export function showCard(html) {
  showStart(html);
}
function showStart(html) {
  G.view = "start";
  ui.hidden = true;
  G.keys = {};
  release();
  if (!root) return;
  showImage();
  panel.innerHTML = html;
  root.hidden = false;
}
export function startScreen() {
  showStart(startHtml(currentResume(), readResults()));
}
export function startGame(level, confirmed = false) {
  if (!LEVELS[level]) return;
  const resume = G.view == "start" ? currentResume() : null;
  // kész pálya csak nyitott hibajeggyel számít félbehagyottnak
  if (resume && (!resume.won || resume.ticket) && confirmed !== true)
    return showStart(confirmHtml(level, resume));
  freshLevel(level);
  G.g.playMs = 0;
  firstTutor(level);
  G.mode = 1; // FPS-indulás (V: izometrikus)
  if (root) root.hidden = true;
  hide();
  save();
  startIntro();
}
export function resumeGame() {
  if (!G.g) return startScreen();
  if (root) root.hidden = true;
  hide();
}
export const toStart = startScreen;
export function setupStart(setupActions) {
  root = document.createElement("section");
  root.id = "start";
  root.hidden = true;
  image = document.createElement("img");
  image.className = "start-image";
  image.alt = ""; // díszítés
  image.onload = () => (image.hidden = false);
  image.onerror = () => (image.hidden = true);
  panel = document.createElement("div");
  panel.className = "start-panel";
  root.append(image, panel);
  document.body.append(root);
  setupActions(root);
}
