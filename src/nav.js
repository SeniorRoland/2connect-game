// Glincs Titkos Akciója: útkeresés és kilátás a településen (mellékhatás nélkül). A gyalogos
// rendőr rácson, a járőrautó az utak pontjain keres utat.
import { G } from "./state.js";
import { LAYOUT, PROP_FOOTPRINT, SLED_HILL, WINTER_PROPS } from "./layout.js";
import { canMove, groundH, isNewTown } from "./terrain.js";
import { mapHalf, roads, solidBoxes, solidDistance } from "./town.js";
import { winterOn } from "./winter.js";

// Kupac (legkisebb kulcs elöl).
function heap() {
  const a = [];
  return {
    get size() {
      return a.length;
    },
    push(key, v) {
      let i = a.push([key, v]) - 1;
      while (i) {
        const p = (i - 1) >> 1;
        if (a[p][0] <= a[i][0]) break;
        [a[p], a[i]] = [a[i], a[p]];
        i = p;
      }
    },
    pop() {
      const top = a[0],
        last = a.pop();
      if (a.length) {
        a[0] = last;
        for (let i = 0; ; ) {
          let c = 2 * i + 1;
          if (c >= a.length) break;
          if (c + 1 < a.length && a[c + 1][0] < a[c][0]) c++;
          if (a[i][0] <= a[c][0]) break;
          [a[c], a[i]] = [a[i], a[c]];
          i = c;
        }
      }
      return top[1];
    },
  };
}
// A* a `next(i)` → [[szomszéd, költség], …] gráfon; pontok sora vagy null.
function search(from, to, next, guess) {
  if (from == to) return [to];
  const cost = new Map([[from, 0]]),
    back = new Map(),
    done = new Set(),
    open = heap();
  open.push(guess(from), from);
  while (open.size) {
    const i = open.pop();
    if (i == to) {
      const path = [to];
      while (path[0] != from) path.unshift(back.get(path[0]));
      return path;
    }
    if (done.has(i)) continue;
    done.add(i);
    for (const [j, step] of next(i)) {
      const c = cost.get(i) + step;
      if (c >= (cost.get(j) ?? Infinity)) continue;
      cost.set(j, c);
      back.set(j, i);
      open.push(c + guess(j), j);
    }
  }
  return null;
}

const CELL = 0.25,
  CLEAR = 0.11;
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
// Járható-e a pont a gyalogos rendőrnek.
export const walkable = (x, y) =>
  Math.max(Math.abs(x), Math.abs(y)) < mapHalf - 0.2 &&
  solidDistance(x, y) > CLEAR &&
  !(G.g.trees || []).some(([tx, ty]) => Math.hypot(tx - x, ty - y) < 0.14) &&
  !G.g.nodes.some(
    (n) => "HK".includes(n.t) && Math.hypot(n.x - x, n.y - y) < 0.44,
  );
// Két közeli pont között nincs támfal.
function level(a, b) {
  for (let k = 1; k <= 4; k++) {
    const at = (f) => ({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
    if (!canMove(at((k - 1) / 4), at(k / 4))) return false;
  }
  return true;
}
// A járható rács; csak a legnagyobb összefüggő része használt, így minden
// pontja minden pontjából elérhető.
export function buildGrid() {
  const size = Math.floor((2 * mapHalf) / CELL),
    free = new Uint8Array(size * size),
    point = (i) => ({
      x: -mapHalf + ((i % size) + 0.5) * CELL,
      y: -mapHalf + (Math.floor(i / size) + 0.5) * CELL,
    });
  for (let i = 0; i < free.length; i++) {
    const p = point(i);
    free[i] = +walkable(p.x, p.y);
  }
  const links = new Array(free.length);
  const next = (i) =>
    (links[i] ??= DIRS.flatMap(([dx, dy]) => {
      const x = (i % size) + dx,
        y = Math.floor(i / size) + dy,
        j = y * size + x;
      if (x < 0 || y < 0 || x >= size || y >= size || !free[j]) return [];
      // sarkon nem vág át
      if (dx && dy && !(free[i + dx] && free[i + dy * size])) return [];
      return level(point(i), point(j)) ? [[j, dx && dy ? 1.414 : 1]] : [];
    }));
  let best = [];
  const seen = new Uint8Array(free.length);
  for (let i = 0; i < free.length; i++) {
    if (!free[i] || seen[i]) continue;
    const part = [i];
    seen[i] = 1;
    for (let k = 0; k < part.length; k++)
      for (const [j] of next(part[k]))
        if (!seen[j]) {
          seen[j] = 1;
          part.push(j);
        }
    if (part.length > best.length) best = part;
  }
  const main = new Set(best);
  // a ponthoz legközelebbi használható cella
  function cellAt(p) {
    const cx = Math.floor((p.x + mapHalf) / CELL),
      cy = Math.floor((p.y + mapHalf) / CELL);
    for (let r = 0; r < size; r++) {
      let found = -1,
        near = Infinity;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) != r) continue;
          const x = cx + dx,
            y = cy + dy,
            i = y * size + x;
          if (x < 0 || y < 0 || x >= size || y >= size || !main.has(i))
            continue;
          const q = point(i),
            d =
              Math.hypot(q.x - p.x, q.y - p.y) +
              // más szintről (támfal fölül) csak végszükségben
              (Math.abs(groundH(q.x, q.y) - groundH(p.x, p.y)) > 0.1 ? 9 : 0);
          if (d < near) [found, near] = [i, d];
        }
      if (found >= 0) return found;
    }
    return -1;
  }
  return {
    cells: best,
    point,
    path(from, to) {
      const a = cellAt(from),
        b = cellAt(to),
        goal = point(b);
      if (a < 0 || b < 0) return null;
      return search(a, b, next, (i) => {
        const p = point(i);
        return Math.hypot(p.x - goal.x, p.y - goal.y) / CELL;
      })?.map(point);
    },
    random: (rnd = Math.random) => point(best[Math.floor(rnd() * best.length)]),
  };
}
// Az utak gráfja: a szomszédos és a keresztező utak közeli pontjai.
export function buildRoads() {
  const pts = roads().flatMap((r, road) =>
      r.map(([x, y], i) => ({ x, y, road, i })),
    ),
    links = pts.map(() => []);
  pts.forEach((p, a) => {
    for (let b = a + 1; b < pts.length; b++) {
      const q = pts[b],
        d = Math.hypot(p.x - q.x, p.y - q.y);
      if (p.road == q.road ? q.i - p.i == 1 : d < 0.3) {
        links[a].push([b, d]);
        links[b].push([a, d]);
      }
    }
  });
  const nearest = (p) => {
    let best = -1,
      near = Infinity;
    pts.forEach((q, i) => {
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      if (d < near) [best, near] = [i, d];
    });
    return best;
  };
  return {
    points: pts,
    nearest,
    path: (a, b) =>
      search(
        a,
        b,
        (i) => links[i],
        (i) => Math.hypot(pts[i].x - pts[b].x, pts[i].y - pts[b].y),
      ),
  };
}

// A kilátást takaró tárgyak [x, y, a, hu, hv]: épületek, bódék, a szánkódomb
// és a parkoló Glincs-autó; a pad, a szökőkút és a kocsik fölött átlátni.
let boxes = null,
  boxesFor = "";
function tall() {
  const key = isNewTown() + "" + winterOn();
  if (key == boxesFor) return boxes;
  boxesFor = key;
  if (!isNewTown()) return (boxes = []);
  const props = [
    ...LAYOUT.props.filter((p) => ["church", "mall"].includes(p.type)),
    ...(winterOn() ? WINTER_PROPS.filter((p) => p.type == "stall") : []),
  ];
  return (boxes = [
    ...solidBoxes().slice(0, LAYOUT.lots.length), // a telkek épületei
    ...props.map((p) => [p.x, p.y, p.a, ...PROP_FOOTPRINT[p.type]]),
    ...(winterOn()
      ? [[SLED_HILL.x, SLED_HILL.y, SLED_HILL.a, SLED_HILL.hu, SLED_HILL.hv]]
      : []),
  ]);
}
function crosses(p, q, [cx, cy, a, hu, hv]) {
  const c = Math.cos(a),
    s = Math.sin(a),
    dx = q.x - p.x,
    dy = q.y - p.y;
  let t0 = 0,
    t1 = 1;
  for (const [o, d, e] of [
    [(p.x - cx) * c + (p.y - cy) * s, dx * c + dy * s, hu],
    [-(p.x - cx) * s + (p.y - cy) * c, -dx * s + dy * c, hv],
  ]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(o) > e) return false;
      continue;
    }
    const u = (-e - o) / d,
      v = (e - o) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}
// Szabad-e a kilátás a szemtől a célpontig: épület, bódé és a terep (támfal)
// takar. `extra`: további téglalapok (a parkoló autó).
export function clearSight(eye, target, extra = []) {
  if ([...tall(), ...extra].some((b) => crosses(eye, target, b))) return false;
  if (!isNewTown())
    return !G.g.nodes.some(
      (n) =>
        "HK".includes(n.t) && crosses(eye, target, [n.x, n.y, 0, 0.3, 0.3]),
    );
  const from = groundH(eye.x, eye.y) + 0.29,
    to = groundH(target.x, target.y) + (target.crouch ? 0.13 : 0.25),
    n = Math.ceil(Math.hypot(target.x - eye.x, target.y - eye.y) / 0.15);
  for (let i = 1; i < n; i++) {
    const f = i / n,
      x = eye.x + (target.x - eye.x) * f,
      y = eye.y + (target.y - eye.y) * f;
    if (groundH(x, y) > from + (to - from) * f) return false;
  }
  return true;
}
