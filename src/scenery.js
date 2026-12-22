import { G } from "./state.js";
import {
  GIANT,
  LEAFY,
  lotFacing,
  PINE,
  roadDistance,
  roads,
  shoulderHalf,
  SMALL_PINE,
} from "./town.js";
import {
  BUILDING_FOOTPRINT,
  LAYOUT,
  loopDistance,
  PATH_HALF,
  PROP_FOOTPRINT,
} from "./layout.js";
import { isNewTown, rampAt, wallSegments } from "./terrain.js";
import { apartmentCount, houseFloors } from "./network.js";
import { cos, sin } from "./runtime.js";
import { cube } from "./renderer.js";
import { roofTint, snowTint, winterOn } from "./winter.js";

// Fa fajta szerint (town.js: LEAFY, SMALL_PINE, PINE, GIANT). Fajta nélkül
// (régi mentés, klasszikus pálya) a régi rajz (garden) változatlan. A távoli
// fa (far) kevés kockából áll, hogy a kockakeret ne teljen be.
const SNOW = 0xf4f8fb;
const PINES = {
  [SMALL_PINE]: { h: 0.75, r: 2, tiers: 4, vox: 0.06 },
  [PINE]: { h: 1.15, r: 3, tiers: 5, vox: 0.065 },
  [GIANT]: { h: 3.4, r: 6, tiers: 9, vox: 0.105 },
};
const hash = (a, b, c = 0) =>
  (((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0) % 997;
export function treeHeight(k, kind) {
  if (kind == null) return 0.85 * k;
  if (kind == LEAFY) return 0.95 * k;
  return PINES[kind].h * k;
}
export function tree(x, y, k, index, kind, far = false) {
  if (kind == null) return garden(x, y, k, index);
  if (kind == LEAFY) return leafy(x, y, k, index, far);
  pine(x, y, k, index, PINES[kind], far);
}
function pine(x, y, k, index, { h, r, tiers, vox }, far) {
  const H = h * k,
    trunk = H * 0.18,
    step = (H - trunk) / (tiers + 0.6),
    winter = winterOn(),
    greens = [0x17594a, 0x1f6b52, 0x2d7f5c];
  cube(x, y, 0, vox * 0.5, vox * 0.5, trunk + step, 0x6b4428);
  if (r >= 6) {
    // gyökérfők az óriás tövénél
    for (let j = 0; j < 4; j++) {
      const a = j * 1.571 + 0.4;
      cube(
        x + vox * cos(a),
        y + vox * sin(a),
        0,
        vox * 0.35,
        vox * 0.35,
        vox * 0.6,
        0x5a3a22,
        a,
      );
    }
  }
  for (let t = 0; t < tiers; t++) {
    const z = trunk + t * step,
      R = Math.max(0.6, r * (1 - t / tiers) + 0.4);
    if (far) {
      cube(x, y, z, R * vox, R * vox, step * 1.25, greens[t % 2], Math.PI / 4);
      if (winter)
        cube(
          x,
          y,
          z + step * 1.25,
          R * vox * 0.55,
          R * vox * 0.55,
          step * 0.12,
          SNOW,
          Math.PI / 4,
        );
      continue;
    }
    const n = Math.ceil(R);
    for (let u = -n; u <= n; u++)
      for (let v = -n; v <= n; v++) {
        const d = Math.hypot(u, v);
        if (d > R + 0.01) continue;
        const e = hash(u + 50, v + 50, index * 16 + t);
        if (d > R - 1 && e % 5 == 0) continue; // tépett szél
        const droop = (d / R) * step * 0.45,
          height = step * (1.35 - (d / R) * 0.6),
          zz = z + step * 0.25 - droop;
        cube(
          x + u * vox,
          y + v * vox,
          zz,
          vox * 0.52,
          vox * 0.52,
          height,
          greens[(e + t) % 3],
        );
        if (winter && d > R - 1.6 && e % 3 == 0)
          cube(
            x + u * vox,
            y + v * vox,
            zz + height,
            vox * 0.5,
            vox * 0.5,
            step * 0.12,
            SNOW,
          );
      }
  }
  // csúcs
  cube(
    x,
    y,
    trunk + tiers * step + step * 0.2,
    vox * 0.3,
    vox * 0.3,
    step * 0.45,
    winter ? SNOW : greens[2],
  );
}
function leafy(x, y, k, index, far) {
  const winter = winterOn(),
    leaf = [0x398450, 0x569b40, 0x6f9f3a, 0xc98b34, 0x329265][index % 5],
    bark = 0x795133,
    vox = 0.072,
    base = 0.3 * k,
    layer = 0.11 * k;
  if (far) {
    cube(x, y, 0, 0.035, 0.035, base + layer, bark);
    cube(x, y, base, 0.17, 0.17, layer * 2.2, leaf, index * 0.7);
    cube(
      x,
      y,
      base + layer * 2.2,
      0.12,
      0.12,
      layer * 1.6,
      leaf + 0x080801,
      index * 0.7 + 0.4,
    );
    if (winter)
      cube(
        x,
        y,
        base + layer * 3.8,
        0.09,
        0.09,
        0.012,
        SNOW,
        index * 0.7 + 0.4,
      );
    return;
  }
  cube(x, y, -0.009, 0.19, 0.19, 0.004, winter ? SNOW : 0x6da356);
  // törzs: lent vastagabb, gyökérfőkkel; két ágcsonk a korona alatt
  cube(x, y, 0, 0.045, 0.045, base * 0.45, bark);
  cube(x, y, base * 0.45, 0.034, 0.034, base * 0.75 + layer, 0x6f4a2e);
  for (let j = 0; j < 4; j++) {
    const a = j * 1.571 + index;
    cube(x + 0.05 * cos(a), y + 0.05 * sin(a), 0, 0.022, 0.022, 0.03, bark, a);
  }
  for (let j = 0; j < 2; j++) {
    const a = index * 2.1 + j * 3.14;
    cube(
      x + 0.06 * cos(a),
      y + 0.06 * sin(a),
      base * 0.8,
      0.06,
      0.012,
      0.012,
      bark,
      a,
      0,
      -0.5,
    );
  }
  const profile = [1.4, 2.2, 2.6, 2.6, 2.2, 1.3];
  profile.forEach((R, l) => {
    const n = Math.ceil(R);
    for (let u = -n; u <= n; u++)
      for (let v = -n; v <= n; v++) {
        const d = Math.hypot(u, v);
        if (d > R) continue;
        const e = hash(u + 50, v + 50, index * 8 + l);
        if (e % 7 == 0) continue; // hézag a lombban
        const shade = l < 2 ? 0 : l > 3 ? 2 : 1,
          col = leaf + shade * 0x080801 + (e % 4 == 0 ? 0x0a0a02 : 0);
        cube(
          x + u * vox,
          y + v * vox,
          base + l * layer,
          vox * 0.53,
          vox * 0.53,
          layer * 1.1,
          col,
        );
        if (winter && (l == profile.length - 1 || d > R - 1) && e % 4 == 1)
          cube(
            x + u * vox,
            y + v * vox,
            base + l * layer + layer * 1.1,
            vox * 0.5,
            vox * 0.5,
            0.012,
            SNOW,
          );
      }
  });
  if (winter) return;
  for (let j = 0; j < 7; j++) {
    let a = j * 1.93,
      X = x + 0.16 * cos(a),
      Y = y + 0.16 * sin(a);
    cube(X, Y, 0, 0.034, 0.024, 0.046, 0x488b37);
    cube(
      X,
      Y,
      0.045,
      0.022,
      0.021,
      0.028,
      [0xffd553, 0xff816f, 0xfff3cf][j % 3],
    );
  }
}
export function garden(x, y, k, index) {
  let pine = index % 3 == 0,
    leaf = [0x398450, 0x569b40, 0x92b936, 0xe29b37, 0x329265][index % 5];
  cube(x, y, -0.009, 0.19, 0.19, 0.004, 0x6da356);
  cube(x, y, 0, 0.035, 0.035, 0.58 * k, 0x795133);
  for (let layer = 0; layer < 5; layer++) {
    let radius = pine ? [2, 2, 1, 1, 0][layer] : [1, 2, 2, 2, 1][layer];
    for (let u = -radius; u <= radius; u++)
      for (let v = -radius; v <= radius; v++) {
        if (Math.abs(u) + Math.abs(v) > radius + 1) continue;
        if ((u * 7 + v * 11 + layer * 13 + index * 3 + 100) % 7 == 0) continue;
        let shade = Math.abs(u * 3 + v * 5 + layer + index) % 3;
        cube(
          x + u * 0.075,
          y + v * 0.075,
          (0.32 + layer * 0.105) * k,
          0.039,
          0.039,
          0.12 * k,
          pine
            ? [0x196351, 0x25765a, 0x398d62][shade]
            : leaf + shade * 0x080801,
        );
      }
  }
  for (let j = 0; j < 7; j++) {
    let a = j * 1.93,
      X = x + 0.16 * cos(a),
      Y = y + 0.16 * sin(a);
    cube(X, Y, 0, 0.034, 0.024, 0.046, 0x488b37);
    cube(
      X,
      Y,
      0.045,
      0.022,
      0.021,
      0.028,
      [0xffd553, 0xff816f, 0xfff3cf][j % 3],
    );
  }
}
export function cottage(n) {
  let { x, y } = n,
    i = +n.id.slice(1),
    base = modelAt(x, y, ((i % 4) * Math.PI) / 2),
    size = n.houseSize || 1,
    m = (u, v, h, w, d, l, k) =>
      base(
        u * size * (apartmentCount(n) > 1 ? 0.68 : 0.54),
        v * size * (apartmentCount(n) > 1 ? 0.62 : 0.54),
        h * size,
        w * size * (apartmentCount(n) > 1 ? 0.68 : 0.54),
        d * size * (apartmentCount(n) > 1 ? 0.62 : 0.54),
        l * size,
        k,
      ),
    tile = parseInt(n.roof.slice(1), 16);
  if ((n.apartments || 1) > 1) {
    let floors = houseFloors(n),
      height = floors * 0.36;
    m(0, 0, 0, 0.36, 0.34, height, 0xe7d2ab);
    for (let floor = 0; floor < floors; floor++) {
      m(0, 0, 0.36 + floor * 0.36, 0.38, 0.36, 0.025, 0xc3b29a);
      for (let side of [-1, 1])
        for (let col of [-1, 1]) {
          m(
            col * 0.19,
            side * 0.345,
            0.09 + floor * 0.36,
            0.105,
            0.01,
            0.19,
            0xf3f1e8,
          );
          m(
            col * 0.19,
            side * 0.359,
            0.11 + floor * 0.36,
            0.078,
            0.008,
            0.15,
            0x5796ae,
          );
          m(
            col * 0.19,
            side * 0.369,
            0.11 + floor * 0.36,
            0.008,
            0.005,
            0.15,
            0xf3f1e8,
          );
        }
    }
    m(0, 0, height, 0.4, 0.38, 0.06, roofTint(tile));
    m(0.365, 0, 0, 0.015, 0.075, 0.27, 0x704734);
    return;
  }
  m(0.045, 0.045, -0.009, 0.39, 0.36, 0.006, snowTint(0x699653));
  m(0, 0, 0, 0.35, 0.32, 0.07, 0x907f70);
  m(
    0,
    0,
    0.07,
    0.34,
    0.31,
    0.39,
    [0xffe6be, 0xf5c895, 0xfdf6df, 0xbddbd4][i % 4],
  );
  for (let j = 0; j < 9; j++) {
    m(0, 0, 0.455 + 0.032 * j, 0.339, 0.31 - j * 0.034, 0.034, 0xffedcb);
    for (let s of [-1, 1])
      m(
        0,
        s * (0.344 - j * 0.041),
        0.452 + j * 0.034,
        0.388,
        0.031,
        0.047,
        roofTint(tile + (j % 2) * 0x090503, j % 2),
      );
  }
  m(0, 0, 0.75, 0.4, 0.035, 0.038, roofTint(tile));
  m(0.21, 0.105, 0.62, 0.045, 0.05, 0.22, 0xae6147);
  m(0.21, 0.105, 0.83, 0.056, 0.06, 0.035, 0x554e50);
  for (let s of [-1, 1]) {
    for (let j of [-1, 1]) {
      m(j * 0.167, s * 0.319, 0.135, 0.093, 0.014, 0.203, 0xfffaf0);
      for (let f of [-1, 1])
        m(
          j * 0.167 + f * 0.039,
          s * 0.335,
          0.155,
          0.033,
          0.007,
          0.16,
          0x5796ae,
        );
      m(j * 0.167, s * 0.35, 0.129, 0.11, 0.031, 0.023, 0x754533);
    }
    m(s * 0.347, 0, 0.052, 0.016, 0.083, 0.29, 0x704734);
    m(s * 0.365, 0, 0.205, 0.007, 0.054, 0.096, 0x88c3d5);
    m(s * 0.38, 0, 0.015, 0.048, 0.118, 0.043, 0xc3b9ab);
    m(s * 0.38, 0, 0.35, 0.075, 0.126, 0.03, tile);
    m(s * 0.35, 0, 0.496, 0.014, 0.052, 0.084, 0x3e6475);
  }
}
G.grassMap = undefined;
G.grassLayout = [];
export function grassPoints() {
  if (G.grassMap === G.g) return G.grassLayout;
  G.grassMap = G.g;
  G.grassLayout = [];
  if (isNewTown()) return (G.grassLayout = newTownGrass());
  for (let ix = -9; ix <= 9; ix++)
    for (let iy = -9; iy <= 9; iy++) {
      let x = ix * 0.6 + Math.sin(ix * 31 + iy * 17) * 0.12,
        y = iy * 0.6 + Math.sin(ix * 13 - iy * 29) * 0.12;
      if (
        roads().some((road) => roadDistance(x, y, road) < shoulderHalf + 0.04)
      )
        continue;
      if (G.g.trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 0.24))
        continue;
      if (
        G.g.nodes.some((n) => {
          let dx = x - n.x,
            dy = y - n.y;
          if (n.t == "H") {
            let a = ((+n.id.slice(1) % 4) * Math.PI) / 2,
              u = dx * Math.cos(a) + dy * Math.sin(a),
              v = -dx * Math.sin(a) + dy * Math.cos(a);
            return (
              (Math.abs(u) < 0.38 && Math.abs(v) < 0.35) ||
              (Math.abs(u) < 1.05 && Math.abs(v) < 0.16)
            );
          }
          return Math.hypot(dx, dy) < (n.t == "K" ? 0.5 : 0.22);
        })
      )
        continue;
      G.grassLayout.push([x, y, Math.abs(ix * 17 + iy * 29) % 3]);
    }
  return G.grassLayout;
}
// A pont a forgatott téglalapon belül van-e (félméretek a saját tengelyek mentén).
function inBox(x, y, cx, cy, a, [hu, hv], grow = 0) {
  let dx = x - cx,
    dy = y - cy;
  return (
    Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) < hu + grow &&
    Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < hv + grow
  );
}
// Az új településen a fű a teljes pályán nő, de nem úton, rámpán, lépcsőn,
// támfal tövében, épületben, burkolaton vagy díszletben.
function newTownGrass() {
  let out = [],
    walls = wallSegments().map(([x0, y0, x1, y1]) => [
      [x0, y0],
      [x1, y1],
    ]);
  for (let ix = -24; ix <= 24; ix++)
    for (let iy = -24; iy <= 24; iy++) {
      let x = ix * 0.6 + Math.sin(ix * 31 + iy * 17) * 0.12,
        y = iy * 0.6 + Math.sin(ix * 13 - iy * 29) * 0.12;
      if (
        roads().some(
          (road) => roadDistance(x, y, road) < shoulderHalf + 0.04,
        ) ||
        loopDistance(x, y) < PATH_HALF + 0.04 ||
        rampAt(x, y) ||
        rampAt(x + 0.15, y) ||
        rampAt(x - 0.15, y) ||
        rampAt(x, y + 0.15) ||
        rampAt(x, y - 0.15) ||
        walls.some((w) => roadDistance(x, y, w) < 0.18) ||
        G.g.trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 0.24) ||
        LAYOUT.lots.some((l, i) =>
          inBox(x, y, l.x, l.y, lotFacing(i), BUILDING_FOOTPRINT[l.kind], 0.04),
        ) ||
        LAYOUT.props.some((p) =>
          inBox(x, y, p.x, p.y, p.a, PROP_FOOTPRINT[p.type], 0.05),
        ) ||
        G.g.nodes.some(
          (n) =>
            n.t != "H" &&
            Math.hypot(x - n.x, y - n.y) < (n.t == "K" ? 0.5 : 0.22),
        )
      )
        continue;
      out.push([x, y, Math.abs(ix * 17 + iy * 29) % 3]);
    }
  return out;
}
export function grass(x, y, variant) {
  // télen a hó takarja
  if (winterOn()) return;
  let color = [0x589943, 0x68a84e, 0x80b65a][variant];
  cube(x, y, 0, 0.009, 0.009, 0.075, color);
  cube(x + 0.019, y + 0.009, 0, 0.008, 0.008, 0.052, color);
  cube(x - 0.016, y - 0.008, 0, 0.007, 0.007, 0.045, color);
}
export function modelAt(x, y, a) {
  return (u, v, h, w, d, l, k) =>
    cube(
      x + u * cos(a) - v * sin(a),
      y + u * sin(a) + v * cos(a),
      h,
      w,
      d,
      l,
      k,
      a,
    );
}
