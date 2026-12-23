// Glincs Titkos Akciója: panelek, kijelző (csillagok, észlelésjelző, radar, munkasáv),
// a térkép kék köre és a mód kiegészítő rajza a jelenetben.
import { G, c } from "./state.js";
import { btn, cos, say, sin } from "./runtime.js";
import { panel } from "./equipment.js";
import { formatTime } from "./start.js";
import { LEVELS, mapHalf, roadHalf, roads } from "./town.js";
import { groundH } from "./terrain.js";
import { modelAt } from "./scenery.js";
import { cube, near, rod, tag } from "./renderer.js";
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
} from "./glincs.js";
import { LOST_AFTER, MAX_STARS, STARS } from "./wanted.js";
import { TREE } from "./disguise.js";

export const HEIST_NAME = "Glincs Titkos Akciója";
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
    HEIST_NAME,
    "<p>Te vagy a Glincs. Szedd le az egész hálózatot, és vidd el a zöld autóddal, mielőtt a rendőrök elkapnak!</p><ul>" +
      "<li>A házaktól indulj: előbb a kábel kötéseit bontsd, aztán a kábelt vidd. A dobozok a végén jönnek.</li>" +
      `<li>A zsákba ${SACK} tárgy fér, a Glincs-autó hátuljánál ürítsd.</li>` +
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
// A glincs.js jelzései: elkapás, győzelem, vereség.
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
    kind == "won" ? "Tiszta munka, Glincs!" : "Vége az akciónak",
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
    ? '<div class="row"><span>Glincs Titkos Akciója</span>' +
      (canHeist()
        ? btn("Akció indítása", "heistOffer")
        : "<small>Akkor indítható, ha minden ház kap jelet, és nincs nyitott hibajegy.</small>") +
      "</div>"
    : "";

// ---------------------------------------------------------------- szövegek
export const heistHeader = () => {
  const h = G.heist;
  return (
    "<strong>Glincs Titkos Akciója</strong><b class=clock>" +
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
  if (!h.tree.on) out.push(["C", h.crouch ? "Felállás" : "Guggolás"]);
  out.push(["G", h.tree.on ? "Visszaváltozás" : "Karácsonyfa-alak"]);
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
// Beválik-e most a fa alak.
export const treeText = (h) =>
  !h.tree.on
    ? ""
    : h.tree.hid
      ? "Karácsonyfának néznek"
      : h.wanted.notice > 0 || (h.wanted.stars && h.wanted.lost < LOST_AFTER)
        ? "Látnak: a fa most nem segít"
        : "Állj mozdulatlanul!";
// Az erő sávja a billentyűjével (érintéssel a gomb alján van, touch.js).
function treeBar(x, y, h) {
  c.fillStyle = "#102338d9";
  c.beginPath();
  c.roundRect(x, y, 150, 30, 10);
  c.fill();
  c.strokeStyle = h.tree.on ? "#8fd14f" : "#ffffff66";
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(x + 6, y + 5, 20, 20, 5);
  c.stroke();
  c.fillStyle = "white";
  c.fillText("G", x + 16, y + 20);
  c.textAlign = "left";
  c.font = "bold 12px system-ui";
  c.fillText(h.tree.on ? "Karácsonyfa vagy" : "Karácsonyfa", x + 33, y + 13);
  c.textAlign = "center";
  c.font = "bold 14px system-ui";
  bar(
    x + 88,
    y + 18,
    110,
    7,
    h.tree.left,
    h.tree.left < TREE.min ? "#e0242f" : "#8fd14f",
  );
}
// FPS-ben a saját ágai lógnak be két oldalról.
function twigs() {
  const size = Math.min(G.W, G.H) * 0.2;
  c.lineCap = "round";
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x0 = side < 0 ? 0 : G.W,
        y0 = G.H * (0.42 + i * 0.12),
        len = size * (1 - i * 0.18),
        at = (t) => [x0 - side * len * t, y0 + len * 0.45 * t * t];
      c.strokeStyle = "#6b4a2a";
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(...at(0));
      c.lineTo(...at(0.5));
      c.lineTo(...at(1));
      c.stroke();
      c.lineWidth = 2.5;
      for (let k = 2; k < 14; k++) {
        if ((k * 7 + i) % 4 == 0) continue; // kopasz foltok
        const [x, y] = at(k / 13);
        c.strokeStyle = (k + i) % 3 ? "#7d8f3a" : "#a08a3c";
        c.beginPath();
        c.moveTo(x + side * 5, y - 15);
        c.lineTo(x, y);
        c.lineTo(x + side * 6, y + 14);
        c.stroke();
      }
    }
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
  // a Glincs-autó: piros keretes zöld négyzet, a széléhez szorítva is látszik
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
  if (h.tree.on && G.mode == 1) twigs();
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
  const texts = [wantedText(h, p), treeText(h)].filter(Boolean);
  texts.forEach((text, i) => {
    // rövid üzenet (say) alatt, hogy ne takarják egymást
    const msg = document.querySelector("#toast")?.getBoundingClientRect(),
      y = top + 48,
      first = msg?.height && msg.top < y + 8 ? msg.bottom + 20 : y;
    label(text, mid, first + i * 25);
  });
  const size = small ? 92 : 150;
  radar(head.left, head.bottom + 8, size);
  if (!G.touch && !G.ride) treeBar(head.left, head.bottom + size + 16, h);
  if (h.work) {
    const y = G.H / 2 + (small ? 8 : 60);
    label(h.work.label, mid, y);
    bar(mid, y + 14, 200, 12, h.work.t / h.work.time, "#65efc5");
  }
  drawMutter(h, small);
  c.restore();
}

// A Glincs morgolódása: izometrikusan buborék a feje (vagy a kocsija) fölött,
// FPS-ben felirat alul, a munkasáv és a gombok között.
function wrap(text, width) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const next = (lines.at(-1) + " " + word).trim();
    if (lines.at(-1) && c.measureText(next).width > width) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}
function drawMutter(h, small) {
  const m = h.mutter;
  if (!m.text) return;
  const size = small ? 16 : 20,
    row = size + 3,
    p = G.ride ? G.van : G.me;
  c.save();
  c.font = `${size}px "Patrick Hand", system-ui`;
  c.textAlign = "center";
  c.globalAlpha = Math.min(1, m.age / 0.15, m.left / 0.3);
  // két kar mellett telefonon keskenyebb hely marad
  const lines = wrap(m.text, Math.min(small ? 250 : 330, G.W - 60)),
    w = Math.max(...lines.map((l) => c.measureText(l).width)) + 26,
    tall = lines.length * row + 12;
  let x = G.W / 2,
    y = G.H - (small ? 92 : 104), // a buborék alja
    tip = null;
  if (G.mode == 2) {
    const [px, py, , pw] = G.project(
      p.x,
      p.y,
      groundH(p.x, p.y) + (G.ride ? 0.62 : h.crouch || h.work ? 0.36 : 0.5),
    );
    tip = { x: ((1 + px / pw) * G.W) / 2, y: ((1 - py / pw) * G.H) / 2 };
    x = Math.max(w / 2 + 8, Math.min(G.W - w / 2 - 8, tip.x));
    y = Math.max(tall + 8, Math.min(G.H - 20, tip.y - 12));
  }
  c.fillStyle = "#f7fbe9f2";
  c.strokeStyle = "#3f7a2a";
  c.lineWidth = 2.5;
  c.beginPath();
  c.roundRect(x - w / 2, y - tall, w, tall, 12);
  c.fill();
  c.stroke();
  if (tip) {
    // a buborék csücske; a felső éle eltakarja a keretet
    const at = Math.max(x - w / 2 + 18, Math.min(x + w / 2 - 18, tip.x));
    c.beginPath();
    c.moveTo(at - 8, y - 1.5);
    c.lineTo(at, y + 11);
    c.lineTo(at + 8, y - 1.5);
    c.fill();
    c.stroke();
  }
  c.fillStyle = "#1d3a12";
  lines.forEach((l, i) =>
    c.fillText(l, x, y - tall + 6 + row * (i + 1) - size * 0.25),
  );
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
const GLINCS = {
    legs: 0x4fa53a,
    body: 0x4fa53a,
    skin: 0x6cc24a,
    hat: 0xc4202c,
  },
  COP = { legs: 0x18233f, body: 0x24386b, skin: 0xe5ab82, hat: 0x18233f };
// A Glincs fa alakban: görbe törzs, ritka, lelógó, félig kopasz ágak, egyetlen
// árva gömb és lekonyult csúcs. Járás közben billeg.
function sadTree(p, t) {
  const moving = G.walkSpeed > 0.05,
    sway = moving ? 0.03 * sin(t * 14) : 0,
    ground = groundH(p.x, p.y) + (moving ? 0.012 * Math.abs(sin(t * 14)) : 0),
    at = (u, v, z) => ({
      x: p.x + u + sway * z * 2,
      y: p.y + v,
      h: ground + z,
    }),
    trunk = [
      at(0, 0, 0),
      at(0.012, 0.005, 0.14),
      at(-0.014, -0.006, 0.29),
      at(0.012, 0, 0.4),
      at(0.05, 0.01, 0.425), // lekonyult csúcs
    ],
    greens = [0x6f8f35, 0x5d7d33, 0x8a9140],
    dry = 0x9a7a3c;
  for (let i = 1; i < trunk.length; i++)
    rod(trunk[i - 1], trunk[i], 0x6b4a2a, 0.013 - i * 0.002);
  G.lift = ground;
  for (let i = 0; i < 15; i++) {
    const k = i / 15,
      z = 0.1 + k * 0.28,
      a = i * 2.4,
      len = 0.15 * (1 - k * 0.75) * (i % 4 == 1 ? 0.55 : 1),
      tip = z - len * 0.35,
      end = at(len * cos(a), len * sin(a), tip);
    rod(at(0, 0, z), end, 0x7a5530, 0.005);
    if (i % 5 == 3) continue; // kopasz ág
    for (const f of [0.45, 0.72, 1]) {
      const q = at(len * f * cos(a), len * f * sin(a), 0);
      cube(
        q.x,
        q.y,
        z + (tip - z) * f - 0.02,
        0.024 - f * 0.008,
        0.017,
        0.034,
        (i + f * 10) % 4 < 1 ? dry : greens[i % 3],
        a,
      );
    }
    if (i == 5) cube(end.x, end.y, tip - 0.045, 0.014, 0.014, 0.028, 0xd0202c);
  }
  // lehullott tűlevelek
  if (!moving)
    for (let i = 0; i < 9; i++)
      cube(
        p.x + 0.15 * cos(i * 1.9) * (0.5 + (i % 3) / 4),
        p.y + 0.15 * sin(i * 1.9) * (0.5 + (i % 3) / 4),
        0.001,
        0.009,
        0.003,
        0.003,
        i % 2 ? dry : greens[1],
        i,
      );
  G.lift = 0;
}
export function drawHeist(t) {
  const h = G.heist;
  if (!h) return;
  if (h.tree.on && G.mode != 1) sadTree(G.me, t);
  if (G.heistFiguresFailed) {
    if (!G.ride && G.mode != 1 && !h.tree.on)
      cubeFigure(
        { ...G.me, crouch: h.crouch },
        G.facing ?? G.angle,
        G.walkSpeed > 0.05,
        GLINCS,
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
