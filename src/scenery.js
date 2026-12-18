import { G } from "./state.js";
import { lotFacing, roadDistance, roads, shoulderHalf } from "./town.js";
import { BUILD_SCALE, LAYOUT, PROP_FOOTPRINT } from "./layout.js";
import { isNewTown, rampAt, wallSegments } from "./terrain.js";
import { apartmentCount, houseFloors } from "./network.js";
import { cos, sin } from "./runtime.js";
import { cube } from "./renderer.js";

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
// Családi ház vagy kisebb társasház. Az új településen a telek iránya szerint
// (ajtóval az út felé) és BUILD_SCALE-szer nagyobban.
export function cottage(n) {
  let { x, y } = n,
    i = +n.id.slice(1),
    onLot = isNewTown() && n.lot != null,
    base = modelAt(x, y, onLot ? lotFacing(n.lot) : ((i % 4) * Math.PI) / 2),
    size = (n.houseSize || 1) * (onLot ? BUILD_SCALE : 1),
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
    m(0, 0, height, 0.4, 0.38, 0.06, tile);
    m(0.365, 0, 0, 0.015, 0.075, 0.27, 0x704734);
    return;
  }
  m(0.045, 0.045, -0.009, 0.39, 0.36, 0.006, 0x699653);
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
        tile + (j % 2) * 0x090503,
      );
  }
  m(0, 0, 0.75, 0.4, 0.035, 0.038, tile);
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
        rampAt(x, y) ||
        rampAt(x + 0.15, y) ||
        rampAt(x - 0.15, y) ||
        rampAt(x, y + 0.15) ||
        rampAt(x, y - 0.15) ||
        walls.some((w) => roadDistance(x, y, w) < 0.18) ||
        G.g.trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 0.24) ||
        LAYOUT.lots.some((l, i) =>
          inBox(
            x,
            y,
            l.x,
            l.y,
            l.kind == "panel" ? lotFacing(i) : 0,
            l.kind == "house"
              ? [0.45, 0.45]
              : l.kind == "flat"
                ? [0.5, 0.5]
                : [0.85, 2.45],
          ),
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
