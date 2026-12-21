// Az új (townGeometry: 3) település rajza: teraszok, támfalak, rámpák,
// lépcsők, utak, telkek (kert, díszletház, panelház) és díszletek (templom,
// szökőkút, burkolt tér, bevásárlóközpont, parkoló, parkoló autók, játszótér,
// padok). Csak a scene() hívja; a `near(x, y, r)` a kamera környéki
// kiválogatás, a `blocks(x, y, sugár, magasság)` a takarás próbája.
import { G } from "./state.js";
import {
  BUILDING_FOOTPRINT,
  LAYOUT,
  LEVEL_H,
  PROP_FOOTPRINT,
  WINTER_PROPS,
  lotSize,
} from "./layout.js";
import { groundH, isNewTown, rampAt, wallSegments } from "./terrain.js";
import {
  facingSize,
  lotFacing,
  roadDistance,
  roadHalf,
  shoulderHalf,
} from "./town.js";
import { houseFloors } from "./network.js";
import { cube, tag } from "./renderer.js";
import { garden, modelAt } from "./scenery.js";
import { ZEBRA_HALF, zebras } from "./signals.js";
import { glow, glowAt } from "./streetlights.js";
import { clockNow, handAngles } from "./daytime.js";
import {
  WINDOW_DARK,
  windowColor,
  windowLitAt,
  windowShare,
} from "./windows.js";
import { ROOF_SNOW, roofTint, snowTint, winterOn } from "./winter.js";
import { drawPlayground } from "./playground.js";

// FPS-ben a nagy tárgyak (épületek, díszletek, utak, támfalak) kiválogatási
// sugara; a kicsiké (kert, fa, fű) a near alapértéke.
export const FAR = 30;
const GRASS = 0x91c972,
  STONES = [0x9a948a, 0x8c867c, 0xa7a196],
  COPING = 0xc2bcb0,
  SHOULDER = 0xded6bf,
  CURB = 0xf3efe4,
  ASPHALT = 0x687889,
  MARK = 0xffedb5,
  ZEBRA = 0xf4f4ef,
  FLOOR = 0.54,
  ROW = 0.135,
  BRICK = 0.36;

// Egy téglalapból egy másik kivágása: legfeljebb négy darab marad.
function minus([x0, y0, x1, y1], [hx0, hy0, hx1, hy1]) {
  if (hx0 >= x1 || hx1 <= x0 || hy0 >= y1 || hy1 <= y0)
    return [[x0, y0, x1, y1]];
  const cx0 = Math.max(x0, hx0),
    cx1 = Math.min(x1, hx1);
  return [
    [x0, y0, x1, Math.max(y0, hy0)],
    [x0, Math.min(y1, hy1), x1, y1],
    [x0, Math.max(y0, hy0), cx0, Math.min(y1, hy1)],
    [cx1, Math.max(y0, hy0), x1, Math.min(y1, hy1)],
  ].filter(([a, b, c, d]) => c - a > 1e-9 && d - b > 1e-9);
}
let plates;
// A teraszlapok a rámpák és lépcsők helye nélkül, [x0, y0, x1, y1, szint].
export function terracePlates() {
  if (plates) return plates;
  plates = LAYOUT.terraces.flatMap(({ level, rect }) =>
    LAYOUT.ramps
      .reduce((parts, r) => parts.flatMap((p) => minus(p, r.rect)), [rect])
      .map((p) => [...p, level]),
  );
  return plates;
}

// Kockás kőfal egy tengelyirányú szakasz mentén: soronként eltolt kőtömbök
// `lo`-tól `hi`-ig, `half` vastagsággal.
function stoneWall(x0, y0, x1, y1, lo, hi, half, seed = 0) {
  const alongX = y0 == y1,
    p = alongX ? Math.min(x0, x1) : Math.min(y0, y1),
    q = alongX ? Math.max(x0, x1) : Math.max(y0, y1),
    fixed = alongX ? y0 : x0,
    rows = Math.max(1, Math.round((hi - lo) / ROW)),
    rowH = (hi - lo) / rows;
  for (let row = 0; row < rows; row++)
    for (let s = p - ((row % 2) * BRICK) / 2, k = 0; s < q; s += BRICK, k++) {
      const a = Math.max(p, s),
        b = Math.min(q, s + BRICK),
        mid = (a + b) / 2;
      if (b - a < 1e-6) continue;
      const [x, y] = alongX ? [mid, fixed] : [fixed, mid];
      put(
        x,
        y,
        lo + row * rowH,
        alongX ? (b - a) / 2 : half,
        alongX ? half : (b - a) / 2,
        rowH,
        STONES[(k + row * 2 + seed) % 3],
      );
    }
}
// Támfal a szinthatár alacsonyabb oldalán, fölötte fedőkő a peremen.
function terraceWall([x0, y0, x1, y1]) {
  const alongX = y0 == y1,
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    probe = (d) => (alongX ? groundH(mx, my + d) : groundH(mx + d, my)),
    side = probe(0.2) < probe(-0.2) ? 1 : -1,
    lo = Math.min(probe(0.2), probe(-0.2)),
    hi = Math.max(probe(0.2), probe(-0.2)),
    // a fal 0,006-tal a magasabb terasz alá nyúlik (nem villódzik vele)
    off = side * (0.07 - 0.006);
  stoneWall(
    x0 + (alongX ? 0 : off),
    y0 + (alongX ? off : 0),
    x1 + (alongX ? 0 : off),
    y1 + (alongX ? off : 0),
    lo - 0.01,
    hi,
    0.07,
  );
  const length = alongX ? Math.abs(x1 - x0) : Math.abs(y1 - y0),
    n = Math.ceil(length);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      x = x0 + (x1 - x0) * t,
      y = y0 + (y1 - y0) * t;
    put(
      x + (alongX ? 0 : off / 2),
      y + (alongX ? off / 2 : 0),
      hi - 0.005,
      alongX ? length / n / 2 : 0.1,
      alongX ? 0.1 : length / n / 2,
      0.05,
      COPING,
    );
  }
}
// Egy rámpa (vagy lépcső) helyi koordinátái: t a tengely mentén 0..1,
// s keresztben −1..1.
function rampFrame(r) {
  const [x0, y0, x1, y1] = r.rect,
    alongY = r.axis == "y";
  return {
    len: alongY ? y1 - y0 : x1 - x0,
    half: (alongY ? x1 - x0 : y1 - y0) / 2,
    point: (t, s) =>
      alongY
        ? [(x0 + x1) / 2 + s * ((x1 - x0) / 2), y0 + (y1 - y0) * t]
        : [x0 + (x1 - x0) * t, (y0 + y1) / 2 + s * ((y1 - y0) / 2)],
    alongY,
    h: (t) => (r.from + (r.to - r.from) * t) * LEVEL_H,
  };
}
// Rámpa és lépcső oldala: ahol a szomszéd terasz magasabb, támfal; ahol
// alacsonyabb, a rámpa töltésének kőfala mellvéddel.
function rampSides(r) {
  const f = rampFrame(r),
    n = Math.round(f.len / 0.2);
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const t0 = i / n,
        t1 = (i + 1) / n,
        [x, y] = f.point((t0 + t1) / 2, s),
        // a szomszéd terasz a szakasz mindkét végén (a szinthatár a szakaszon
        // belülre is eshet: ott a magasabbik takarandó)
        outs = [t0 + 0.002, t1 - 0.002].map((t) => {
          const [px, py] = f.point(t, s);
          return f.alongY
            ? groundH(px + s * 0.15, py)
            : groundH(px, py + s * 0.15);
        }),
        out = Math.max(...outs),
        top = Math.max(f.h(t0), f.h(t1)),
        bottom = Math.min(f.h(t0), f.h(t1)),
        lo = Math.min(...outs, bottom) - 0.01,
        hi = out > top + 0.01 ? out + 0.045 : top + 0.09;
      // a kő 0,006-tal a rámpába nyúlik: a lapja így nem esik egy síkba a
      // terasz zöld oldalával (villódzott, a zöld áttűnt a köveken)
      const cx = f.alongY ? x + s * (0.07 - 0.006) : x,
        cy = f.alongY ? y : y + s * (0.07 - 0.006),
        a = f.alongY ? 0.07 : f.len / n / 2,
        b = f.alongY ? f.len / n / 2 : 0.07,
        rows = Math.max(1, Math.round((hi - lo) / ROW));
      for (let row = 0; row < rows; row++)
        put(
          cx,
          cy,
          lo + ((hi - lo) * row) / rows,
          a,
          b,
          (hi - lo) / rows,
          STONES[(i + row) % 3],
        );
    }
}
// Rámpa: rövid szeletekből álló töltés, rajta egy-egy dőlt lap a járdának, a
// szegélynek és az aszfaltnak (a lépcsőzetes szeletek homloka csíkként
// villódzott).
function drawRamp(r) {
  const f = rampFrame(r),
    n = Math.round(f.len / 0.1);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      [x, y] = f.point(t, 0);
    put(
      x,
      y,
      -0.15,
      f.alongY ? f.half : f.len / n / 2 + 0.005,
      f.alongY ? f.len / n / 2 + 0.005 : f.half,
      f.h(t) - 0.012 + 0.15 - Math.abs(f.h(1) - f.h(0)) / n,
      SHOULDER,
    );
  }
  const rise = f.h(1) - f.h(0),
    slope = Math.atan2(rise, f.len),
    along = Math.hypot(f.len, rise) / 2,
    [x, y] = f.point(0.5, 0),
    mid = f.h(0.5);
  // three-koordinátában a világ y tükrözött: y mentén emelkedve x körül
  // negatív, x mentén emelkedve y körül negatív a dőlés
  const lay = (width, top, color) =>
    put(
      x,
      y,
      mid + top - 0.012,
      f.alongY ? width : along,
      f.alongY ? along : width,
      0.012,
      color,
      0,
      f.alongY ? -slope : 0,
      f.alongY ? 0 : -slope,
    );
  lay(shoulderHalf, 0, SHOULDER);
  lay(roadHalf + 0.05, CURB_TOP, CURB);
  lay(roadHalf, ASPHALT_TOP, ASPHALT);
  // Szaggatott felezővonal a lejtőn, mint a sík úton (0,25 vonal, 0,5 hézag).
  const dashes = Math.round(f.len / 0.75);
  for (let k = 0; k < dashes; k++) {
    const t = (k + 0.5) / dashes,
      [dx, dy] = f.point(t, 0),
      half = Math.hypot(0.125, (rise * 0.125) / f.len);
    put(
      dx,
      dy,
      f.h(t) + MARK_TOP - 0.004,
      f.alongY ? 0.009 : half,
      f.alongY ? half : 0.009,
      0.004,
      MARK,
      0,
      f.alongY ? -slope : 0,
      f.alongY ? 0 : -slope,
    );
  }
}
// Lépcső: 6 fok, a fokok teteje a rámpa vonalát követi; világos élkővel.
function drawStairs(r) {
  const f = rampFrame(r),
    steps = 6;
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps,
      top = f.h(t),
      [x, y] = f.point(t, 0);
    const along = f.len / steps / 2,
      box = (shift, bottom, height, alongHalf, color) => {
        const [px, py] = f.point(t + shift / f.len, 0);
        put(
          px,
          py,
          bottom,
          f.alongY ? f.half : alongHalf,
          f.alongY ? alongHalf : f.half,
          height,
          color,
        );
      };
    box(0, -0.15, top + 0.15, along, 0xb9b3a7);
    // Élkő a fok magasabbik szomszédja felőli szélén.
    const higher = f.h(0) > f.h(1) ? -1 : 1;
    box(higher * (along - 0.025), top - 0.004, 0.006, 0.025, 0xd8d3c8);
  }
}
// Az út rétegeinek teteje a talaj fölött. A rétegek közti 0,004 FPS-ben
// távolról is a mélységpuffer pontossága fölött van (0,001 villódzott, főleg
// a rámpáknál és a kereszteződésekben).
export const CURB_TOP = 0.004,
  ASPHALT_TOP = 0.008,
  MARK_TOP = 0.012;
// Egy útszakasz rámpán kívüli része: [ax, ay, bx, by, toldásA, toldásB]. A
// rámpába nyúló végét a rámpa szélén elvágja, és ott nem toldja meg (a felső
// végen a sík útdarab különben a lejtő fölé lógott, a rámpa „alá futott”).
// A közepével rámpán álló szakaszt a drawRamp rajzolja (null).
function offRamp(ax, ay, bx, by, extend) {
  if (rampAt((ax + bx) / 2, (ay + by) / 2)) return null;
  for (const r of LAYOUT.ramps) {
    const [x0, y0, x1, y1] = r.rect;
    let t0 = 0,
      t1 = 1;
    for (const [p, d, lo, hi] of [
      [ax, bx - ax, x0, x1],
      [ay, by - ay, y0, y1],
    ]) {
      if (Math.abs(d) < 1e-12) {
        if (p <= lo || p >= hi) t1 = -1;
        continue;
      }
      let s0 = (lo - p) / d,
        s1 = (hi - p) / d;
      if (s0 > s1) [s0, s1] = [s1, s0];
      t0 = Math.max(t0, s0);
      t1 = Math.min(t1, s1);
    }
    if (t1 <= t0) continue;
    const at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t];
    return t0 > 0
      ? [ax, ay, ...at(t0), extend, 0]
      : [...at(t1), bx, by, 0, extend];
  }
  return [ax, ay, bx, by, extend, extend];
}
// Szakasz kockája a két végén külön toldással.
function segment(ax, ay, bx, by, ea, eb, h, half, l, color) {
  const len = Math.hypot(bx - ax, by - ay),
    ux = (bx - ax) / len,
    uy = (by - ay) / len,
    mx = (ax + bx) / 2 + (ux * (eb - ea)) / 2,
    my = (ay + by) / 2 + (uy * (eb - ea)) / 2;
  put(
    mx,
    my,
    groundH((ax + bx) / 2, (ay + by) / 2) + h,
    (len + ea + eb) / 2,
    half,
    l,
    color,
    Math.atan2(uy, ux),
  );
}
// Utak: járda, világos szegélysáv, aszfalt és felezővonal a terep magasságán.
// A rámpán levő szakaszokat a drawRamp rajzolja.
function roadCubes() {
  for (const [half, h, color] of [
    [shoulderHalf, -0.012, SHOULDER],
    [roadHalf + 0.05, CURB_TOP - 0.012, CURB],
    [roadHalf, ASPHALT_TOP - 0.012, ASPHALT],
  ])
    for (const road of LAYOUT.roads)
      for (let i = 1; i < road.length; i++) {
        const part = offRamp(...road[i - 1], ...road[i], 0.06);
        if (part) segment(...part, h, half, 0.012, color);
      }
  for (const road of LAYOUT.roads)
    for (let i = 1; i < road.length; i += 3) {
      const [x, y] = road[i - 1],
        [xx, yy] = road[i],
        mx = (x + xx) / 2,
        my = (y + yy) / 2;
      const part = offRamp(x, y, xx, yy, 0);
      if (
        !part ||
        LAYOUT.roads.some(
          (other) =>
            other !== road && roadDistance(mx, my, other) < roadHalf + 0.16,
        )
      )
        continue;
      segment(...part, MARK_TOP - 0.004, 0.009, 0.004, MARK);
    }
  // Zebrák a kereszteződések ágain: az út irányában futó fehér csíkok
  // keresztben az úttesten (a felezővonal a kereszteződésben kimarad).
  for (const z of zebras())
    for (let k = -3; k <= 3; k++) {
      const off = k * 0.15,
        cx = z.x - z.ty * off,
        cy = z.y + z.tx * off;
      segment(
        cx - z.tx * ZEBRA_HALF,
        cy - z.ty * ZEBRA_HALF,
        cx + z.tx * ZEBRA_HALF,
        cy + z.ty * ZEBRA_HALF,
        0,
        0,
        MARK_TOP - 0.004,
        0.045,
        0.004,
        ZEBRA,
      );
    }
}
// Két tengelyirányú téglalap távolsága.
const rectGap = ([ax0, ay0, ax1, ay1], [bx0, by0, bx1, by1]) =>
  Math.hypot(
    Math.max(0, ax0 - bx1, bx0 - ax1),
    Math.max(0, ay0 - by1, by0 - ay1),
  );
// Egy szakasz osztópontjai: a végek és a közbeeső egész koordináták.
const cells = (a, b) => [
  a,
  ...Array.from(
    { length: Math.max(0, Math.ceil(b) - Math.floor(a) - 1) },
    (_, i) => Math.floor(a) + 1 + i,
  ).filter((v) => v > a && v < b),
  b,
];
// A teraszlap kockái. A legalsó szint egy darab; a magasabbak támfal és
// rámpa közelében (1,6-on belül) egységnyi cellákra bomlanak, hogy a
// szerelőt takaró perem külön áttetszővé válhasson; a többi cella soronként
// összevonva.
function plateCubes([x0, y0, x1, y1, level]) {
  const height = level * LEVEL_H + 0.14,
    edges = [...wallSegments(), ...LAYOUT.ramps.map((r) => r.rect)],
    slab = (a, b, c, d, far = Math.hypot(b - a, d - c) / 2) => {
      reach = far;
      put(
        (a + b) / 2,
        (c + d) / 2,
        -0.15,
        (b - a) / 2,
        (d - c) / 2,
        height,
        GRASS,
      );
    };
  if (!level) return slab(x0, x1, y0, y1, Infinity);
  const xs = cells(x0, x1),
    ys = cells(y0, y1);
  for (let j = 1; j < ys.length; j++) {
    let run = null;
    for (let i = 1; i < xs.length; i++) {
      const cell = [xs[i - 1], ys[j - 1], xs[i], ys[j]];
      if (edges.some((e) => rectGap(cell, e) < 1.6)) {
        if (run != null) slab(run, xs[i - 1], ys[j - 1], ys[j]);
        run = null;
        slab(cell[0], cell[2], cell[1], cell[3]);
      } else run ??= xs[i - 1];
    }
    if (run != null) slab(run, xs.at(-1), ys[j - 1], ys[j]);
  }
}
// A terep és az utak kockái abszolút magassággal; az alaprajz statikus, ezért
// egyszer készülnek el, a rajzolás csak válogat közülük.
// `solid`: soha nem áttetsző (rámpa, lépcső, támfal, rámpafal). A rámpa
// dőlt burkolata alatt a töltés lépcsős szeletei, a támfal mögött a terasz
// zöld oldala van: áttetszőként ezek látszottak és villództak (12. szakasz).
let statics,
  reach,
  solid = false;
function put(x, y, h, a, b, l, col, r = 0, tx = 0, ty = 0) {
  statics.push([x, y, h, a, b, l, col, r, reach, tx, ty, solid]);
}
export function staticCubes() {
  if (statics) return statics;
  statics = [];
  reach = Infinity;
  // A pályán túli vidék kicsit sötétebb mezője, hogy a szélnél ne az ég látsszon.
  put(0, 0, -0.17, 60, 60, 0.15, 0x86bd66);
  for (const plate of terracePlates()) plateCubes(plate);
  reach = Infinity;
  reach = 0.6;
  solid = true;
  for (const wall of wallSegments()) terraceWall(wall);
  for (const r of LAYOUT.ramps) {
    if (r.stairs) drawStairs(r);
    else drawRamp(r);
    rampSides(r);
  }
  solid = false;
  roadCubes();
  return statics;
}
// Teraszok, támfalak, rámpák, lépcsők és utak a kamera közelében (FPS-ben a
// messzi sugárral, mint az épületek). A szerelő talajánál 0,1-gyel magasabb
// kis kocka (a felső terasz peremcellái, út) áttetsző, ha
// takarja őt; a nagy, összevont teraszlapok a faltól messze vannak.
// A `blocks([x, y, a, hu, hv], h)` a téglalap alapú tárgy takarásának próbája
// (renderer.js, occlusion.js sightBlocked).
export function drawTerrain(near, blocks = () => false) {
  G.lift = 0;
  const meH = groundH(G.me.x, G.me.y);
  for (const c of staticCubes())
    if (c[8] == Infinity || near(c[0], c[1], c[8], FAR)) {
      const top = c[2] + c[5];
      G.fading =
        !c[11] &&
        c[8] <= 1 &&
        top - meH > 0.1 &&
        blocks([c[0], c[1], 0, c[3], c[4]], top - groundH(c[0], c[1]));
      cube(
        c[0],
        c[1],
        c[2],
        c[3],
        c[4],
        c[5],
        snowTint(c[6]),
        c[7],
        c[9],
        c[10],
      );
    }
  G.fading = false;
}

// A templomtorony órája (északi homlokzat): arany keret, fénylő számlap
// óraosztással, a valós helyi idő szerint járó óra- és percmutató.
export const CLOCK = { v: -1.045, h: 1.34, r: 0.105 };
export function churchClock(m, p) {
  const { v, h, r } = CLOCK,
    face = G.lamps > 0.5 ? 0xffefc2 : 0xfffdf6;
  m(0, v, h - r - 0.025, r + 0.025, 0.004, 2 * r + 0.05, 0xd9b44a);
  // a számlap a modell helyi koordinátáiban (a templom a = 0, nem forog)
  glow(p.x, p.y + v - 0.004, h - r, r, 0.003, 2 * r, face);
  const { hour, minute } = handAngles();
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 2 * Math.PI,
      big = k % 3 == 0;
    // az óra elölről (észak felől) nézve: 3 óra a néző jobbján, nyugat felé
    cube(
      p.x - Math.sin(a) * r * 0.82,
      p.y + v - 0.009,
      h + Math.cos(a) * r * 0.82 - (big ? 0.012 : 0.007),
      big ? 0.007 : 0.004,
      0.002,
      big ? 0.024 : 0.014,
      0x2b2b2b,
      0,
      0,
      -a,
    );
  }
  for (const [a, len, w] of [
    [hour, r * 0.55, 0.009],
    [minute, r * 0.85, 0.006],
  ])
    cube(
      p.x - (Math.sin(a) * len) / 2,
      p.y + v - 0.012,
      h + (Math.cos(a) * len) / 2 - len / 2,
      w,
      0.002,
      len,
      0x1d1d22,
      0,
      0,
      -a,
    );
  m(0, v - 0.014, h - 0.008, 0.01, 0.002, 0.016, 0xd9b44a);
}

// ---- Telkek és épületek ----

const sceneryRoofs = ["#8a807a", "#7d8387", "#968b82", "#77736f", "#8b8580"];
const lotFloors = (i) => 4 + ((i * 5) % 7);
let sceneryNodes = [];
// A nem előfizető telek épülete: a H csomóponthoz hasonló, de nem választható
// díszlet, szürkébb tetővel és felirat nélkül.
export function sceneryLot(i) {
  const lot = LAYOUT.lots[i];
  return (sceneryNodes[i] ??= {
    id: "S" + i,
    t: "H",
    x: lot.x,
    y: lot.y,
    lot: i,
    kind: lot.kind,
    roof: sceneryRoofs[i % sceneryRoofs.length],
    apartments:
      lot.kind == "panel"
        ? 2 * lotFloors(i)
        : lot.kind == "flat"
          ? [4, 6, 8][i % 3]
          : 1,
    houseSize: lot.kind == "house" && i % 2 ? 0.86 : 1,
  });
}
// Az épület magassága a talajtól (takaráshoz, kiválogatáshoz, felirathoz).
export function buildingHeight(n) {
  const kind = LAYOUT.lots[n.lot].kind;
  if (kind == "panel") return houseFloors(n) * FLOOR + 0.25;
  if (kind == "flat") return houseFloors(n) * FLOOR + 0.32;
  return 1.3 * (n.houseSize || 1);
}
// Takarja-e az épület a szerelőt: a valódi (elforgatott) alapterülete szerint.
export function buildingBlocks(n, blocks) {
  const lot = LAYOUT.lots[n.lot];
  return blocks(
    [lot.x, lot.y, lotFacing(n.lot), ...BUILDING_FOOTPRINT[lot.kind]],
    buildingHeight(n),
  );
}
// A telek épülete a telek szintjén, a telek fajtája szerint.
export function building(n) {
  G.lift = groundH(n.x, n.y);
  const kind = LAYOUT.lots[n.lot].kind;
  lights = null;
  // sötétben (és ha a ház nem áttetsző) az ablakok egy része világít
  if (G.lamps > WINDOW_DARK && !G.fading) {
    const d = clockNow();
    lights = {
      id: n.id,
      k: 0,
      sec: +d / 1000,
      share: windowShare(d),
      g: glowAt(n.x, n.y, lotFacing(n.lot)),
    };
  }
  if (kind == "panel") panelHouse(n);
  else if (kind == "flat") flatHouse(n);
  else familyHouse(n);
  lights = null;
  G.lift = 0;
}
// Az éppen rajzolt ház esti ablakai (building állítja be): a ház azonosítója,
// az ablakok sorszáma, az idő, a világító arány és a fénylő felület rajzolója.
let lights = null;
// A soron következő ablak fénye: világító ablaknál a színe, egyébként null.
function nextLight() {
  if (!lights) return null;
  const key = lights.id + ":" + lights.k++;
  return windowLitAt(key, lights.sec, lights.share) ? windowColor(key) : null;
}
// Ablak egy homlokzaton: keret és üveg. `side` a homlokzat normálja (u vagy v
// tengely, előjellel), `at` a homlokzat síkja, `t` a homlokzat menti hely.
// Sötétben világító ablaknál az üveg elé fénylő felület kerül.
function windowOn(m, axis, at, t, h, half, high, sill = 0xfffaf0) {
  const s = Math.sign(at),
    put = (d, w, z, l, k, f = m) =>
      axis == "u"
        ? f(at + s * d, t, z, 0.004, w, l, k)
        : f(t, at + s * d, z, w, 0.004, l, k);
  put(0.004, half + 0.025, h - 0.025, high + 0.05, sill);
  put(0.009, half, h, high, 0x5796ae);
  const lit = nextLight();
  if (lit) put(0.011, half - 0.01, h + 0.01, high - 0.02, lit, lights.g);
}
// Családi ház (≈ 1,6 × 1,4): földszint 0,54 magas, 0,40-es ajtó az út
// felől, nyeregtető a hosszanti gerinccel, kémény, virágláda.
export function familyHouse(n) {
  const i = +n.id.slice(1),
    s = n.houseSize || 1,
    D = 0.7 * s,
    W = 0.8 * s,
    m = modelAt(n.x, n.y, lotFacing(n.lot)),
    wall = [0xffe6be, 0xf5c895, 0xfdf6df, 0xbddbd4][i % 4],
    tile = parseInt(n.roof.slice(1), 16),
    eave = 0.06 + FLOOR;
  m(0, 0, 0, D + 0.03, W + 0.03, 0.06, 0x907f70);
  m(0, 0, 0.06, D, W, FLOOR, wall);
  // Nyeregtető: a gerinc v mentén, lépcsőzetes cserépsorokkal; a végfalak
  // oromzata falszínű.
  for (let j = 0; j < 8; j++) {
    const z = eave + j * 0.07,
      half = D + 0.08 - j * 0.1;
    m(
      0,
      0,
      z,
      half,
      W + 0.05,
      0.07,
      roofTint(tile + (j % 2) * 0x090503, j % 2),
    );
    if (half > 0.12) m(0, 0, z, half - 0.1, W + 0.005, 0.07, wall);
  }
  m(-0.3 * s, 0.45 * s, eave + 0.2, 0.06, 0.06, 0.5, 0xae6147);
  m(-0.3 * s, 0.45 * s, eave + 0.7, 0.075, 0.075, 0.035, 0x554e50);
  // Bejárat: ajtó, lépcső, előtető.
  m(D + 0.004, 0, 0.06, 0.006, 0.11, 0.4, 0x754533);
  m(D + 0.05, 0, 0, 0.05, 0.17, 0.06, 0xc3b9ab);
  m(D + 0.07, 0, 0.5, 0.07, 0.17, 0.02, roofTint(tile));
  for (const t of [-0.45 * s, 0.45 * s]) {
    windowOn(m, "u", D, t, 0.24, 0.12, 0.24);
    m(D + 0.03, t, 0.19, 0.025, 0.12, 0.035, 0x754533);
  }
  for (const t of [-0.45 * s, 0, 0.45 * s])
    windowOn(m, "u", -D, t, 0.24, 0.12, 0.24);
  for (const side of [-W, W])
    for (const t of [-0.3 * s, 0.3 * s])
      windowOn(m, "v", side, t, 0.24, 0.11, 0.24);
}
// Belvárosi társasház (≈ 2 × 1,5): 2–4 szint, szintenként két lakás; az utca
// felől bejárat előtetővel, hátul erkélyek, alacsony sátortető.
export function flatHouse(n) {
  const i = +n.id.slice(1),
    floors = houseFloors(n),
    top = floors * FLOOR,
    D = 0.75,
    W = 1.0,
    m = modelAt(n.x, n.y, lotFacing(n.lot)),
    wall = [0xe7d2ab, 0xd9c4a0, 0xe8ddd0, 0xcfd8d2][i % 4],
    tile = parseInt(n.roof.slice(1), 16);
  m(0, 0, 0, D + 0.02, W + 0.02, 0.08, 0x9b958c);
  m(0, 0, 0, D, W, top, wall);
  for (let f = 0; f < floors; f++) {
    const z = f * FLOOR;
    if (f) m(0, 0, z - 0.015, D + 0.01, W + 0.01, 0.03, 0xc3b29a);
    for (const t of [-0.72, -0.27, 0.27, 0.72]) {
      windowOn(m, "u", D, t, z + 0.17, 0.11, 0.24);
      windowOn(m, "u", -D, t, z + 0.17, 0.11, 0.24);
    }
    for (const side of [-W, W]) windowOn(m, "v", side, 0, z + 0.17, 0.11, 0.24);
    if (!f) continue;
    for (const t of [-0.5, 0.5]) {
      m(-(D + 0.08), t, z + 0.02, 0.08, 0.25, 0.03, 0xd0c8bb);
      m(-(D + 0.155), t, z + 0.05, 0.005, 0.25, 0.14, tile);
    }
  }
  m(D + 0.004, 0, 0.08, 0.006, 0.11, 0.4, 0x5b3f2f);
  m(D + 0.05, 0, 0, 0.05, 0.17, 0.08, 0xc3b9ab);
  m(D + 0.07, 0, 0.55, 0.08, 0.2, 0.025, 0x6f6a64);
  for (let j = 0; j < 4; j++)
    m(
      0,
      0,
      top + j * 0.08,
      D + 0.06 - j * 0.17,
      W + 0.06 - j * 0.17,
      0.08,
      roofTint(tile + (j % 2) * 0x090503, j % 2),
    );
}
// Panelház: a hossztengely a telek v tengelye mentén; az utca felől
// lépcsőház bejárattal, hátul erkélysor, a tetőn gépház.
export function panelHouse(n) {
  const floors = houseFloors(n),
    top = floors * FLOOR,
    a = lotFacing(n.lot),
    m = modelAt(n.x, n.y, a),
    accent = parseInt(n.roof.slice(1), 16),
    L = 2.3,
    D = 0.48,
    wall = 0xe4ddd0,
    glass = 0x5f8fa6;
  // A modelAt u tengelye a telek eleje (út) felé néz; a ház hossza v mentén.
  const p = (along, across, h, w, d, l, k) => m(across, along, h, d, w, l, k);
  p(0, 0, 0, L + 0.02, D + 0.02, 0.1, 0x9b958c);
  p(0, 0, 0, L, D, top, wall);
  for (let f = 0; f < floors; f++) {
    const z = f * FLOOR;
    for (const s of [-1, 1]) {
      p(0, s * (D + 0.004), z + FLOOR - 0.03, L, 0.006, 0.03, 0xc9c1b3);
      p(0, s * (D + 0.004), z + 0.17, L - 0.12, 0.006, 0.2, glass);
      // az üvegsáv a pillérek közötti négy ablakra bontva világít
      for (const k of [-1.38, -0.46, 0.46, 1.38]) {
        const lit = nextLight();
        if (lit) lights.g(s * (D + 0.009), k, z + 0.18, 0.004, 0.4, 0.18, lit);
      }
      for (let k = -2; k <= 2; k++)
        p(k * 0.92, s * (D + 0.008), z + 0.15, 0.05, 0.006, 0.24, wall);
    }
    if (!f) continue;
    for (const u of [-1.5, 0, 1.5]) {
      p(u, -(D + 0.1), z + 0.02, 0.3, 0.1, 0.03, 0xd0c8bb);
      p(u, -(D + 0.195), z + 0.05, 0.3, 0.006, 0.15, accent);
    }
  }
  for (const s of [-1, 1])
    p(s * (L + 0.005), 0, 0.1, 0.006, 0.15, top - 0.1, accent);
  // Lépcsőház az utcai homlokzaton, ablaksávval, ajtóval és előtetővel.
  p(0, D + 0.06, 0, 0.22, 0.06, top + 0.25, 0xd8d0c2);
  p(0, D + 0.122, 0.5, 0.07, 0.003, top - 0.55, glass);
  const stair = nextLight();
  if (stair) lights.g(D + 0.126, 0, 0.51, 0.003, 0.06, top - 0.57, stair);
  p(0, D + 0.122, 0, 0.11, 0.003, 0.32, 0x5b3f2f);
  p(0, D + 0.14, 0.36, 0.3, 0.08, 0.03, 0x6f6a64);
  // Tető: attika és gépház.
  p(0, 0, top, L + 0.03, D + 0.03, 0.06, roofTint(0xb7b0a5));
  p(1.2, 0, top + 0.06, 0.25, 0.2, 0.18, 0xc8c0b3);
}
// Családi ház kertje (gyep, sövény, kerítés kapuval, járda az ajtóig) és a
// társasház előkertje. Az épület nélkül rajzolódik, áttetszőség nélkül.
function yard(i) {
  const lot = LAYOUT.lots[i],
    m = modelAt(lot.x, lot.y, lotFacing(i)),
    [hu, hv] = facingSize(i),
    door = BUILDING_FOOTPRINT[lot.kind][0] - 0.05;
  if (lot.kind == "panel") return;
  m(0, 0, -0.009, hu - 0.02, hv - 0.02, 0.006, snowTint(0x86c26a));
  m((hu + door) / 2, 0, -0.008, (hu - door) / 2, 0.08, 0.007, 0xcfc6b4);
  if (lot.kind != "house") return;
  for (const s of [-1, 1]) {
    m(0, s * (hv - 0.03), 0, hu - 0.03, 0.03, 0.13, 0x4f8a3c);
    m(
      hu - 0.02,
      s * (hv + 0.15) * 0.5,
      0,
      0.012,
      (hv - 0.15) / 2,
      0.09,
      0xf2efe6,
    );
  }
  m(-(hu - 0.03), 0, 0, 0.03, hv - 0.06, 0.13, 0x4f8a3c);
}
// A telkek a kamera közelében: kert és (a nem előfizető telken) díszletház;
// az épület FPS-ben a messzi sugárig látszik.
// Az előfizető épületét a scene() csomópont-ciklusa rajzolja a felirattal.
export function drawLots(near, blocks) {
  const taken = new Set(
    G.g.nodes.filter((n) => n.t == "H" && n.lot != null).map((n) => n.lot),
  );
  LAYOUT.lots.forEach((lot, i) => {
    const n = sceneryLot(i),
      size = Math.max(...lotSize(lot));
    if (near(lot.x, lot.y, size)) {
      G.lift = groundH(lot.x, lot.y);
      // A magasabb teraszon álló kert (gyep, sövény) a szerelőt takarva áttetsző.
      G.fading =
        G.lift - groundH(G.me.x, G.me.y) > 0.1 &&
        blocks([lot.x, lot.y, lot.a, ...lotSize(lot)], 0.13);
      yard(i);
      G.fading = false;
      G.lift = 0;
    }
    if (taken.has(i) || !near(lot.x, lot.y, size + buildingHeight(n), FAR))
      return;
    G.fading = buildingBlocks(n, blocks);
    building(n);
    G.fading = false;
  });
}

// ---- Díszletek ----

const propHeight = {
  xmastree: 1.2,
  stall: 0.52,
  church: 2.85,
  fountain: 0.62,
  bench: 0.18,
  mall: 1.2,
  parking: 0.5,
  car: 0.25,
  playground: 0.62,
  plaza: 0.5,
};
// Karácsonyi fenyő: hét lépcsős ágszint kinyúló, lehajló ágvégekkel és havas
// peremmel, gömbdíszek, spirálban körbefutó fényfüzér (este fut rajta a
// fény), piros talapzat; a csúcson a bekötött házak „one” érméje forog
// (treeTopBadge, a renderer rajzolja).
const PINE = [0x2f6b3a, 0x2a6034],
  BULBS = [0xff4040, 0xffd54a, 0x4a8cff, 0xfff4e0],
  WOOD = 0x9c6b3f,
  AWNING = [0xd23a3a, 0xf4f4ef];
// a bódék felirata: csak a közelben, a szerelőtől legfeljebb ennyire
export const STALL_LABEL = 2.5;
const STALL_TEXT = { wine: "Forralt bor", kurtos: "Kürtőskalács" };
const lit = () => G.lamps > 0.5;
const ORNAMENTS = [0xd8262f, 0xe2b53c, 0x3b6fd8, 0xd9dde2],
  TIERS = 7,
  TIER_H = 0.135,
  TREE_TOP = 0.12 + TIERS * TIER_H + 0.08,
  GARLAND = 60;
const tierHalf = (j) => 0.33 - j * 0.043;
function xmastree(m, p) {
  const g = glowAt(p.x, p.y, p.a),
    on = lit(),
    t = (G.last || 0) / 1000;
  m(0, 0, 0, 0.12, 0.12, 0.07, 0xb23a3a);
  m(0, 0, 0.07, 0.13, 0.13, 0.012, 0xe2b53c);
  m(0, 0, 0.07, 0.035, 0.035, 0.08, 0x5b3a26);
  for (let j = 0; j < TIERS; j++) {
    const half = tierHalf(j),
      z = 0.12 + j * TIER_H;
    m(0, 0, z, half * 0.82, half * 0.82, 0.16, PINE[j % 2]);
    m(0, 0, z + 0.155, half * 0.7, half * 0.7, 0.012, ROOF_SNOW[1]);
    // nyolc kinyúló, kissé lehajló ágvég, a végükön hó; minden másodikon gömb
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 2 * Math.PI + j * 0.39,
        arm = modelAt(p.x, p.y, a);
      arm(half * 0.78, 0, z, half * 0.32, 0.055, 0.09, PINE[(j + k) % 2]);
      arm(half * 1.02, 0, z - 0.02, 0.05, 0.04, 0.06, PINE[(j + k + 1) % 2]);
      arm(half * 0.9, 0, z + 0.085, 0.05, 0.035, 0.01, ROOF_SNOW[1]);
      if (k % 2 == j % 2)
        arm(
          half * 1.05,
          0,
          z - 0.055,
          0.02,
          0.02,
          0.035,
          ORNAMENTS[(j + k) % 4],
        );
    }
  }
  m(0, 0, 0.12 + TIERS * TIER_H, 0.03, 0.03, 0.08, PINE[0]);
  // fényfüzér: alulról felfelé 4,5 fordulatban körbefutó izzósor
  for (let i = 0; i < GARLAND; i++) {
    const s = i / (GARLAND - 1),
      z = 0.16 + s * (TIERS - 0.6) * TIER_H,
      r = tierHalf(s * (TIERS - 1)) * 0.98 + 0.012,
      a = s * 2 * Math.PI * 4.5,
      bright = on && Math.sin(t * 3 - i * 0.45) > -0.35;
    (bright ? g : m)(
      Math.cos(a) * r,
      Math.sin(a) * r,
      z,
      0.011,
      0.011,
      0.02,
      BULBS[i % 4],
    );
  }
}
// A karácsonyfa csúcsán forgó „one” érme helye (télen), egyébként null.
export function treeTopBadge() {
  if (!winterOn() || !isNewTown()) return null;
  const p = WINTER_PROPS.find((q) => q.type == "xmastree");
  if (!p) return null;
  return {
    x: p.x,
    y: p.y,
    h: groundH(p.x, p.y) + TREE_TOP,
    lift: 0.1,
    s: 0.75,
  };
}
// Faházas árus: pult dél felé (helyi −v), hátsó és oldalfal, havas tető,
// piros–fehér csíkos előtető, felirat; forralt boros fazék gőzzel vagy
// kürtőskalácsok a parázs fölött.
function stall(m, p) {
  const [hu, hv] = PROP_FOOTPRINT.stall,
    g = glowAt(p.x, p.y, p.a),
    on = lit(),
    t = (G.last || 0) / 1000;
  m(0, 0, 0, hu, hv, 0.02, 0x8a6a4a);
  m(0, hv - 0.015, 0, hu, 0.015, 0.42, WOOD);
  for (const s of [-1, 1]) m(s * (hu - 0.012), 0, 0, 0.012, hv, 0.42, WOOD);
  m(0, -hv + 0.04, 0, hu - 0.02, 0.035, 0.17, 0x7a5232);
  m(0, -hv + 0.04, 0.17, hu, 0.05, 0.012, 0xc8a272);
  m(0, 0, 0.42, hu + 0.04, hv + 0.05, 0.035, 0x6b4a2e);
  m(0, 0, 0.455, hu + 0.04, hv + 0.05, 0.02, ROOF_SNOW[0]);
  for (let k = 0; k < 6; k++)
    m(-hu + 0.05 + k * 0.1, -hv - 0.04, 0.36, 0.05, 0.05, 0.012, AWNING[k % 2]);
  m(0, -hv - 0.02, 0.48, 0.2, 0.008, 0.06, 0x3a2618);
  // égősor az előtető peremén
  for (let k = 0; k < 7; k++)
    (on ? g : m)(
      -hu + 0.03 + k * 0.09,
      -hv - 0.09,
      0.355,
      0.006,
      0.006,
      0.01,
      BULBS[k % 4],
    );
  if (p.goods == "wine") {
    m(0.12, -hv + 0.05, 0.18, 0.045, 0.045, 0.06, 0x8c2b2b);
    m(0.12, -hv + 0.05, 0.24, 0.048, 0.048, 0.006, 0x3a3a3a);
    for (let k = 0; k < 3; k++) {
      const f = (t * 0.4 + k / 3) % 1;
      m(
        0.12 + Math.sin(t + k * 2) * 0.01,
        -hv + 0.05,
        0.25 + f * 0.12,
        0.012 * (1 - f) + 0.004,
        0.012 * (1 - f) + 0.004,
        0.012,
        0xf2f2f2,
      );
    }
    for (let k = 0; k < 3; k++)
      m(
        -0.18 + k * 0.06,
        -hv + 0.03,
        0.182,
        0.012,
        0.012,
        0.022,
        [0xd23a3a, 0xf4f4ef, 0x2f6b3a][k],
      );
  } else {
    (on ? g : m)(0.1, -hv + 0.06, 0.182, 0.06, 0.03, 0.006, 0xff7a2a);
    for (let k = 0; k < 3; k++)
      m(0.06 + k * 0.04, -hv + 0.06, 0.2, 0.012, 0.04, 0.012, 0xc9873e);
    for (let k = 0; k < 2; k++)
      m(-0.16 + k * 0.06, -hv + 0.04, 0.182, 0.014, 0.014, 0.05, 0xb5742f);
  }
  if (G.me && G.project && Math.hypot(G.me.x - p.x, G.me.y - p.y) < STALL_LABEL)
    tag(p, groundH(p.x, p.y) + 0.62, STALL_TEXT[p.goods], "#8c2b2b", true);
}
// Téli szökőkút: víz helyett hóval teli medence, havas perem, égősor a
// peremen, a felső medencén és az oszlop körül, a csúcson masnis fenyőcsokor.
const STONE = 0xc9c2b4,
  BOW = 0xc8202a;
function winterFountain(m, p) {
  const g = glowAt(p.x, p.y, p.a),
    on = lit(),
    t = (G.last || 0) / 1000,
    bulb = (u, v, z, k) =>
      (on && Math.sin(t * 1.6 + k * 1.3) > -0.7 ? g : m)(
        u,
        v,
        z,
        0.011,
        0.011,
        0.02,
        BULBS[k % 4],
      );
  for (let k = 0; k < 8; k++) {
    const seg = modelAt(p.x, p.y, (k * Math.PI) / 4);
    seg(0.56, 0, 0, 0.05, 0.235, 0.14, STONE);
    seg(0.56, 0, 0.14, 0.045, 0.23, 0.018, ROOF_SNOW[0]);
  }
  // hóval teli medence (a nyári víz helyén, kerek lap keskeny sávokból)
  for (let yc = -0.535; yc < 0.56; yc += 0.05)
    m(0, yc, 0.01, Math.sqrt(0.56 ** 2 - yc ** 2), 0.025, 0.075, ROOF_SNOW[0]);
  m(0, 0, 0, 0.09, 0.09, 0.32, STONE);
  for (const r of [0, Math.PI / 4]) {
    modelAt(p.x, p.y, r)(0, 0, 0.3, 0.2, 0.2, 0.04, STONE);
    modelAt(p.x, p.y, r)(0, 0, 0.34, 0.185, 0.185, 0.015, ROOF_SNOW[1]);
  }
  m(0, 0, 0.34, 0.05, 0.05, 0.12, STONE);
  // égősor: a perem körül, a felső medence szélén, az oszlopon spirálban
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 2 * Math.PI;
    bulb(Math.cos(a) * 0.61, Math.sin(a) * 0.61, 0.13, k);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * 2 * Math.PI + 0.2;
    bulb(Math.cos(a) * 0.205, Math.sin(a) * 0.205, 0.31, k + 1);
  }
  for (let k = 0; k < 6; k++) {
    const a = k * 1.9;
    bulb(Math.cos(a) * 0.095, Math.sin(a) * 0.095, 0.05 + k * 0.042, k + 2);
  }
  // fenyőcsokor a csúcson, elöl piros masni, két aranygömb
  m(0, 0, 0.46, 0.075, 0.075, 0.05, PINE[0]);
  m(0, 0, 0.5, 0.06, 0.06, 0.05, PINE[1]);
  m(0, 0, 0.55, 0.035, 0.035, 0.05, PINE[0]);
  m(0, 0, 0.6, 0.015, 0.015, 0.03, PINE[1]);
  for (const s of [-1, 1]) {
    m(s * 0.028, -0.078, 0.475, 0.022, 0.008, 0.02, BOW);
    m(s * 0.016, -0.078, 0.43, 0.008, 0.008, 0.04, BOW);
    m(s * 0.05, 0.03 * s, 0.5, 0.012, 0.012, 0.022, 0xe2b53c);
  }
  m(0, -0.08, 0.475, 0.01, 0.01, 0.02, BOW);
}
const models = {
  xmastree,
  stall,
  plaza(m, p) {
    const [hu, hv] = PROP_FOOTPRINT.plaza;
    m(0, 0, -0.009, hu, hv, 0.011, 0xd9d1c0);
    for (let u = -hu + 0.6; u < hu; u += 0.6)
      m(u, 0, 0.0015, 0.008, hv, 0.001, 0xc4bba9);
    for (const v of [-0.6, 0, 0.6]) m(0, v, 0.0015, hu, 0.008, 0.001, 0xc4bba9);
    for (const [u, v] of [
      [-3.4, -1.05],
      [-3.4, 1.05],
      [-1.5, -1.05],
      [1.3, -1.05],
    ]) {
      m(u, v, 0, 0.012, 0.012, 0.42, 0x3a3f45);
      m(u, v, 0.42, 0.03, 0.03, 0.04, 0xfff2c0);
    }
    for (const [u, v, k] of [
      [-2.0, 0.85, 0],
      [0.5, 0.9, 1],
    ]) {
      const c = Math.cos(p.a),
        s = Math.sin(p.a);
      garden(p.x + u * c - v * s, p.y + u * s + v * c, 0.75, 4 + k);
    }
  },
  church(m, p) {
    const white = 0xf3ede0,
      roof = 0x8c3b2f,
      gold = 0xd9b44a;
    m(0, 0.15, 0, 0.55, 0.85, 0.06, 0xbab3a6);
    m(0, 0.15, 0, 0.5, 0.8, 0.85, white);
    for (const v of [-0.35, 0.15, 0.65])
      for (const s of [-1, 1]) m(s * 0.54, v, 0, 0.04, 0.06, 0.6, 0xd9d1c1);
    for (const v of [-0.1, 0.4])
      for (const s of [-1, 1])
        m(s * 0.505, v, 0.25, 0.006, 0.07, 0.4, 0x6f8fb8);
    for (let j = 0; j < 8; j++)
      m(
        0,
        0.15,
        0.85 + j * 0.06,
        0.56 - j * 0.07,
        0.84,
        0.06,
        roofTint(roof + (j % 2) * 0x0a0503, j % 2),
      );
    m(0, 0.99, 0, 0.32, 0.06, 0.7, 0xefe8da);
    // Torony a bejárattal, órával, harangablakokkal és rézsisakkal.
    m(0, -0.78, 0, 0.26, 0.26, 1.9, 0xf6f0e4);
    m(0, -1.043, 0, 0.11, 0.006, 0.32, 0x6b4430);
    churchClock(m, p);
    m(0, -1.042, 1.58, 0.07, 0.006, 0.18, 0x2f2f35);
    for (const s of [-1, 1])
      m(s * 0.262, -0.78, 1.58, 0.006, 0.07, 0.18, 0x2f2f35);
    for (let j = 0; j < 7; j++) {
      const w = 0.27 - j * 0.038;
      m(0, -0.78, 1.9 + j * 0.1, w, w, 0.1, 0x4f8a80 + (j % 2) * 0x050805);
    }
    m(0, -0.78, 2.6, 0.012, 0.012, 0.22, gold);
    m(0, -0.78, 2.74, 0.06, 0.012, 0.014, gold);
  },
  fountain(m, p) {
    if (winterOn()) return winterFountain(m, p);
    const stone = 0xc9c2b4;
    for (let k = 0; k < 8; k++)
      modelAt(p.x, p.y, (k * Math.PI) / 4)(
        0.56,
        0,
        0,
        0.05,
        0.235,
        0.14,
        stone,
      );
    // a víz kerek lap a medencében (keskeny sávokból, a szélük a perem alá
    // ér; két elforgatott négyzet nyolcágú csillagként nem töltötte ki)
    for (let yc = -0.535; yc < 0.56; yc += 0.05)
      m(0, yc, 0.01, Math.sqrt(0.56 ** 2 - yc ** 2), 0.025, 0.09, 0x5aaed0);
    m(0, 0, 0, 0.09, 0.09, 0.32, stone);
    for (const r of [0, Math.PI / 4])
      modelAt(p.x, p.y, r)(0, 0, 0.3, 0.2, 0.2, 0.04, stone);
    m(0, 0, 0.34, 0.05, 0.05, 0.12, stone);
    m(0, 0, 0.46, 0.02, 0.02, 0.16, 0xbfe6f5);
    for (let k = 0; k < 4; k++)
      modelAt(p.x, p.y, (k * Math.PI) / 2 + Math.PI / 4)(
        0.21,
        0,
        0.12,
        0.012,
        0.03,
        0.2,
        0xa9dbef,
      );
  },
  bench(m) {
    const wood = 0x9a6a3c,
      metal = 0x3d4248;
    m(0, 0, 0.075, 0.25, 0.07, 0.02, wood);
    m(0, 0.085, 0.1, 0.25, 0.012, 0.08, wood);
    for (const s of [-1, 1]) m(s * 0.22, 0.01, 0, 0.015, 0.08, 0.12, metal);
  },
  // A parkoló autó térbeli test (cars.js), itt nincs dobozos rajza.
  car() {},
  parking(m) {
    const [hu, hv] = PROP_FOOTPRINT.parking;
    m(0, 0, -0.009, hu, hv, 0.01, 0x5f6873);
    // valós méretű helyek (2,7 × 5 m): két sor, köztük a forgalmi sáv
    for (let k = 1; k * 0.5 < 2 * hu; k++)
      for (const v of [-0.9, 0.9])
        m(-hu + 0.5 * k, v, 0.001, 0.012, 0.45, 0.002, 0xf2f2f2);
    m(2.15, 1.25, 0, 0.015, 0.015, 0.45, 0x777b80);
    m(2.15, 1.25, 0.38, 0.01, 0.09, 0.09, 0x2f6db5);
  },
  mall(m) {
    const [hu, hv] = PROP_FOOTPRINT.mall,
      L = hu - 0.1,
      D = hv - 0.1;
    m(0, 0, 0, L, D, 1.0, 0xe9e3d7);
    m(0, D + 0.006, 0.05, L - 0.3, 0.006, 0.55, 0x7fb6cc);
    for (let u = -3; u <= 3 + 1e-9; u += 0.6)
      m(u, D + 0.012, 0.05, 0.025, 0.006, 0.55, 0xdcd6ca);
    m(0, D + 0.01, 0.72, 2.0, 0.012, 0.16, 0xc84b31);
    for (const u of [-0.6, 0, 0.6])
      m(u, D + 0.024, 0.76, 0.22, 0.004, 0.08, 0xffffff);
    m(0, D + 0.05, 0.62, 0.8, 0.05, 0.04, 0x4a4f57);
    m(0, D + 0.012, 0, 0.35, 0.006, 0.45, 0x3f6f84);
    for (const s of [-1, 1])
      m(s * (L - 0.05), D + 0.012, 0, 0.08, 0.012, 1.0, 0xd8d2c6);
    m(0, 0, 1.0, L + 0.05, D + 0.05, 0.05, 0xcfc8bb);
    for (const u of [-2, -0.6, 1.2])
      m(u, -0.3, 1.05, 0.25, 0.18, 0.15, 0xa9adb1);
    m(2.4, -(D + 0.03), 0, 0.5, 0.03, 0.4, 0x8b8f94);
  },
  playground(m, p) {
    drawPlayground(m, p, ...PROP_FOOTPRINT.playground);
  },
};
// A díszletek a kamera közelében (FPS-ben a nagyok a messzi sugárig), a
// takarásban részt véve. A talajszintű
// burkolat (tér, parkoló) nem válik áttetszővé.
export function drawProps(near, blocks = () => false) {
  const list = winterOn() ? [...LAYOUT.props, ...WINTER_PROPS] : LAYOUT.props;
  list.forEach((p, i) => {
    const [hu, hv] = PROP_FOOTPRINT[p.type],
      h = propHeight[p.type];
    if (!near(p.x, p.y, Math.max(hu, hv) + h, h > 0.3 ? FAR : undefined))
      return;
    G.lift = groundH(p.x, p.y);
    G.fading =
      p.type != "plaza" &&
      p.type != "parking" &&
      blocks([p.x, p.y, p.a, hu, hv], h);
    models[p.type](modelAt(p.x, p.y, p.a), p, i);
    G.fading = false;
  });
  G.lift = 0;
}
