import { G } from "./state.js";
import { pick } from "./state.js";
import { init } from "./runtime.js";

export const roadHalf = 0.5,
  shoulderHalf = 0.71;
export const oldRoads = [-3, 0, 3].flatMap((v) =>
  [0, 1].map((axis) =>
    Array.from({ length: 46 }, (_, i) => {
      let t = -5.625 + i * 0.25;
      return axis ? [t, v] : [v, t];
    }),
  ),
);
export const roads = () => G.g.roads || oldRoads;
export function roadDistance(x, y, road) {
  let best = Infinity;
  for (let i = 1; i < road.length; i++) {
    let [ax, ay] = road[i - 1],
      [bx, by] = road[i],
      dx = bx - ax,
      dy = by - ay,
      t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
      );
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
export function treeAllowed(x, y, existing = G.g.trees) {
  if (
    Math.abs(x) > 5.35 ||
    Math.abs(y) > 5.35 ||
    roads().some((road) => roadDistance(x, y, road) < shoulderHalf + 0.24)
  )
    return false;
  for (let n of G.g.nodes) {
    let dx = x - n.x,
      dy = y - n.y;
    if (n.t == "H" || n.t == "K") {
      if (Math.abs(dx) < 0.65 && Math.abs(dy) < 0.65) return false;
      if (n.t == "H") {
        let a = ((+n.id.slice(1) % 4) * Math.PI) / 2,
          u = dx * Math.cos(a) + dy * Math.sin(a),
          v = -dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(u) < 1.05 && Math.abs(v) < 0.46) return false;
      }
    } else if (Math.hypot(dx, dy) < 0.48) return false;
  }
  return !existing.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < 0.5);
}
export function cleanTrees() {
  let old = G.g.trees || [];
  G.g.trees = [];
  for (let tree of old) if (treeAllowed(tree[0], tree[1])) G.g.trees.push(tree);
}
export function plantTrees() {
  cleanTrees();
  for (let n of G.g.nodes.filter((n) => n.t == "H")) {
    let angle = ((+n.id.slice(1) % 4) * Math.PI) / 2;
    for (let side of [-1, 1]) {
      let x = n.x - Math.sin(angle) * side * 0.72,
        y = n.y + Math.cos(angle) * side * 0.72;
      if (treeAllowed(x, y)) G.g.trees.push([x, y, 0.8]);
    }
  }
  G.g.treeLayout = 1;
}
export function bendTown(x, y) {
  return [
    x + 0.06 * y + 0.22 * Math.sin(y * 0.5) + 0.1 * Math.sin(y * 1.15),
    y + 0.03 * x + 0.22 * Math.sin(x * 0.52 + 0.3) + 0.08 * Math.sin(x * 1.1),
  ];
}
export function makeRoads() {
  return [-3, 0, 3].flatMap((v) =>
    [0, 1].map((axis) =>
      Array.from({ length: 46 }, (_, i) => {
        let t = -5.625 + i * 0.25;
        return axis ? bendTown(t, v) : bendTown(v, t);
      }).filter(
        (_, i) =>
          !(v == -3 && axis == 0 && i > 23) && !(v == 3 && axis == 1 && i < 10),
      ),
    ),
  );
}
export function upgradeTown() {
  if (G.g.townGeometry == 2) return;
  const lot = (x, y) => {
    let cx = Math.round(x / 3) * 3,
      cy = Math.round(y / 3) * 3;
    if (
      Math.abs(cx) > 3 ||
      Math.abs(cy) > 3 ||
      Math.abs(Math.abs(x - cx) - 0.88) > 0.001 ||
      Math.abs(Math.abs(y - cy) - 0.9) > 0.001
    )
      return null;
    return [cx + Math.sign(x - cx) * 1.08, cy + Math.sign(y - cy) * 1.08];
  };
  for (let n of G.g.nodes) {
    if (n.t == "O") {
      n.x += 0.65;
      n.y += 0.65;
    }
    if (n.t == "A") {
      n.x -= 0.17;
      n.y -= 0.65;
    }
    if (n.t == "H") {
      let p = lot(n.x, n.y);
      if (p) [n.x, n.y] = p;
    }
  }
  for (let tree of G.g.trees || []) {
    let p = lot(tree[0], tree[1]);
    if (p) [tree[0], tree[1]] = p;
  }
  G.g.townGeometry = 2;
}
export function fresh(count) {
  let houseCount = count;
  G.g = {
    town:
      pick(["Berek", "Nyír", "Dió", "Fenyő", "Kő"]) +
      pick(["liget", "falva", "háza", "patak"]),
    nodes: [],
    edges: [],
    serial: 0,
    stock: [30, 22, 18, 14],
    split: [14, 10, 6],
    bag: [0, 0, 0],
    splitFBT: [14, 10, 6],
    carried: {
      cables: [0, 0, 0, 0],
      boxes: [0],
      splitters: [
        [0, 0, 0],
        [0, 0, 0],
      ],
    },
    tool: 2,
    trees: [],
    boxes: 24,
    repairs: 0,
    townGeometry: 2,
    progress: { xp: 0, rewarded: [] },
  };
  let add = (t, x, y) =>
    G.g.nodes.push({
      t,
      x,
      y,
      id: t + (t == "K" ? "" : 1 + G.g.nodes.filter((n) => n.t == t).length),
      roof: pick(["#c45538", "#516580", "#df7940", "#487a88"]),
      links: [],
      box: false,
      sp: [],
      splitters: [],
      tray: {
        left: null,
        right: null,
        filter: "all",
        collapsed: [],
        tableFilter: false,
      },
      history: [],
    });
  add("K", -5, 0);
  let lots = [];
  for (let x of [-3, 0, 3])
    for (let y of [-3, 0, 3]) {
      add("O", x + 0.65, y + 0.65);
      if (Math.random() < 0.65) add("A", x + 0.65, y - 0.65);
      for (let a of [-1, 1])
        for (let b of [-1, 1]) lots.push([x + a * 1.08, y + b * 1.08]);
    }
  if (!G.g.nodes.some((n) => n.t == "A")) add("A", 0.65, -0.65);
  while (lots.length) {
    let [x, y] = lots.splice(Math.floor(Math.random() * lots.length), 1)[0];
    if (count-- > 0) add("H", x, y);
  }
  for (let n of G.g.nodes.filter((n) => n.t == "H")) {
    let number = +n.id.slice(1);
    n.apartments =
      number == (houseCount >= 4 ? 4 : houseCount >= 2 ? 2 : 0) ||
      (number > 4 && number % 4 == 0)
        ? 4 + (Math.floor((number - 1) / 4) % 3) * 2
        : 1;
    n.houseSize = n.apartments > 1 ? 1 : number % 2 ? 0.86 : 1;
  }
  G.g.roads = makeRoads();
  for (let n of G.g.nodes) if (n.t != "K") [n.x, n.y] = bendTown(n.x, n.y);
  plantTrees();
  G.sel = "K";
  G.view = "home";
  G.start = null;
  G.dx = G.dy = G.rot = 0;
  G.z = 1;
  init();
}
