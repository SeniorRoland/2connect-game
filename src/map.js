import { touchWords } from "./touchmode.js";
import { G } from "./state.js";
import { c } from "./state.js";
import { lotFacing, mapHalf, roadHalf, roads, shoulderHalf } from "./town.js";
import { BUILDING_FOOTPRINT, LAYOUT } from "./layout.js";
import { isNewTown, wallSegments } from "./terrain.js";
import { cableReach, cableRun, houseLabel, node } from "./network.js";
import { draftReach } from "./draft.js";
import { cableLook, nodeLook } from "./ticket.js";
import { drawHeistMap, HEIST_COLOR, heistColor } from "./glincsui.js";
import { endCables } from "./dismantle.js";

// A térkép színei (a rajz és a jelmagyarázat közös forrása).
export const NODE = {
    live: "#04785d",
    dark: "#344960",
    bad: "#c73541",
    unknown: "#6d737a",
  },
  CABLE = {
    live: "#00a46e",
    dark: "#d69a16",
    bad: "#f12035",
    unknown: "#6d737a",
  },
  ME = "#066aff",
  VAN_LABEL = "#93552c",
  FAR_AWAY = "#8b9097",
  TARGET = "#a021b8", // az első lépések (tutor.js) célpontja
  REACH = "#e07a00";
// Húzás közben a légkábellel el nem érhető célpont szürke.
const labelColor = (n) => {
  if (!n.t) return VAN_LABEL;
  if (n.id == G.tutorAt) return TARGET;
  const reach = G.draftOn ? draftReach(n) : cableReach(n);
  return reach && !reach.ok ? FAR_AWAY : color(n);
};
// Nyitott hibajegynél a hiba helye, nehezebb szinten a jel is rejtett (ticket.js).
export const color = (n) => (G.heist ? heistColor(n) : NODE[nodeLook(n)]);
// Az alsó sáv térképnézetben: csak a használható billentyűk.
export const mapFoot = (won, planning = false, heist = false) => [
  ...(heist ? [] : [["P", planning ? "Tervezés vége" : "Tervezés"]]),
  ...(won && !planning ? [["R", "Referenciaterv"]] : []),
  ["M", "Vissza"],
];
const CABLE_NAMES = ["1×1", "1×4", "2×6", "4×6"];
// Jelmagyarázat: {swatch, color, mark?, text}; swatch: head (alcím), label
// (színes címke a jellel), line (kábel), dash (tervkábel), box, arrow.
export function mapLegend(
  won,
  limited = false,
  hidden = false,
  planned = false,
  planning = false,
) {
  const head = (text) => ({ swatch: "head", color: "", text }),
    reach = limited
      ? [
          head(planning ? "Légkábel" : "Kábelhúzás"),
          { swatch: "dash", color: REACH, text: "légkábel hatóköre" },
          { swatch: "label", color: FAR_AWAY, text: "légkábelnek messze van" },
        ]
      : [],
    own =
      planned || planning
        ? [
            head("Terved (P)"),
            {
              swatch: "dash",
              color: PLAN_COLORS[0],
              text: "tervezett kábel (szín: típus)",
            },
            { swatch: "box", color: "#1f2d3d", text: "kell ide doboz" },
          ]
        : [];
  // tervezés közben rövid lista, hogy a súgó is elférjen alatta
  if (planning) return [...own, ...reach];
  return [
    head("Pontok"),
    { swatch: "label", color: NODE.dark, mark: "KP", text: "központ" },
    { swatch: "label", color: NODE.dark, mark: "O", text: "oszlop" },
    { swatch: "label", color: NODE.dark, mark: "A", text: "akna" },
    { swatch: "label", color: NODE.dark, mark: "H", text: "ház" },
    { swatch: "label", color: NODE.live, text: "van jel (aktív)" },
    { swatch: "label", color: NODE.dark, text: "nincs jel" },
    { swatch: "label", color: NODE.bad, text: "hibás bekötés" },
    ...(hidden
      ? [
          {
            swatch: "label",
            color: NODE.unknown,
            text: "még nem vizsgáltad meg",
          },
        ]
      : []),
    head("Kábelek"),
    { swatch: "line", color: CABLE.live, text: "jelet visz" },
    { swatch: "line", color: CABLE.dark, text: "nincs rajta jel" },
    { swatch: "line", color: CABLE.bad, text: "szakadás" },
    ...(hidden
      ? [{ swatch: "line", color: CABLE.unknown, text: "a jele nem ismert" }]
      : []),
    { swatch: "arrow", color: ME, text: "a szerelő" },
    { swatch: "label", color: VAN_LABEL, text: "a szerelőautó (Autó)" },
    ...reach,
    ...own,
    ...(won
      ? [
          head("Referenciaterv (R)"),
          ...PLAN_COLORS.map((color, k) => ({
            swatch: "dash",
            color,
            text: CABLE_NAMES[k] + " kábel",
          })),
          { swatch: "box", color: "#1f2d3d", text: "doboz, osztók" },
        ]
      : []),
  ];
}
// Glincs Titkos Akciója: a bontás és a körözés jelei.
export const heistLegend = () => [
  { swatch: "label", color: HEIST_COLOR.now, text: "itt most van munka" },
  {
    swatch: "label",
    color: HEIST_COLOR.later,
    text: "még áll, később jön sorra",
  },
  {
    swatch: "label",
    color: HEIST_COLOR.done,
    text: "üres vagy már leszerelted",
  },
  { swatch: "line", color: HEIST_COLOR.now, text: "most bontható kábel" },
  { swatch: "line", color: CABLE.live, text: "később bontható kábel" },
  { swatch: "arrow", color: ME, text: "a Glincs" },
  { swatch: "label", color: VAN_LABEL, text: "a Glincs-autó (Autó)" },
  { swatch: "label", color: "#2f6dff", text: "kék kör: itt keresnek" },
  { swatch: "label", color: "#e0242f", text: "elhagyott zsákmány" },
];
let legend = null,
  legendKey = "";
export function setupLegend() {
  legend = document.createElement("div");
  legend.id = "legend";
  legend.hidden = true;
  document.body.append(legend);
}
// Képkockánként: csak térképnézetben látszik, és csak változáskor épül újra.
export function renderLegend(
  visible,
  won,
  limited = false,
  hidden = false,
  planned = false,
  planning = false,
) {
  if (!legend) return;
  legend.hidden = !visible;
  const key =
    !!G.heist + "" + visible + won + limited + hidden + planned + planning;
  if (!visible || key == legendKey) return;
  legendKey = key;
  legend.replaceChildren();
  for (const e of G.heist
    ? heistLegend()
    : mapLegend(won, limited, hidden, planned, planning)) {
    const row = document.createElement(e.swatch == "head" ? "h3" : "div");
    if (e.swatch != "head") {
      const sw = document.createElement("span");
      sw.className = "sw " + e.swatch;
      sw.style.setProperty("--c", e.color);
      if (e.mark) sw.textContent = e.mark;
      row.append(sw);
    }
    row.append(document.createTextNode(touchWords(e.text)));
    legend.append(row);
  }
}
// A térkép méretaránya: az új településen a teljes pálya (±mapHalf) belefér,
// a régi geometriánál a mai képlet marad.
// Érintéses módban nincs alsó sáv: kisebb a függőleges margó.
const mapMargin = () => (G.touch ? 84 : 160);
export const mapScale = () =>
  isNewTown()
    ? Math.min(G.W / (2 * mapHalf + 1), (G.H - mapMargin()) / (2 * mapHalf))
    : Math.min(G.W / 12, (G.H - mapMargin()) / 11);
// A pálya bal széle a képernyőn.
export const mapLeft = () => G.W / 2 - mapHalf * mapScale();
// A térképtől balra levő szabad sávba férő panel szélessége (képpont).
export const sideWidth = (max) =>
  Math.max(200, Math.min(max, Math.floor(mapLeft()) - 26));
// Az új településen rövid házfelirat: "H6" vagy "H6 · 20" (a lakásszám a házpanelen).
const shortLabel = (n) =>
  n.t == "H" && n.apartments > 1 ? n.id + " · " + n.apartments : n.id;
const OFFSETS = [
  [0, 0],
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
  [0, -2],
  [0, 2],
  [-2, 0],
  [2, 0],
];
const hit = (a, b) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// Az új térkép feliratai prioritási sorrendben (K, H, A, O, autó), mohó
// ütközéskerüléssel: több eltolást próbál; az O/A felirat kimarad, ha sehol
// sem fér el, a K és H sosem. Elemek: {n, text, x, y, w, h} (bal felső sarok).
export function mapLabels() {
  let s = mapScale(),
    X = (x) => G.W / 2 + x * s,
    Y = (y) => G.H / 2 + y * s,
    rank = { K: 0, H: 1, A: 2, O: 3 },
    items = [...G.g.nodes, { ...G.van, id: "Autó" }].sort(
      (a, b) => (rank[a.t] ?? 4) - (rank[b.t] ?? 4),
    ),
    placed = [];
  for (let n of items) {
    let text = shortLabel(n),
      w = Math.max(32, c.measureText(text).width + 10),
      h = 22,
      must = n.t == "K" || n.t == "H",
      best,
      bestScore = Infinity;
    for (let [i, j] of OFFSETS) {
      let r = {
        n,
        text,
        w,
        h,
        x: X(n.x) - w / 2 + i * (w + 3),
        y: Y(n.y) - h / 2 + j * (h + 2),
      };
      let score = placed.filter((o) => hit(o, r)).length;
      if (!score) {
        best = r;
        break;
      }
      if (must && score < bestScore) [best, bestScore] = [r, score];
    }
    if (best) placed.push(best);
  }
  return placed;
}
// Rámpa nyila: egységvektor a lejtő irányában. A `from` szint mindig a
// téglalap kisebb koordinátájú végén van, a lejtő az alacsonyabb szint felé.
export function rampArrow(r) {
  let d = r.to < r.from ? 1 : -1;
  return r.axis == "x" ? { ux: d, uy: 0 } : { ux: 0, uy: d };
}
const TERRACE_FILL = ["#cee2c8", "#bcd6b3", "#a9c99e"];
// A szintek, a támfalak, a rámpák és a díszletházak (az út alatt, ill. fölött).
function terrain(X, Y, s, over) {
  if (!over) {
    for (let t of LAYOUT.terraces) {
      let [x0, y0, x1, y1] = t.rect;
      c.fillStyle = TERRACE_FILL[t.level];
      c.fillRect(X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s);
    }
    // Vékony, sötétebb körvonal a magasabb teraszok körül.
    c.save();
    c.strokeStyle = "#7f9e76";
    c.lineWidth = 1;
    for (let t of LAYOUT.terraces)
      if (t.level) {
        let [x0, y0, x1, y1] = t.rect;
        c.strokeRect(X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s);
      }
    c.restore();
    return;
  }
  c.save();
  c.strokeStyle = "#6f6a62";
  c.lineWidth = 3;
  c.lineCap = "butt";
  for (let [x0, y0, x1, y1] of wallSegments()) {
    c.beginPath();
    c.moveTo(X(x0), Y(y0));
    c.lineTo(X(x1), Y(y1));
    c.stroke();
  }
  c.lineWidth = 2;
  c.strokeStyle = "#5a554e";
  for (let r of LAYOUT.ramps) {
    let [x0, y0, x1, y1] = r.rect;
    if (r.stairs) {
      let alongX = r.axis == "x",
        n = Math.max(2, Math.round(((alongX ? x1 - x0 : y1 - y0) * s) / 6));
      for (let i = 1; i < n; i++) {
        c.beginPath();
        if (alongX) {
          let x = X(x0 + ((x1 - x0) * i) / n);
          c.moveTo(x, Y(y0));
          c.lineTo(x, Y(y1));
        } else {
          let y = Y(y0 + ((y1 - y0) * i) / n);
          c.moveTo(X(x0), y);
          c.lineTo(X(x1), y);
        }
        c.stroke();
      }
    } else {
      // Nyíl a lejtő irányában (a magasabb szinttől az alacsonyabb felé).
      let { ux, uy } = rampArrow(r),
        cx = X((x0 + x1) / 2),
        cy = Y((y0 + y1) / 2),
        len = ((r.axis == "x" ? x1 - x0 : y1 - y0) * s) / 2 - 3,
        tx = cx + ux * len,
        ty = cy + uy * len,
        w = 5;
      c.beginPath();
      c.moveTo(cx - ux * len, cy - uy * len);
      c.lineTo(tx, ty);
      c.moveTo(tx - ux * w - uy * w, ty - uy * w + ux * w);
      c.lineTo(tx, ty);
      c.lineTo(tx - ux * w + uy * w, ty - uy * w - ux * w);
      c.stroke();
    }
  }
  c.restore();
  // Díszletházak: halvány szürke téglalap felirat nélkül (az előfizetői
  // házat a csomópontok rajza adja).
  let taken = new Set(G.g.nodes.filter((n) => n.t == "H").map((n) => n.lot));
  c.fillStyle = "rgba(120,120,120,0.35)";
  LAYOUT.lots.forEach((lot, i) => {
    if (taken.has(i)) return;
    let [hu, hv] = BUILDING_FOOTPRINT[lot.kind];
    c.save();
    c.translate(X(lot.x), Y(lot.y));
    c.rotate(lotFacing(i));
    c.fillRect(-hu * s, -hv * s, 2 * hu * s, 2 * hv * s);
    c.restore();
  });
}
// A saját terv rajza (draftui.js): a vonalak a feliratok alatt, a jelek fölöttük.
let lines = null,
  marks = null,
  hits = []; // az utoljára rajzolt feliratok
export function setDraftLayer(under, over) {
  lines = under;
  marks = over;
}
export const mapPoint = (n) => ({
  x: G.W / 2 + n.x * mapScale(),
  y: G.H / 2 + n.y * mapScale(),
});
// A képernyőponton levő hálózati pont: a felirata, vagy 12 képponton belül a
// helye (a zsúfolt részen a felirat kimaradhat).
export function mapHit(x, y) {
  const label = hits.find(
    (r) => r.n.t && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h,
  );
  if (label) return node(label.n.id);
  let best = null,
    near = 12;
  for (const n of G.g.nodes) {
    const p = mapPoint(n),
      d = Math.hypot(p.x - x, p.y - y);
    if (d < near) [best, near] = [n, d];
  }
  return best;
}
export function map() {
  c.fillStyle = "#cee2c8";
  c.fillRect(0, 0, G.W, G.H);
  let s = mapScale(),
    X = (x) => G.W / 2 + x * s,
    Y = (y) => G.H / 2 + y * s,
    fresh = isNewTown();
  if (fresh) terrain(X, Y, s, false);
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  for (let [width, color] of [
    [shoulderHalf, "#ded6bf"],
    [roadHalf, "#96a7ad"],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = s * width * 2;
    for (let road of roads()) {
      c.beginPath();
      road.forEach(([x, y], i) =>
        i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)),
      );
      c.stroke();
    }
  }
  c.restore();
  if (fresh) terrain(X, Y, s, true);
  const ends = G.heist && new Set(endCables(G.g));
  for (let e of G.g.edges) {
    let a = node(e.a),
      b = node(e.b);
    c.beginPath();
    c.moveTo(X(a.x), Y(a.y));
    c.lineTo(X(b.x), Y(b.y));
    c.strokeStyle = ends?.has(e)
      ? HEIST_COLOR.now
      : CABLE[ends ? "live" : cableLook(e)];
    c.lineWidth = 5;
    c.stroke();
  }
  const reference = ((G.planLayer && G.g.won) || G.dezso) && G.g.plan;
  if (reference) drawPlan(X, Y);
  else lines?.();
  // húzás közben a légkábel hatóköre a kezdőpont körül
  // (tervezéskor a kijelölt ponté)
  const from = G.draftOn && G.draftFrom && node(G.draftFrom),
    run = G.draftOn
      ? from && { from, limit: from.t == "A" ? null : G.g.span }
      : cableRun();
  if (run?.limit) {
    c.save();
    c.setLineDash([8, 6]);
    c.lineWidth = 3;
    c.strokeStyle = REACH;
    c.beginPath();
    c.arc(X(run.from.x), Y(run.from.y), run.limit * s, 0, 2 * Math.PI);
    c.stroke();
    c.restore();
  }
  hits = [];
  if (fresh)
    for (let { n, text, x, y, w, h } of mapLabels()) {
      hits.push({ n, x, y, w, h });
      c.fillStyle = labelColor(n);
      c.fillRect(x, y, w, h);
      c.fillStyle = "white";
      c.fillText(text, x + w / 2, y + 16);
    }
  else
    for (let n of [...G.g.nodes, { ...G.van, id: "Autó" }]) {
      let label = n.t == "H" ? houseLabel(n) : n.id,
        width = Math.max(32, c.measureText(label).width + 10);
      const x = X(n.x) - width / 2,
        y = Y(n.y) - 11;
      hits.push({ n, x, y, w: width, h: 22 });
      c.fillStyle = labelColor(n);
      c.fillRect(x, y, width, 22);
      c.fillStyle = "white";
      c.fillText(label, X(n.x), Y(n.y) + 5);
    }
  if (!reference) marks?.();
  if (G.heist) drawHeistMap(X, Y, s);
  c.translate(X(G.me.x), Y(G.me.y));
  c.rotate(G.angle);
  c.fillStyle = ME;
  c.beginPath();
  c.moveTo(15, 0);
  c.lineTo(-8, -9);
  c.lineTo(-8, 9);
  c.fill();
  c.resetTransform();
}

// A referenciaterv rétege (győzelem után, R): a terv kábelei szaggatott,
// típusszínű vonallal, a dobozos pontokon négyzet, az osztós pontokon az
// osztók mérete.
export const PLAN_COLORS = ["#5b8def", "#9b59b6", "#e67e22", "#c0392b"];
export function drawPlan(X, Y) {
  const plan = G.g.plan;
  c.save();
  c.setLineDash([8, 6]);
  c.lineWidth = 3;
  for (const e of plan.edges) {
    const a = node(e.a),
      b = node(e.b);
    if (!a || !b) continue;
    c.strokeStyle = PLAN_COLORS[e.k];
    c.beginPath();
    c.moveTo(X(a.x), Y(a.y));
    c.lineTo(X(b.x), Y(b.y));
    c.stroke();
  }
  c.setLineDash([]);
  c.fillStyle = "#1f2d3d";
  c.textAlign = "center";
  for (const id of plan.boxes) {
    const n = node(id);
    if (!n) continue;
    c.fillRect(X(n.x) - 4, Y(n.y) - 4, 8, 8);
    const list = plan.splitters[id] || [],
      count = {};
    for (const s of list) count[s.size] = (count[s.size] || 0) + 1;
    const label = Object.entries(count)
      .map(([size, k]) => "1:" + size + " ×" + k)
      .join(" ");
    if (label) c.fillText(label, X(n.x), Y(n.y) - 8);
  }
  c.restore();
}
