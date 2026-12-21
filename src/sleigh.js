// Easter egg: télen (winterOn) kb. 4 percenként megérkezik a télapó szánja
// (két rénszarvas húzza), tesz egy kört a házak között a tetők fölött, aztán
// magasan átrepül a település fölött. Tiszta számítás és rajz (a renderer
// hívja képkockánként), mellékhatás nélkül; a csengőszót az audio.js adja.
import { G } from "./state.js";
import { cube } from "./renderer.js";
import { ortho } from "./runtime.js";
import { groundH } from "./terrain.js";
import { lotFacing, mapHalf } from "./town.js";
import { BUILDING_FOOTPRINT, LAYOUT } from "./layout.js";
import { buildingHeight } from "./props.js";
import { winterOn } from "./winter.js";
import { glow } from "./streetlights.js";

// A repülés szakaszai (másodperc): érkezés, kör a házak között, átrepülés.
export const SLEIGH_PHASES = { approach: 7, circle: 14, cross: 9 };
export const SLEIGH_PERIOD = 240,
  SLEIGH_FLIGHT =
    SLEIGH_PHASES.approach + SLEIGH_PHASES.circle + SLEIGH_PHASES.cross,
  // a kör alapmagassága a talaj fölött, a magas ház fölött ráhagyás
  CIRCLE_H = 1.5,
  ROOF_CLEAR = 0.45,
  CROSS_H = 3.3,
  SANTA_RED = 0xc8202a,
  ANTLER = 0xe8d6b0;
// a csóva szikráinak színei (arany és meleg fehér, váltakozva)
export const TRAIL = [0xffd86a, 0xfff4d6];
const GOLD = 0xe2b53c,
  FUR = 0x8a5a36,
  WHITE = 0xf6f3ee;

// determinisztikus 0…1 ciklusonként (ugyanaz a menetrend minden lapon)
const rand = (c, k) => {
  const s = Math.sin(c * 12.9898 + k * 78.233 + 3.1) * 43758.5453;
  return s - Math.floor(s);
};
// A ciklus indulása: a ciklus 60–120. másodpercében (így az átrepülések
// 3–5 percenként jönnek). G.sleighStart (másodperc) kézi próbához kényszerít.
function flight(t) {
  if (
    G.sleighStart != null &&
    t >= G.sleighStart &&
    t < G.sleighStart + SLEIGH_FLIGHT
  )
    return { c: Math.floor(G.sleighStart), start: G.sleighStart };
  const c = Math.floor(t / SLEIGH_PERIOD),
    start = c * SLEIGH_PERIOD + 60 + 60 * rand(c, 0);
  return t >= start && t < start + SLEIGH_FLIGHT ? { c, start } : null;
}
// A repülés szakasza t másodpercnél ("approach", "circle", "cross"), vagy null.
export function sleighPhase(t) {
  const f = flight(t);
  if (!f) return null;
  const s = t - f.start;
  return s < SLEIGH_PHASES.approach
    ? "approach"
    : s < SLEIGH_PHASES.approach + SLEIGH_PHASES.circle
      ? "circle"
      : "cross";
}
const ease = (f) => f * f * (3 - 2 * f);
// A pont távolsága a ház (elforgatott) alapterületétől; belül 0.
export function footprintDistance(n, x, y) {
  const lot = LAYOUT.lots[n.lot],
    [hu, hv] = BUILDING_FOOTPRINT[lot.kind],
    a = lotFacing(n.lot),
    dx = x - n.x,
    dy = y - n.y,
    u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - hu,
    v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) - hv;
  return Math.hypot(Math.max(0, u), Math.max(0, v));
}
// A kör magassága (x, y) fölött: a talaj fölött CIRCLE_H, a házak fölött és
// közelében a tetőnél ROOF_CLEAR-rel magasabb (simán átmenve, ugrás nélkül).
export function circleHeight(x, y) {
  let h = groundH(x, y) + CIRCLE_H;
  const base = h;
  for (const n of G.g?.nodes || []) {
    if (n.t != "H" || n.lot == null || !LAYOUT.lots[n.lot]) continue;
    if (Math.abs(x - n.x) > 3.5 || Math.abs(y - n.y) > 3.5) continue;
    const d = footprintDistance(n, x, y);
    if (d >= 1.1) continue;
    const w = ease(1 - d / 1.1),
      top = groundH(n.x, n.y) + buildingHeight(n) + ROOF_CLEAR;
    h = Math.max(h, base + (top - base) * w);
  }
  return h;
}
// A szán helyzete t másodpercnél, vagy null, ha épp nem repül.
// {x, y, h, a}: a a haladási irány (radián). A kör középpontja a horgony
// (anchor); alapból a pálya közepe. Az érkezés a kör érintőjén fut be, a kör
// az óramutatóval ellentétes, a végén ugyanazon az érintőn repül tovább.
export function sleighAt(t, anchor = G.sleighAnchor) {
  const f0 = flight(t);
  if (!f0) return null;
  const { c, start } = f0,
    o0 = anchor && anchor.start == start ? anchor : null,
    o = o0 || { x: 0, y: 0 },
    a = rand(c, 1) * Math.PI * 2,
    R = o0 ? 2.2 : mapHalf / 3,
    // horgony nélkül a pályán kívülről indul; a nézethez igazítva rövidebb út
    L = mapHalf * (o0 ? 0.5 : 1.5) + 2,
    ca = Math.cos(a),
    sa = Math.sin(a),
    // a kör belépési pontja: itt a kör érintője az a irány
    px = o.x + R * Math.cos(a - Math.PI / 2),
    py = o.y + R * Math.sin(a - Math.PI / 2),
    { approach, circle, cross } = SLEIGH_PHASES,
    s = t - start,
    bob = (k) => 0.06 * Math.sin(k * Math.PI * 4);
  if (s < approach) {
    const f = s / approach,
      x = px - ca * L * (1 - f),
      y = py - sa * L * (1 - f);
    return {
      x,
      y,
      h: CROSS_H + (circleHeight(x, y) - CROSS_H) * ease(f) + bob(f),
      a,
    };
  }
  if (s < approach + circle) {
    const f = (s - approach) / circle,
      th = a - Math.PI / 2 + f * 2 * Math.PI,
      x = o.x + R * Math.cos(th),
      y = o.y + R * Math.sin(th);
    return { x, y, h: circleHeight(x, y) + bob(f), a: th + Math.PI / 2 };
  }
  const f = (s - approach - circle) / cross,
    x = px + ca * L * f,
    y = py + sa * L * f;
  return {
    x,
    y,
    h:
      circleHeight(x, y) +
      (CROSS_H - circleHeight(x, y)) * ease(Math.min(1, f * 1.6)) +
      bob(f),
    a: a + 2 * Math.PI,
  };
}
// Repülésenként egyszer: a kör középpontja FPS-ben a szerelő, izometrikusan
// az a kamera felé eső talajpont, amely fölött a kör magassága a kép közepére
// vetül (a kis látómezőben így a kör a képen marad).
function anchorFor(start) {
  const me = G.ride ? G.van : G.me,
    at = { start, x: me.x, y: me.y };
  if (G.mode != 2) return at;
  const target = G.camAt || me,
    cx = ortho.position.x,
    cy = -ortho.position.y,
    dx = target.x - cx,
    dy = target.y - cy,
    H = Math.hypot(dx, dy),
    V = ortho.position.z - groundH(target.x, target.y);
  if (!H || V <= 0) return at;
  const shift = (CIRCLE_H * H) / V;
  return {
    start,
    x: target.x - (dx / H) * shift,
    y: target.y - (dy / H) * shift,
  };
}
// Fénycsóva: a szán korábbi helyei (step másodpercenként visszafelé), f a
// kora 0 (friss) … 1 (kihunyó) között. Repülésen kívül üres.
export function sleighTrail(t, n = 14, step = 0.08) {
  const out = [];
  for (let k = 1; k <= n; k++) {
    const p = sleighAt(t - k * step);
    if (!p) break;
    out.push({ x: p.x, y: p.y, h: p.h, f: k / n });
  }
  return out;
}
export function drawSleigh(t) {
  if (!winterOn()) return;
  const f = flight(t);
  if (!f) return;
  if (G.sleighAnchor?.start !== f.start) G.sleighAnchor = anchorFor(f.start);
  const p = sleighAt(t);
  if (!p) return;
  // csóva: a szán mögött zsugorodó, enyhén szóródó izzó szikrák
  sleighTrail(t).forEach(({ x, y, h, f }, k) => {
    const r = 0.035 * (1 - f) + 0.008,
      j = 0.05 * f;
    glow(
      x + j * Math.sin(k * 2.3 + t * 3),
      y + j * Math.cos(k * 1.7 + t * 3),
      h + 0.02 + j * Math.sin(k * 3.1),
      r,
      r,
      2 * r,
      TRAIL[k % 2],
    );
  });
  const c = Math.cos(p.a),
    s = Math.sin(p.a),
    m = (u, v, z, a, b, l, col) =>
      cube(
        p.x + u * c - v * s,
        p.y + u * s + v * c,
        p.h + z,
        a,
        b,
        l,
        col,
        p.a,
      ),
    gallop = Math.sin(t * 11);
  // szán: törzs, támla, arany szegély, talpak előre felhajló véggel
  m(0, 0, 0, 0.2, 0.1, 0.07, SANTA_RED);
  m(-0.17, 0, 0.07, 0.04, 0.1, 0.09, SANTA_RED);
  m(0, 0.1, 0.07, 0.2, 0.008, 0.01, GOLD);
  m(0, -0.1, 0.07, 0.2, 0.008, 0.01, GOLD);
  for (const v of [-0.085, 0.085]) {
    m(0.02, v, -0.06, 0.25, 0.008, 0.008, GOLD);
    m(0.27, v, -0.06, 0.008, 0.008, 0.05, GOLD);
    m(-0.1, v, -0.055, 0.008, 0.008, 0.055, GOLD);
    m(0.12, v, -0.055, 0.008, 0.008, 0.055, GOLD);
  }
  // télapó: kabát, öv, arc, szakáll, sapka bojttal; mögötte a zsák
  m(-0.06, 0, 0.07, 0.06, 0.07, 0.12, SANTA_RED);
  m(-0.06, 0, 0.11, 0.062, 0.072, 0.015, 0x1b1b1b);
  m(-0.05, 0, 0.19, 0.035, 0.035, 0.045, 0xf2c39b);
  m(-0.02, 0, 0.17, 0.012, 0.036, 0.045, WHITE);
  m(-0.06, 0, 0.235, 0.04, 0.04, 0.03, SANTA_RED);
  m(-0.08, 0, 0.265, 0.015, 0.015, 0.015, WHITE);
  m(-0.13, 0.05, 0.07, 0.045, 0.045, 0.08, 0x8b6a3e);
  // gyeplő a két rénszarvashoz
  for (const v of [-0.07, 0.07]) {
    m(0.37, v, 0.08, 0.15, 0.005, 0.005, GOLD);
    reindeer(m, 0.62, v, gallop * (v > 0 ? 1 : -1));
  }
}
// Rénszarvas (u előre): törzs, nyak, fej, orr, négy vágtató láb, két agancs.
function reindeer(m, u, v, g) {
  m(u, v, 0.04, 0.1, 0.035, 0.055, FUR);
  m(u - 0.1, v, 0.08, 0.015, 0.015, 0.02, WHITE);
  m(u + 0.1, v, 0.09, 0.025, 0.022, 0.06, FUR);
  m(u + 0.14, v, 0.14, 0.04, 0.022, 0.028, FUR);
  m(u + 0.185, v, 0.145, 0.008, 0.01, 0.01, v > 0 ? 0xd8262f : 0x1b1b1b);
  for (const [du, sign] of [
    [-0.07, 1],
    [0.07, -1],
  ])
    for (const dv of [-0.02, 0.02])
      m(u + du + sign * g * 0.025, v + dv, -0.04, 0.009, 0.009, 0.08, 0x6e4529);
  for (const dv of [-0.015, 0.015])
    m(u + 0.13, v + dv, 0.17, 0.006, 0.006, 0.07, ANTLER);
}
