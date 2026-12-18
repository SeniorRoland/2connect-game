import { G } from "./state.js";
import { roadHalf, roads, shoulderHalf, solidDistance } from "./town.js";
import { canMove, groundH, isNewTown, rampAt } from "./terrain.js";
import { LEVEL_H } from "./layout.js";
import { cos, dist, sin } from "./runtime.js";
import { modelAt } from "./scenery.js";

G.people = [];
G.populationMap = undefined;
export function sidewalkPoint(road, t, side) {
  let position = t * (road.length - 1),
    index = Math.min(road.length - 2, Math.floor(position)),
    f = position - index,
    [ax, ay] = road[index],
    [bx, by] = road[index + 1],
    dx = bx - ax,
    dy = by - ay,
    length = Math.hypot(dx, dy),
    offset = ((roadHalf + shoulderHalf) / 2) * side;
  return {
    x: ax + dx * f - (dy / length) * offset,
    y: ay + dy * f + (dx / length) * offset,
    heading: Math.atan2(dy, dx),
  };
}
// Szabad-e a pont a járókelőnek (állatnak): más szereplőtől, fától,
// csomóponttól, épülettől távol, és az előző helyéről támfal nélkül elérhető.
// Lépcsőre nem lép (az nem járda); rámpán átmegy.
export function clearPath(p, self) {
  return (
    (!self || canMove(self, p, false)) &&
    !(isNewTown() && rampAt(p.x, p.y)?.stairs) &&
    solidDistance(p.x, p.y) > 0.08 &&
    dist(p, G.van) > 0.58 &&
    dist(p, G.me) > (G.ride ? 0.58 : 0.29) &&
    !G.people.some((o) => o !== self && dist(o, p) < 0.36) &&
    !G.g.trees.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 0.43) &&
    !G.g.nodes.some((n) =>
      "HK".includes(n.t)
        ? Math.abs(n.x - p.x) < 0.55 && Math.abs(n.y - p.y) < 0.55
        : dist(n, p) < 0.29,
    )
  );
}
export function walk(dt) {
  if (G.populationMap !== G.g) {
    G.populationMap = G.g;
    G.people = [];
    for (let i = 0; i < 6; i++) {
      let o = {
        road: i,
        side: i % 2 ? -1 : 1,
        dir: i % 2 ? -1 : 1,
        kind: [0, 1, 0, 2, 0, 0][i],
        speed: [0.21, 0.26, 0.18, 0.29, 0.22, 0.19][i],
        pause: 0,
      };
      for (let t of [0.35, 0.45, 0.55, 0.65, 0.25, 0.75]) {
        o.t = t;
        Object.assign(o, sidewalkPoint(roads()[o.road], t, o.side));
        if (clearPath(o, o)) {
          G.people.push(o);
          break;
        }
      }
    }
  }
  if (G.view != "play") return;
  for (let o of G.people) {
    o.moving = false;
    if ((o.pause -= dt) > 0) continue;
    let road = roads()[o.road],
      length = road.reduce(
        (sum, p, i) =>
          i
            ? sum + Math.hypot(p[0] - road[i - 1][0], p[1] - road[i - 1][1])
            : 0,
        0,
      ),
      t = o.t + (o.dir * dt * o.speed) / length,
      p = sidewalkPoint(road, Math.max(0, Math.min(1, t)), o.side);
    if (t < 0.08 || t > 0.92 || !clearPath(p, o)) {
      o.dir *= -1;
      o.pause = 0.65 + Math.random() * 1.5;
    } else {
      Object.assign(o, p, { t });
      o.moving = true;
    }
  }
}
export function life(t) {
  for (let [i, o] of G.people.entries()) {
    let { x, y, kind } = o,
      m = modelAt(x, y, (o.heading || 0) + (o.dir < 0 ? Math.PI : 0)),
      step = o.moving ? 0.03 * sin(t * 7 + i) : 0;
    G.lift = groundH(x, y);
    let k = kind == 1 ? 0xdf8734 : 0x935335;
    m(0, 0, 0.005, 0.111, 0.063, 0.003, 0x4b6068);
    if (!kind) {
      if (!G.figuresFailed) continue;
      let shirt = [0xd84350, 0x697ada, 0xffb536, 0x07a695][i % 4],
        skin = [0xf4bf91, 0xc98d68, 0x9c6a4d, 0xe7b08c][i % 4],
        hair = [0x543b32, 0x292c33, 0x71533c, 0x342b28][i % 4];
      for (let s of [-1, 1]) {
        m(step * s, 0.031 * s, 0.01, 0.024, 0.024, 0.118, 0x314769);
        m(step * s + 0.018, 0.031 * s, 0.006, 0.037, 0.026, 0.022, 0x202c38);
        m(-step * s, 0.069 * s, 0.17, 0.022, 0.02, 0.075, shirt);
        m(-step * s, 0.069 * s, 0.13, 0.018, 0.017, 0.045, skin);
        m(0.042, s * 0.021, 0.285, 0.004, 0.006, 0.009, 0x202a30);
      }
      m(0, 0, 0.127, 0.046, 0.057, 0.118, shirt);
      m(0, 0, 0.22, 0.02, 0.022, 0.03, skin);
      m(0, 0, 0.244, 0.041, 0.046, 0.081, skin);
      m(-0.006, 0, 0.309, 0.047, 0.05, 0.035, hair);
      m(-0.039, 0, 0.27, 0.008, 0.046, 0.043, hair);
      m(0.046, 0, 0.262, 0.008, 0.015, 0.009, 0xa26452);
    } else {
      let h = kind == 1 ? 0.064 : 0.093;
      for (let s of [-1, 1])
        for (let q of [-1, 1])
          m(
            q * (h * 0.77 + s * step * 0.45),
            s * 0.03,
            0.009,
            0.014,
            0.012,
            h,
            k,
          );
      m(0, 0, h, h * 1.17, 0.045, 0.067, k);
      m(
        -0.025,
        0,
        h + 0.008,
        h * 0.45,
        0.048,
        0.022,
        kind == 1 ? 0xf3bd7a : 0xb99d81,
      );
      m(h, 0, h + 0.04, 0.044, 0.045, 0.077, k);
      for (let s of [-1, 1]) {
        m(h, s * 0.031, h + 0.11, 0.017, 0.013, 0.028, 0x50342b);
        m(h + 0.045, s * 0.023, h + 0.081, 0.005, 0.007, 0.009, 0x201e23);
      }
      m(h + 0.055, 0, h + 0.045, 0.023, 0.024, 0.027, 0xffdfbf);
      m(h + 0.078, 0, h + 0.06, 0.008, 0.012, 0.01, 0x292529);
      m(
        -h * 1.22,
        0.025 * sin(t * 6),
        h + 0.04,
        0.015,
        0.014,
        kind == 1 ? 0.103 : 0.062,
        k,
      );
    }
  }
  // A madarak a főtér (1-es szint) fölött köröznek.
  G.lift = isNewTown() ? LEVEL_H : 0;
  for (let i = 0; i < 3; i++) {
    let a = t * 0.25 + i * 2.39,
      m = modelAt(3.9 * cos(a), 3.7 * sin(a), a + Math.PI / 2),
      h = 1.27 + 0.18 * sin(a * 3);
    m(0, 0, h, 0.067, 0.028, 0.045, 0xfff8df);
    m(0.07, 0, h + 0.02, 0.024, 0.023, 0.04, 0x284456);
    for (let s of [-1, 1]) {
      m(0, s * 0.06, h + 0.025, 0.031, 0.039, 0.025, 0xe7f4ff);
      m(
        0,
        s * 0.113,
        h + 0.028 + 0.04 * sin(t * 10 + i),
        0.026,
        0.03,
        0.028,
        0x385170,
      );
    }
  }
  G.lift = 0;
}
