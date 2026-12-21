// Radiális, helyzetérzékeny gyorsmenü (E nyomva tartva). A cikklista, a
// szögből cikk, a WASD-léptetés és az E-időzítés tiszta függvények; a
// rajzolás és az eseménykezelés a setupRadial-ban (main.js hívja).
import { G, types, ui } from "./state.js";
import { say } from "./runtime.js";
import { itemIcon } from "./slots.js";
import { actions } from "./actions.js";

export const HOLD_MS = 300, // ennél rövidebb E: a szokásos E művelet
  DEAD_ZONE = 30, // px: az egérvektor holt zónája (nincs kijelölés)
  RING_MAX = 120; // px: az FPS-ben összegzett egérvektor legnagyobb hossza

// A cikkek a helyzetből. st: { ride, start, hand, carried: { cables, boxes },
// near: { id, t, box, cables } | null }. Sorrend: kézbe vehető elemek, a kéz
// ürítése, majd a ponthoz tartozó funkciók.
export function radialItems(st) {
  if (st.ride) return [];
  if (st.start)
    return [
      {
        id: "cancel",
        label: "Kábel megszakítása",
        icon: "cancel",
        action: "cancelCable",
        args: [],
      },
    ];
  const out = [];
  (st.carried?.cables || []).forEach((count, i) => {
    if (count > 0 && types[i])
      out.push({
        id: "cable" + i,
        label: "Kábel " + types[i].join("×"),
        sub: count + " db",
        icon: { kind: "cable", i, tech: 0 },
        action: "equip",
        args: ["cable", i],
      });
  });
  if (st.carried?.boxes?.[0] > 0)
    out.push({
      id: "box",
      label: "Kötődoboz",
      sub: st.carried.boxes[0] + " db",
      icon: { kind: "box", i: 0, tech: 0 },
      action: "equip",
      args: ["box", 0],
    });
  if (st.hand)
    out.push({
      id: "empty",
      label: "Kéz üres",
      icon: "empty",
      action: "equip",
      args: ["none", 0],
    });
  const n = st.near;
  if (n) {
    out.push({
      id: "inspect",
      label: n.id + " kezelése",
      icon: "inspect",
      action: "inspectNear",
      args: [],
    });
    if (n.box && n.t != "H")
      out.push({
        id: "tray",
        label: "Kötéstálca",
        icon: "tray",
        action: "openTray",
        args: [],
      });
    if (n.cables > 0)
      out.push({
        id: "cut",
        label: "Kábel törlése…",
        icon: "cut",
        action: "inspectNear",
        args: [],
      });
    if (n.box && n.t != "H")
      out.push({
        id: "unbox",
        label: "Doboz leszerelése…",
        icon: "unbox",
        action: "askUnboxNear",
        args: [],
      });
  }
  return out;
}

// A (dx, dy) képernyőirányba eső cikk: a 0. felül, óramutató szerint; a holt
// zónán belül (vagy cikk nélkül) -1.
export function sectorAt(dx, dy, n) {
  if (!n || Math.hypot(dx, dy) < DEAD_ZONE) return -1;
  let a = Math.atan2(dx, -dy);
  if (a < 0) a += 2 * Math.PI;
  return Math.round(a / ((2 * Math.PI) / n)) % n;
}

// WASD: W/A az előző, S/D a következő cikk (körbe). Kijelölés nélkül az első
// gomb az irányába (W fel, D jobbra, S le, A balra) eső cikket jelöli ki.
const DIRS = { w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0] };
export function stepSel(sel, key, n) {
  if (!n || !DIRS[key]) return sel;
  if (sel < 0) return sectorAt(DIRS[key][0] * 100, DIRS[key][1] * 100, n);
  return (sel + (key == "w" || key == "a" ? n - 1 : 1)) % n;
}

// E-időzítés: lenyomáskor indul; a felengedés HOLD_MS előtt „short”, utána
// (vagy ha a gyűrű már megnyílt, vagy megszakadt) „none”. holdDue egyszer
// jelez, amikor a nyomás eléri a küszöböt.
const hold = { at: null, opened: false };
export function pressE(now) {
  hold.at = now;
  hold.opened = false;
}
export function holdDue(now) {
  if (hold.at == null || hold.opened || now - hold.at < HOLD_MS) return false;
  hold.opened = true;
  return true;
}
export function releaseE(now) {
  const was = hold.at;
  hold.at = null;
  if (was == null || hold.opened) return "none";
  return now - was < HOLD_MS ? "short" : "none";
}
export function cancelE() {
  hold.at = null;
  hold.opened = false;
}
export const eHeld = () => hold.at != null;

// ---------------------------------------------------------------- a gyűrű
const SVG = "http://www.w3.org/2000/svg",
  OUTER = 150,
  INNER = 58;
const GLYPH = {
  empty: "✋",
  inspect: "ⓘ",
  tray: "⧉",
  cut: "✂",
  unbox: "⏏",
  cancel: "✕",
};
let layer = null, // HTML-tároló (#radial), benne az SVG-gyűrű
  ring = null,
  swallowUntil = 0;

// A cikkek forrása a játékállapotból (G).
export function radialState() {
  const n = G.near;
  return {
    ride: !!G.ride,
    start: G.start,
    hand: G.hand,
    carried: G.g?.carried,
    near: n
      ? {
          id: n.id,
          t: n.t,
          box: !!n.box,
          cables: G.g.edges.filter((e) => e.a == n.id || e.b == n.id).length,
        }
      : null,
  };
}
export function openRadial() {
  if (!G.g || G.view != "play" || !ui.hidden || G.ride) return;
  const items = radialItems(radialState());
  if (!items.length) return say("Nincs választható elem.");
  G.keys = {}; // a nyomva tartott mozgásgomb ne vigye tovább a szerelőt
  G.radial = { items, sel: -1, vx: 0, vy: 0 };
  drawRadial();
}
export function closeRadial() {
  if (!G.radial) return;
  G.radial = null;
  swallowUntil = performance.now() + 250;
  if (layer) layer.hidden = true;
}
export function chooseRadial() {
  const item = G.radial?.items[G.radial.sel];
  closeRadial();
  if (item) actions[item.action]?.(...item.args);
}
function select(sel) {
  if (!G.radial || sel == G.radial.sel) return;
  G.radial.sel = sel;
  drawRadial();
}
// FPS: a (rögzített) egér elmozdulása összegződik, a vektor iránya választ.
export function radialMove(dx, dy) {
  const r = G.radial;
  if (!r) return;
  r.vx += dx;
  r.vy += dy;
  const len = Math.hypot(r.vx, r.vy);
  if (len > RING_MAX) {
    r.vx *= RING_MAX / len;
    r.vy *= RING_MAX / len;
  }
  const s = sectorAt(r.vx, r.vy, r.items.length);
  if (s >= 0) select(s);
}
// Izometrikus nézet: a kurzor iránya a képernyő közepéhez (a gyűrűhöz) képest.
export function radialPoint(x, y) {
  if (!G.radial) return;
  const s = sectorAt(
    x - innerWidth / 2,
    y - innerHeight / 2,
    G.radial.items.length,
  );
  if (s >= 0) select(s);
}
// Billentyű a nyitott gyűrűnél: WASD léptet, E választ, Esc bezár.
export function radialKey(k) {
  if (!G.radial) return;
  if (k == "e") return chooseRadial();
  if (k == "escape") return closeRadial();
  if (DIRS[k]) select(stepSel(G.radial.sel, k, G.radial.items.length));
}

const el = (name, attrs = {}) => {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const polar = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
function sectorPath(i, n) {
  const half = Math.PI / n,
    a0 = (2 * Math.PI * i) / n - half,
    a1 = a0 + 2 * half,
    big = 2 * half > Math.PI ? 1 : 0,
    [x0, y0] = polar(a0, OUTER),
    [x1, y1] = polar(a1, OUTER),
    [x2, y2] = polar(a1, INNER),
    [x3, y3] = polar(a0, INNER);
  if (n == 1)
    return `M0 ${-OUTER}A${OUTER} ${OUTER} 0 1 1 0 ${OUTER}A${OUTER} ${OUTER} 0 1 1 0 ${-OUTER}M0 ${-INNER}A${INNER} ${INNER} 0 1 0 0 ${INNER}A${INNER} ${INNER} 0 1 0 0 ${-INNER}Z`;
  return `M${x0} ${y0}A${OUTER} ${OUTER} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${INNER} ${INNER} 0 ${big} 0 ${x3} ${y3}Z`;
}
// A gyűrű (újra)rajzolása DOM API-val; a feliratok textContenttel kerülnek be.
export function drawRadial() {
  if (!layer) return;
  const r = G.radial;
  ring.replaceChildren();
  layer.hidden = !r;
  if (!r) return;
  const n = r.items.length,
    root = el("g", {
      transform: `translate(${innerWidth / 2} ${innerHeight / 2})`,
    });
  r.items.forEach((item, i) => {
    const g = el("g", {
      class: "sector" + (i == r.sel ? " selected" : ""),
      "data-id": item.id,
    });
    g.append(el("path", { d: sectorPath(i, n) }));
    const [cx, cy] = polar((2 * Math.PI * i) / n, (OUTER + INNER) / 2);
    if (typeof item.icon == "object") {
      const icon = el("g", {
        transform: `translate(${cx - 16} ${cy - 24}) scale(0.667)`,
      });
      icon.innerHTML = itemIcon(item.icon); // állandó rajz, felhasználói adat nincs
      g.append(icon);
    } else {
      const glyph = el("text", { x: cx, y: cy + 2, class: "glyph" });
      glyph.textContent = GLYPH[item.icon] || "•";
      g.append(glyph);
    }
    const label = el("text", { x: cx, y: cy + 22, class: "label" });
    label.textContent =
      item.label.length > 14 ? item.label.slice(0, 13) + "…" : item.label;
    g.append(label);
    root.append(g);
  });
  const chosen = r.items[r.sel],
    title = el("text", { x: 0, y: -4, class: "center" }),
    sub = el("text", { x: 0, y: 16, class: "center-sub" });
  title.textContent = chosen ? chosen.label : "Gyorsmenü";
  sub.textContent = chosen ? chosen.sub || "E · kattintás" : "WASD · egér";
  root.append(el("circle", { r: INNER - 4, class: "hub" }), title, sub);
  ring.append(root);
}

export function setupRadial() {
  layer = document.createElement("div");
  layer.id = "radial";
  layer.hidden = true;
  layer.setAttribute("aria-label", "Gyorsmenü");
  ring = el("svg");
  layer.append(ring);
  document.body.append(layer);
  window.addEventListener("mousemove", (e) => {
    if (!G.radial) return;
    if (G.mode == 1) radialMove(e.movementX || 0, e.movementY || 0);
    else radialPoint(e.clientX, e.clientY);
  });
  // A nyitott gyűrű elnyeli a kattintást (a játék ne kapja meg): bal gomb
  // választ, más gomb bezár.
  const swallow = (e) => {
    if (G.radial || performance.now() < swallowUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return true;
    }
    return false;
  };
  window.addEventListener(
    "pointerdown",
    (e) => {
      const open = !!G.radial;
      if (!swallow(e) || !open) return;
      if (e.button === 0) chooseRadial();
      else closeRadial();
    },
    true,
  );
  for (const type of ["mousedown", "mouseup", "click"])
    window.addEventListener(type, swallow, true);
  window.addEventListener("resize", () => G.radial && drawRadial());
}
