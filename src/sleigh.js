// Easter egg: télen (winterOn) kb. 4 percenként átrepül a település fölött a
// télapó szánja, két rénszarvas húzza. Tiszta számítás és rajz (a renderer
// hívja képkockánként), mellékhatás nélkül; a csengőszót az audio.js adja.
import { G } from "./state.js";
import { cube } from "./renderer.js";
import { ortho } from "./runtime.js";
import { groundH } from "./terrain.js";
import { mapHalf } from "./town.js";
import { winterOn } from "./winter.js";
import { glow } from "./streetlights.js";

export const SLEIGH_PERIOD = 240,
  SLEIGH_FLIGHT = 18,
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
// A szán helyzete t másodpercnél, vagy null, ha épp nem repül.
// {x, y, h, a}: a a haladási irány (radián). Az útvonal a horgony (anchor)
// fölött halad át; alapból a pálya közepe.
export function sleighAt(t, anchor = G.sleighAnchor) {
  const f0 = flight(t);
  if (!f0) return null;
  const { c, start } = f0,
    o0 = anchor && anchor.start == start ? anchor : null,
    f = (t - start) / SLEIGH_FLIGHT,
    a = rand(c, 1) * Math.PI * 2,
    side = (rand(c, 2) - 0.5) * (o0 ? 0.6 : mapHalf / 2),
    // horgony nélkül átlósan is a pályán kívülről indul; a nézethez igazítva
    // rövidebb, lassabb út, hogy a kis izometrikus látómezőn is átvonuljon
    L = 2 * (mapHalf * (o0 ? 0.5 : 1.5) + 2),
    s = -L / 2 + L * f;
  const o = o0 || { x: 0, y: 0 };
  return {
    x: o.x + Math.cos(a) * s - Math.sin(a) * side,
    y: o.y + Math.sin(a) * s + Math.cos(a) * side,
    h: 3.2 + 0.25 * Math.sin(f * Math.PI * 4),
    a,
  };
}
// Repülésenként egyszer: a horgony FPS-ben a szerelő, izometrikusan az a
// kamera felé eső talajpont, amely fölött a szán a kép közepére vetül (a kis
// látómezőben így átvonul a képen).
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
  const shift = ((3.2 - groundH(target.x, target.y)) * H) / V;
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
