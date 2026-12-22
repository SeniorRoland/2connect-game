// Easter egg: télen (winterOn) kb. 4 percenként megérkezik a télapó szánja
// (két rénszarvas húzza), tesz egy kört a házak között a tetők fölött, aztán
// magasan átrepül a település fölött. Tiszta számítás és rajz (a renderer
// hívja képkockánként), mellékhatás nélkül; a csengőszót az audio.js adja.
import { G } from "./state.js";
import { cube } from "./renderer.js";
import { ortho } from "./runtime.js";
import { groundH } from "./terrain.js";
import { GIANT, lotFacing, mapHalf } from "./town.js";
import { BUILDING_FOOTPRINT, LAYOUT } from "./layout.js";
import { buildingHeight, sceneryLot } from "./props.js";
import { treeHeight } from "./scenery.js";
import { winterOn } from "./winter.js";
import { glow } from "./streetlights.js";

// A repülés szakaszai (másodperc): érkezés, kör a házak között, átrepülés.
export const SLEIGH_PHASES = { approach: 7, circle: 14, cross: 9 };
export const SLEIGH_PERIOD = 240,
  SLEIGH_FLIGHT =
    SLEIGH_PHASES.approach + SLEIGH_PHASES.circle + SLEIGH_PHASES.cross,
  // a kör alapmagassága a talaj fölött, a magas ház fölött ráhagyás
  CIRCLE_H = 1.5,
  // a kör sugara a szerelő körül; izometrikusan kisebb, hogy a képen maradjon
  CIRCLE_R = 2.2,
  CIRCLE_R_ISO = 1.8,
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
// Távolság egy [x, y, a, hu, hv] elforgatott téglalaptól; belül 0.
const boxGap = ([bx, by, a, hu, hv], x, y) => {
  const dx = x - bx,
    dy = y - by,
    u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - hu,
    v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) - hv;
  return Math.hypot(Math.max(0, u), Math.max(0, v));
};
// A pont távolsága a ház (elforgatott) alapterületétől; belül 0.
export const footprintDistance = (n, x, y) =>
  boxGap(
    [
      n.x,
      n.y,
      lotFacing(n.lot),
      ...BUILDING_FOOTPRINT[LAYOUT.lots[n.lot].kind],
    ],
    x,
    y,
  );
// Ami a kör alapmagasságába belenyúlik: minden telek épülete (a díszletházak
// is), a templom hajója és tornya, az óriásfenyő: [téglalap, a teteje].
function tallThings() {
  const homes = new Map(
      (G.g?.nodes || [])
        .filter((n) => n.t == "H" && n.lot != null)
        .map((n) => [n.lot, n]),
    ),
    out = LAYOUT.lots.map((lot, i) => [
      [lot.x, lot.y, lotFacing(i), ...BUILDING_FOOTPRINT[lot.kind]],
      groundH(lot.x, lot.y) + buildingHeight(homes.get(i) || sceneryLot(i)),
    ]);
  for (const p of LAYOUT.props) {
    if (p.type != "church") continue;
    const h = groundH(p.x, p.y),
      v = -0.78; // a torony a hajó végén (props.js church)
    out.push([[p.x, p.y + 0.15, p.a, 0.56, 0.85], h + 1.33]);
    out.push([
      [p.x - v * Math.sin(p.a), p.y + v * Math.cos(p.a), p.a, 0.27, 0.27],
      h + 2.82,
    ]);
  }
  for (const [x, y, k, kind] of G.g?.trees || [])
    if (kind == GIANT)
      out.push([[x, y, 0, 0.4, 0.4], groundH(x, y) + treeHeight(k, kind)]);
  return out;
}
// A kör legkisebb magassága (x, y) fölött: a talaj fölött CIRCLE_H, az
// épületek fölött és közelében a tetőnél ROOF_CLEAR-rel magasabb. A támfalnál
// a talajjal együtt lépcsősen ugrik: a szán a kisimított pályán (flightPath)
// repül, amely sehol sem megy ez alá.
export function circleHeight(x, y, tall = tallThings()) {
  const base = groundH(x, y) + CIRCLE_H;
  let h = base;
  for (const [box, top] of tall) {
    if (top + ROOF_CLEAR <= h) continue;
    const d = boxGap(box, x, y);
    if (d < 1.1)
      h = Math.max(h, base + (top + ROOF_CLEAR - base) * ease(1 - d / 1.1));
  }
  return h;
}
// A (px, py) ponttól (dx, dy) irányban ennyire van a pálya széle és még 4.
function wayOut(px, py, dx, dy) {
  const edge = mapHalf + 4,
    to = (p, d) =>
      Math.abs(d) < 1e-6 ? Infinity : (edge * Math.sign(d) - p) / d;
  return Math.max(0, Math.min(to(px, dx), to(py, dy)));
}
// Egy repülés teljes pályája. A vízszintes út: érkezés a kör érintőjén, kör az
// óramutatóval ellentétesen, majd ugyanazon az érintőn tovább. Az egyenes
// szakaszokon a szán egyenletesen lassul a kör sebességére, illetve gyorsul
// onnan, így a csatlakozásnál a sebessége sem ugrik; mindkét vége a pályán
// kívül, a kör középpontjától távol van, tehát nem a levegőben tűnik fel vagy
// el. A magasság STEP másodpercenként előre kiszámolt, kisimított sor.
const STEP = 0.05,
  SMOOTH = 24; // minta: legfeljebb ennyivel előbb kezd emelkedni (1,2 s)
function flightPath({ c, start }, anchor) {
  const { approach, circle, cross } = SLEIGH_PHASES,
    o = anchor || { x: 0, y: 0 },
    a = rand(c, 1) * Math.PI * 2,
    R = anchor ? (anchor.r ?? CIRCLE_R) : mapHalf / 3,
    speed = (2 * Math.PI * R) / circle,
    ca = Math.cos(a),
    sa = Math.sin(a),
    // a kör belépési pontja: itt a kör érintője az a irány
    px = o.x + R * Math.cos(a - Math.PI / 2),
    py = o.y + R * Math.sin(a - Math.PI / 2),
    far = mapHalf * 1.5 + 2,
    inLen = Math.max(far, wayOut(px, py, -ca, -sa)),
    outLen = Math.max(far, wayOut(px, py, ca, sa)),
    // a belépési ponttól mért út: a körhöz közel a kör sebességével
    run = (len, T, s) => speed * s + (len - speed * T) * (s / T) ** 2,
    at = (s) => {
      if (s < approach) {
        const d = run(inLen, approach, approach - s);
        return { x: px - ca * d, y: py - sa * d, a };
      }
      if (s < approach + circle) {
        const turn = ((s - approach) / circle) * 2 * Math.PI,
          th = a - Math.PI / 2 + turn;
        return {
          x: o.x + R * Math.cos(th),
          y: o.y + R * Math.sin(th),
          a: a + turn,
        };
      }
      const d = run(outLen, cross, s - approach - circle);
      return { x: px + ca * d, y: py + sa * d, a: a + 2 * Math.PI };
    },
    // 0: a kör magasságán, 1: az átrepülés magasságán
    high = (s) =>
      s < approach
        ? 1 - ease(s / approach)
        : ease(Math.min(1, Math.max(0, (s - approach - circle) / cross) * 1.6)),
    tall = tallThings(),
    n = Math.ceil(SLEIGH_FLIGHT / STEP) + 1,
    need = Array.from({ length: n }, (_, k) => {
      const s = k * STEP,
        p = at(s),
        low = circleHeight(p.x, p.y, tall);
      return Math.max(low, low + (CROSS_H - low) * high(s));
    }),
    clamp = (k) => Math.min(n - 1, Math.max(0, k)),
    around = (list, r, pick) =>
      list.map((_, k) =>
        pick(
          Array.from({ length: 2 * r + 1 }, (_, i) => list[clamp(k + i - r)]),
        ),
      ),
    mean = (l) => l.reduce((sum, v) => sum + v, 0) / l.length;
  // a környék legnagyobb szükséges magassága, majd két mozgóátlag: folytonos
  // emelkedés, amely sehol sem kerül a szükséges magasság alá
  const heights = around(
    around(
      around(need, SMOOTH, (l) => Math.max(...l)),
      SMOOTH / 2,
      mean,
    ),
    SMOOTH / 2,
    mean,
  );
  return (s) => {
    const k = Math.min(n - 2, Math.floor(s / STEP)),
      f = s / STEP - k,
      p = at(s);
    p.h = heights[k] * (1 - f) + heights[k + 1] * f + 0.06 * Math.sin(s * 1.5);
    return p;
  };
}
// Az épp repülő szán pályája; repülésenként és horgonyonként egyszer készül.
let path = null;
// A szán helyzete t másodpercnél, vagy null, ha épp nem repül.
// {x, y, h, a}: a a haladási irány (radián). A kör középpontja a horgony
// (anchor); alapból a pálya közepe.
export function sleighAt(t, anchor = G.sleighAnchor) {
  const f = flight(t);
  if (!f) return null;
  const o = anchor?.start == f.start ? anchor : null;
  if (
    path?.start !== f.start ||
    path.x !== o?.x ||
    path.y !== o?.y ||
    path.r !== o?.r ||
    path.g !== G.g
  )
    path = {
      start: f.start,
      x: o?.x,
      y: o?.y,
      r: o?.r,
      g: G.g,
      at: flightPath(f, o),
    };
  return path.at(t - f.start);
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
  const ground = groundH(target.x, target.y),
    shifted = (h) => ({
      start,
      r: CIRCLE_R_ISO,
      x: target.x - (dx * h) / V,
      y: target.y - (dy * h) / V,
    });
  // magas házak között a kör is magasabb: a tényleges átlagához igazodik
  let spot = shifted(CIRCLE_H);
  for (let k = 0; k < 2; k++) spot = shifted(circleMean(start, spot) - ground);
  return spot;
}
// A kör átlagos magassága a start-kor induló repülésen, az adott horgonnyal.
function circleMean(start, anchor) {
  const { approach, circle } = SLEIGH_PHASES,
    n = 28;
  let sum = 0;
  for (let k = 0; k < n; k++)
    sum += sleighAt(start + approach + ((k + 0.5) / n) * circle, anchor).h;
  return sum / n;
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
