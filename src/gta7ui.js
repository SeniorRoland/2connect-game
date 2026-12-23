// GTA 7: panelek, kijelző (csillagok, észlelésjelző, radar, munkasáv),
// a térkép kék köre és a mód kiegészítő rajza a jelenetben.
import { G, c } from "./state.js";
import { btn, cos, say, sin } from "./runtime.js";
import { panel } from "./equipment.js";
import { formatTime } from "./start.js";
import { LEVELS, mapHalf, roadHalf, roads } from "./town.js";
import { groundH } from "./terrain.js";
import { modelAt } from "./scenery.js";
import { cube, near, tag } from "./renderer.js";
import { itemsLeft, nodeTask } from "./dismantle.js";
import {
  canHeist,
  heistTask,
  heistTime,
  LIVES,
  PENALTY,
  readHeists,
  SACK,
  startHeist,
  stopHeist,
  zoneEdge,
} from "./gta7.js";
import { MAX_STARS, STARS } from "./wanted.js";

export const HEIST_NAME = "GTMR – GTA 7",
  HEIST_FULL = "Grincs Titkos Akciója";
const escapeHtml = (t) =>
  String(t ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const times = (n) => (n ? n + "×" : "egyszer sem");

// ---------------------------------------------------------------- panelek
function resultsTable(level) {
  const list = readHeists().filter((r) => (r.level || null) == (level || null));
  if (!list.length) return "";
  return (
    `<h3>Legjobbak · ${LEVELS[level]?.name || "Szabad játék"}</h3>` +
    "<table><tr><th>Idő</th><th>Észlelés</th><th>Elkapás</th><th>Település</th></tr>" +
    list
      .map(
        (r) =>
          `<tr><td>${formatTime(r.ms)}</td><td>${+r.spotted || 0}</td><td>${+r.caught || 0}</td><td>${escapeHtml(r.town)}</td></tr>`,
      )
      .join("") +
    "</table>"
  );
}
export function heistOffer() {
  if (!canHeist()) return say("Csak kész, hibátlan pályán indítható.");
  G.view = "menu";
  panel(
    HEIST_NAME + ": " + HEIST_FULL,
    "<p>Te vagy a Grincs. Szedd le az egész hálózatot, és vidd el a zöld autóddal, mielőtt a rendőrök elkapnak!</p><ul>" +
      "<li>A házaktól indulj: előbb a kábel kötéseit bontsd, aztán a kábelt vidd. A dobozok a végén jönnek.</li>" +
      `<li>A zsákba ${SACK} tárgy fér, a Grincs-autó hátuljánál ürítsd.</li>` +
      "<li>Ha észrevesznek, menekülj ki a térkép kék köréből, és várj, amíg lecseng a körözés.</li>" +
      `<li>Elkapásonként ${PENALTY / 60000} perc büntetés jár, a ${LIVES}. elkapás a vége.</li></ul>` +
      '<p class="note">A megépített pályád és a mentésed nem változik. A félbehagyott akció nem folytatható.</p>' +
      btn("Indulhat az akció", "startHeist") +
      btn("Mégse", "hide") +
      resultsTable(G.g.difficulty),
  );
}
export function beginHeist() {
  if (startHeist())
    say("Indulj a lila feliratú pontokhoz: ott van most munka.");
}
export function heistMenu() {
  const h = G.heist;
  G.view = "menu";
  panel(
    HEIST_NAME + " · szünet",
    `<p>${escapeHtml(G.g.town)} · idő: ${formatTime(heistTime(h))} · hátra: ${itemsLeft(G.g)} tárgy</p>` +
      `<p>Észlelés: ${times(h.wanted.spotted)} · elkapás: ${h.caught} / ${LIVES}</p>` +
      `<label class="row"><span>Hangerő</span><input type=range min=0 max=100 step=5 value=${Math.round(G.sound.vol * 100)} data-change=setVolume aria-label="Hangerő"></label>` +
      btn("Folytatom", "hide") +
      btn("Akció feladása", "quitHeist"),
  );
}
export function quitHeist() {
  stopHeist();
  G.view = "menu";
  panel(
    "Akció feladva",
    "<p>A megépített hálózatod sértetlenül visszakerült.</p>" +
      btn("Újra", "heistOffer") +
      btn("Bezárás", "hide"),
  );
}
// A gta7.js jelzései: elkapás, győzelem, vereség.
export function heistEvent(kind, r) {
  G.view = "menu";
  if (kind == "caught")
    return panel(
      "Elkaptak!",
      `<p>+${PENALTY / 60000} perc büntetés. Még ${r.left} elkapás, és vége az akciónak.</p>` +
        (r.pile
          ? "<p>A zsák tartalma ott maradt, ahol elkaptak: a radaron és a térképen piros pont jelzi, szedd fel.</p>"
          : "") +
        btn("Tovább", "hide"),
    );
  const stats = `<p>${escapeHtml(r.town)} · idő: <b>${formatTime(r.ms)}</b> (büntetéssel) · észlelés: ${times(r.spotted)} · elkapás: ${times(r.caught)}</p>`;
  panel(
    kind == "won" ? "Tiszta munka, Grincs!" : "Vége az akciónak",
    (kind == "won"
      ? "<p>Egyetlen kábel sem maradt a településen.</p>"
      : `<p>Harmadszor is elkaptak. ${r.left} tárgy maradt a helyén vagy a zsákban.</p>`) +
      stats +
      '<p class="note">A megépített hálózatod sértetlenül visszakerült.</p>' +
      btn("Még egyszer", "heistOffer") +
      btn("Bezárás", "hide") +
      resultsTable(r.level),
  );
}
// Az O menü és a győzelmi panel sora.
export const heistRow = () =>
  G.g?.won
    ? '<div class="row"><span>GTA 7</span>' +
      (canHeist()
        ? btn(HEIST_FULL, "heistOffer")
        : "<small>Akkor indítható, ha minden ház kap jelet, és nincs nyitott hibajegy.</small>") +
      "</div>"
    : "";

// ---------------------------------------------------------------- szövegek
export const heistHeader = () => {
  const h = G.heist;
  return (
    "<strong>GTA 7</strong><b class=clock>" +
    formatTime(heistTime(h)) +
    "</b>" +
    escapeHtml(G.g.town) +
    '<small class="hand">Zsák: ' +
    h.sack.length +
    " / " +
    SACK +
    " · Autóban: " +
    h.loot.length +
    " / " +
    h.total +
    (h.caught ? ` · Elkapás: ${h.caught} / ${LIVES}` : "") +
    "</small>"
  );
};
// Az alsó sáv: csak a végrehajtható műveletek.
export function heistFoot({ nearVan, locked }) {
  const h = G.heist,
    out = [];
  if (G.ride) return [["F", "Kiszállás"]];
  const task = heistTask();
  if (G.mode == 1 && !locked) out.push(["Kattintás", "Egér rögzítése"]);
  if (task?.time) out.push(["E nyomva", task.label]);
  out.push(["C", h.crouch ? "Felállás" : "Guggolás"]);
  if (nearVan) out.push(["F", "Beszállás"]);
  return out;
}
// A pont színe a feliraton és a térképen: ami még áll, zöld (mint a kész
// pályán), ahol most van munka, lila (mint az első lépések célpontja).
export const HEIST_COLOR = {
  now: "#a021b8",
  later: "#04785d",
  done: "#8b9097",
};
export function heistColor(n) {
  if (nodeTask(G.g, n).kind) return HEIST_COLOR.now;
  return n.box || G.g.edges.some((e) => e.a == n.id || e.b == n.id)
    ? HEIST_COLOR.later
    : HEIST_COLOR.done;
}

// ---------------------------------------------------------------- kijelző
const POLICE = "#2f6dff",
  DROP = "#e0242f";
function star(x, y, r, on) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5,
      q = i % 2 ? r * 0.45 : r;
    c.lineTo(x + q * cos(a), y + q * sin(a));
  }
  c.closePath();
  c.fillStyle = on ? "#ffd23a" : "#10233899";
  c.fill();
  c.strokeStyle = on ? "#7a5200" : "#ffffff88";
  c.lineWidth = 1.5;
  c.stroke();
}
function bar(x, y, w, h, value, color) {
  c.fillStyle = "#102338cc";
  c.beginPath();
  c.roundRect(x - w / 2, y, w, h, h / 2);
  c.fill();
  if (value <= 0) return;
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x - w / 2, y, Math.max(h, w * value), h, h / 2);
  c.fill();
}
function label(text, x, y, color = "white", back = "#102338d9") {
  const w = c.measureText(text).width + 18;
  c.fillStyle = back;
  c.beginPath();
  c.roundRect(x - w / 2, y - 14, w, 21, 8);
  c.fill();
  c.fillStyle = color;
  c.fillText(text, x, y + 1);
}
// A körözés állapota szövegben.
export function wantedText(h, p) {
  const w = h.wanted;
  if (!w.stars) return w.notice > 0.05 ? "Figyelnek…" : "";
  if (w.lost < 1) return "Üldöznek!";
  const m = zoneEdge(h, p);
  return m > 0
    ? `Még ${Math.ceil(m)} m a kék kör széléig`
    : `Biztonságban · lecseng: ${Math.ceil(w.cool)} s`;
}
// A zóna, a rendőrök és a zsákmány rajza; a térkép és a radar közös része.
function marks(X, Y, s, dot) {
  const h = G.heist,
    z = h.wanted.zone;
  if (z) {
    c.save();
    c.beginPath();
    c.arc(X(z.x), Y(z.y), z.r * s, 0, 2 * Math.PI);
    c.fillStyle = "#2f6dff33";
    c.fill();
    c.strokeStyle = POLICE;
    c.lineWidth = 3;
    c.stroke();
    c.restore();
  }
  const point = (p, color, r = dot) => {
    c.beginPath();
    c.arc(X(p.x), Y(p.y), r, 0, 7);
    c.fillStyle = color;
    c.fill();
    c.strokeStyle = "white";
    c.lineWidth = 1.5;
    c.stroke();
  };
  // a rendőrök helye csak körözéskor ismert (a rádiójukat hallgatod)
  if (h.wanted.stars) for (const p of [...h.cops, ...h.cars]) point(p, POLICE);
  for (const p of h.piles) point(p, DROP);
}
export const drawHeistMap = (X, Y, s) => marks(X, Y, s, 6);
function radar(x, y, size) {
  const p = G.ride ? G.van : G.me,
    // a kör széle is férjen bele: körözéskor kisebb nagyítás
    reach = Math.min(mapHalf, G.heist.wanted.stars ? 13 : 7),
    s = size / 2 / reach,
    X = (v) => x + size / 2 + (v - p.x) * s,
    Y = (v) => y + size / 2 + (v - p.y) * s;
  c.save();
  c.beginPath();
  c.roundRect(x, y, size, size, 14);
  c.fillStyle = "#cee2c8ee";
  c.fill();
  c.clip();
  c.lineJoin = c.lineCap = "round";
  c.strokeStyle = "#96a7ad";
  c.lineWidth = Math.max(3, roadHalf * 2 * s);
  for (const road of roads()) {
    c.beginPath();
    road.forEach(([a, b], i) =>
      i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)),
    );
    c.stroke();
  }
  c.strokeStyle = "#2b3a45";
  c.lineWidth = 1.5;
  for (const e of G.g.edges) {
    const a = G.g.nodes.find((n) => n.id == e.a),
      b = G.g.nodes.find((n) => n.id == e.b);
    c.beginPath();
    c.moveTo(X(a.x), Y(a.y));
    c.lineTo(X(b.x), Y(b.y));
    c.stroke();
  }
  for (const n of G.g.nodes)
    if (nodeTask(G.g, n).kind) {
      c.fillStyle = HEIST_COLOR.now;
      c.fillRect(X(n.x) - 4, Y(n.y) - 4, 8, 8);
    }
  marks(X, Y, s, 4);
  // a Grincs-autó: piros keretes zöld négyzet, a széléhez szorítva is látszik
  const vx = Math.max(x + 8, Math.min(x + size - 8, X(G.van.x))),
    vy = Math.max(y + 8, Math.min(y + size - 8, Y(G.van.y)));
  c.fillStyle = "#4fb23a";
  c.strokeStyle = "#b3202c";
  c.lineWidth = 2.5;
  c.beginPath();
  c.rect(vx - 5, vy - 5, 10, 10);
  c.fill();
  c.stroke();
  c.translate(X(p.x), Y(p.y));
  c.rotate(G.angle);
  c.fillStyle = "#066aff";
  c.beginPath();
  c.moveTo(9, 0);
  c.lineTo(-6, -6);
  c.lineTo(-6, 6);
  c.fill();
  c.restore();
}
export function drawHeistHud(time) {
  const h = G.heist;
  if (!h || G.view != "play") return;
  const w = h.wanted,
    small = G.H < 480,
    mid = G.W / 2,
    p = G.ride ? G.van : G.me,
    head = document.querySelector("header").getBoundingClientRect(),
    tools = document.querySelector("#tools")?.getBoundingClientRect(),
    // keskeny képernyőn a fejléc és az ikonsor alá kerül
    wide = head.right < mid - 90 && (!tools || tools.left > mid + 90),
    top = wide ? 20 : Math.max(head.bottom, tools?.bottom || 0) + 12;
  c.save();
  c.font = "bold 14px system-ui";
  c.textAlign = "center";
  // üldözéskor villogó kék szegély
  if (w.stars && w.lost < 2) {
    c.strokeStyle = Math.floor(time / 260) % 2 ? "#2f6dffaa" : "#e0242faa";
    c.lineWidth = 8;
    c.strokeRect(4, 4, G.W - 8, G.H - 8);
  }
  for (let i = 0; i < MAX_STARS; i++)
    star(mid + (i - 2) * 27, top + 10, 11, i < w.stars);
  if (w.notice > 0.02 && !w.stars)
    bar(
      mid,
      top + 25,
      130,
      8,
      w.notice,
      w.notice > 0.6 ? "#ff7a2f" : "#ffd23a",
    );
  else if (w.stars && w.lost >= 1)
    bar(mid, top + 25, 130, 8, w.cool / STARS[w.stars].cool, POLICE);
  const text = wantedText(h, p);
  if (text) {
    // rövid üzenet (say) alatt, hogy ne takarják egymást
    const msg = document.querySelector("#toast")?.getBoundingClientRect(),
      y = top + 48;
    label(text, mid, msg?.height && msg.top < y + 8 ? msg.bottom + 20 : y);
  }
  const size = small ? 92 : 150;
  radar(head.left, head.bottom + 8, size);
  if (h.work) {
    const y = G.H / 2 + (small ? 34 : 60);
    label(h.work.label, mid, y);
    bar(mid, y + 14, 200, 12, h.work.t / h.work.time, "#65efc5");
  }
  c.restore();
}

// ---------------------------------------------------------------- jelenet
// Kockás tartalék figura, ha a modellek nem töltődtek be (characters.js).
function cubeFigure(p, a, moving, look, t) {
  G.lift = groundH(p.x, p.y);
  const m = modelAt(p.x, p.y, a),
    step = moving ? 0.03 * sin(t * 9) : 0,
    k = p.crouch ? 0.6 : 1;
  for (const s of [-1, 1]) {
    m(step * s, 0.031 * s, 0, 0.026, 0.024, 0.13 * k, look.legs);
    m(-step * s, 0.075 * s, 0.13 * k, 0.022, 0.02, 0.115, look.body);
  }
  m(0, 0, 0.12 * k, 0.046, 0.06, 0.13, look.body);
  m(0, 0, 0.25 * k, 0.041, 0.045, 0.07, look.skin);
  m(0, 0, 0.32 * k, 0.05, 0.052, 0.035, look.hat);
  G.lift = 0;
}
const GRINCH = {
    legs: 0x4fa53a,
    body: 0x4fa53a,
    skin: 0x6cc24a,
    hat: 0xc4202c,
  },
  COP = { legs: 0x18233f, body: 0x24386b, skin: 0xe5ab82, hat: 0x18233f };
export function drawHeist(t) {
  const h = G.heist;
  if (!h) return;
  if (G.heistFiguresFailed) {
    if (!G.ride && G.mode != 1)
      cubeFigure(
        { ...G.me, crouch: h.crouch },
        G.facing ?? G.angle,
        G.walkSpeed > 0.05,
        GRINCH,
        t,
      );
    for (const o of h.cops)
      if (near(o.x, o.y, 1, 20)) cubeFigure(o, o.a, o.v, COP, t);
  }
  for (const p of h.piles) {
    G.lift = groundH(p.x, p.y);
    cube(p.x, p.y, 0, 0.09, 0.08, 0.12, 0xb3202c);
    cube(p.x, p.y, 0.12, 0.04, 0.04, 0.04, 0xf4f1e6);
    G.lift = 0;
    tag(p, groundH(p.x, p.y) + 0.3, "Zsákmány", DROP, true);
  }
  for (const o of [...h.cops, ...h.cars]) {
    if (!near(o.x, o.y, 1, 14)) continue;
    const mark = o.sight != null ? "!" : o.call ? "?" : null;
    if (mark)
      tag(
        o,
        groundH(o.x, o.y) + 0.45,
        mark,
        mark == "!" ? DROP : "#c77d00",
        true,
      );
  }
  if (h.bark)
    tag(
      h.bark,
      groundH(h.bark.x, h.bark.y) + 0.25,
      "Vau! Vau!",
      "#7a4a12",
      true,
    );
}
