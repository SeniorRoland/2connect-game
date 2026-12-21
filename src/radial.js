// Radiális, helyzetérzékeny gyorsmenü (E nyomva tartva). A cikklista, a
// szögből cikk, a WASD-léptetés és az E-időzítés tiszta függvények; a
// rajzolás és az eseménykezelés a setupRadial-ban (main.js hívja).
import { types } from "./state.js";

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
