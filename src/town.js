import { G } from "./state.js";
import { HUB } from "./ids.js";
import { pick } from "./state.js";
import { init } from "./runtime.js";
import {
  BUILDING_FOOTPRINT,
  BUILDING_SOLID,
  EQUIPMENT,
  GARDEN,
  MEADOW,
  SLED_HILL,
  PANEL_STAIRS,
  LAYOUT,
  PROP_FOOTPRINT,
  WINTER_PROPS,
  lotSize,
} from "./layout.js";
import { groundH, isNewTown, rampAt, wallSegments } from "./terrain.js";
import { winterOn } from "./winter.js";
import { planReference } from "./planner.js";

// Az út és a járda félszélessége, valamint a mozgáshatár a település
// geometriája szerint. Csak az applyGeometry() írja őket; a többi modul
// élő kötésként olvassa.
export let roadHalf = 0.5,
  shoulderHalf = 0.71,
  mapHalf = 5.65;
// A G.g minden cseréje (új játék, betöltés) után hívandó.
export function applyGeometry() {
  if (isNewTown()) [roadHalf, shoulderHalf, mapHalf] = [0.55, 0.91, 14.8];
  else [roadHalf, shoulderHalf, mapHalf] = [0.5, 0.71, 5.65];
}
export const oldRoads = [-3, 0, 3].flatMap((v) =>
  [0, 1].map((axis) =>
    Array.from({ length: 46 }, (_, i) => {
      let t = -5.625 + i * 0.25;
      return axis ? [t, v] : [v, t];
    }),
  ),
);
export const roads = () => (isNewTown() ? LAYOUT.roads : G.g.roads || oldRoads);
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
// Az új településen a fák a díszleteket, a támfalat, a lépcsőt és a telkeket
// kerülik. Családi ház kertjében a ház mögötti félen (u < 0) állhat fa, ha az
// épülettől a lombkorona (0,19) és egy kis rés távolságra van; a panelháznál
// csak az épületet kerüli. A ráhagyás 0,25.
const CROWN = 0.25;
function inBox(x, y, cx, cy, a, [hu, hv], grow = 0) {
  let dx = x - cx,
    dy = y - cy,
    u = dx * Math.cos(a) + dy * Math.sin(a),
    v = -dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(u) < hu + grow && Math.abs(v) < hv + grow;
}
// A pont a telek rajzolási keretében (u az út felé): [u, v].
function lotLocal(i, x, y) {
  let a = lotFacing(i),
    lot = LAYOUT.lots[i],
    dx = x - lot.x,
    dy = y - lot.y;
  return [
    dx * Math.cos(a) + dy * Math.sin(a),
    -dx * Math.sin(a) + dy * Math.cos(a),
  ];
}
function lotBlocksTree(i, x, y) {
  let lot = LAYOUT.lots[i],
    [u, v] = lotLocal(i, x, y),
    [hu, hv] = facingSize(i),
    [bu, bv] = BUILDING_FOOTPRINT[lot.kind],
    inBuilding = Math.abs(u) < bu + CROWN && Math.abs(v) < bv + CROWN;
  if (lot.kind == "panel") return inBuilding;
  let inLot = Math.abs(u) < hu + 0.05 && Math.abs(v) < hv + 0.05;
  if (!inLot) return false;
  return lot.kind != "house" || inBuilding || u >= 0;
}
function layoutBlocks(x, y) {
  return (
    LAYOUT.lots.some((_, i) => lotBlocksTree(i, x, y)) ||
    LAYOUT.props.some((p) =>
      inBox(x, y, p.x, p.y, p.a, PROP_FOOTPRINT[p.type], CROWN),
    ) ||
    // a rét és a labdázóhely (kids.js) fa nélkül marad
    [MEADOW, GARDEN].some((p) =>
      inBox(x, y, p.x, p.y, 0, [p.hu, p.hv], 2 * CROWN),
    ) ||
    [0, 0.3, -0.3].some((dx) =>
      [0, 0.3, -0.3].some((dy) => rampAt(x + dx, y + dy)),
    ) ||
    wallSegments().some(
      ([x0, y0, x1, y1]) =>
        roadDistance(x, y, [
          [x0, y0],
          [x1, y1],
        ]) < 0.35,
    )
  );
}
// A KP előtti fa nélküli terület (a KP-hoz mért dx, dy): a nyugati oldalán
// az útig, és a déli (kisebb y, az alapkamera felőli) oldalán.
export const kpFront = (dx, dy) =>
  (dx > -1.7 && dx < 0 && Math.abs(dy) < 1.3) ||
  (dy > -2.7 && dy < 0 && dx > -1.7 && dx < 1);
export function treeAllowed(x, y, existing = G.g.trees) {
  let newTown = isNewTown();
  if (
    Math.abs(x) > mapHalf - 0.3 ||
    Math.abs(y) > mapHalf - 0.3 ||
    (newTown && layoutBlocks(x, y)) ||
    roads().some((road) => roadDistance(x, y, road) < shoulderHalf + 0.24)
  )
    return false;
  for (let n of G.g.nodes) {
    let dx = x - n.x,
      dy = y - n.y;
    if (n.t == "H" || n.t == "K") {
      if (Math.abs(dx) < 0.65 && Math.abs(dy) < 0.65) return false;
      // a KP eleje (az út és a kezdőpont felőli nyugati ajtaja) és az
      // alapkamera felőli déli oldala előtt szabad a kilátás: ott nem áll fa
      // (a régi mentésből a cleanTrees veszi ki)
      if (n.t == "K" && newTown && kpFront(dx, dy)) return false;
      if (n.t == "H" && !newTown) {
        let a = ((+n.id.slice(1) % 4) * Math.PI) / 2,
          u = dx * Math.cos(a) + dy * Math.sin(a),
          v = -dx * Math.sin(a) + dy * Math.cos(a);
        if (Math.abs(u) < 1.05 && Math.abs(v) < 0.46) return false;
      }
    } else if (Math.hypot(dx, dy) < 0.48) return false;
  }
  return !existing.some(
    ([tx, ty, , kind]) =>
      Math.hypot(x - tx, y - ty) < (kind == GIANT ? GIANT_CLEAR : 0.5),
  );
}
// Fafajták (a fa 4. eleme; régi mentésben hiányzik, ott a régi rajz szabálya).
export const LEAFY = 0,
  SMALL_PINE = 1,
  PINE = 2,
  GIANT = 3,
  GIANT_CLEAR = 1.2;
const pineOr = (chance, leafy = LEAFY) =>
  Math.random() < chance ? (Math.random() < 0.5 ? SMALL_PINE : PINE) : leafy;
const facing = [];
// Az új település telkének rajzolási iránya: a telek `a`-jától negyedfordulatnyi
// lépésekben az, amelyben a helyi u tengely a legközelebbi út felé néz. A
// panelháznál csak a hosszanti oldalak, a nem négyzetes telken csak a
// félfordulatok jönnek szóba (az alapterület így marad).
export function lotFacing(i) {
  if (facing[i] != null) return facing[i];
  const lot = LAYOUT.lots[i],
    [hu, hv] = lotSize(lot),
    turns = lot.kind == "panel" ? [1, 3] : hu == hv ? [0, 1, 2, 3] : [0, 2];
  let best = Infinity;
  for (const k of turns) {
    const a = lot.a + (k * Math.PI) / 2,
      x = lot.x + Math.cos(a),
      y = lot.y + Math.sin(a),
      d = Math.min(...LAYOUT.roads.map((road) => roadDistance(x, y, road)));
    if (d < best - 1e-9) [best, facing[i]] = [d, a];
  }
  return facing[i];
}
// A telek félméretei a rajzolási irány (lotFacing) tengelyei mentén.
export function facingSize(i) {
  const lot = LAYOUT.lots[i],
    [hu, hv] = lotSize(lot),
    k = Math.round((lotFacing(i) - lot.a) / (Math.PI / 2));
  return k % 2 ? [hv, hu] : [hu, hv];
}
// Az új településen mozgást gátló alapterületek: minden telek épülete
// (előfizetői és díszlet) és a nagyobb díszletek, [x, y, a, hu, hv] alakban.
// A burkolt tér, a parkoló és a játszótér járható; a játszótér tárgyai
// (EQUIPMENT) egyenként szilárdak.
const SOLID_PROPS = ["church", "fountain", "mall", "bench", "car"];
let solids, winterSolids;
export function solidBoxes() {
  if (!isNewTown()) return [];
  solids ??= [
    ...LAYOUT.lots.map((lot, i) => [
      lot.x,
      lot.y,
      lotFacing(i),
      ...BUILDING_SOLID[lot.kind],
    ]),
    ...LAYOUT.props
      .filter((p) => SOLID_PROPS.includes(p.type))
      .map((p) => [p.x, p.y, p.a, ...PROP_FOOTPRINT[p.type]]),
    // a panelházak utcai lépcsőháza
    ...LAYOUT.lots.flatMap((lot, i) => {
      if (lot.kind != "panel") return [];
      const a = lotFacing(i),
        [cu, hu, hv] = PANEL_STAIRS;
      return [[lot.x + cu * Math.cos(a), lot.y + cu * Math.sin(a), a, hu, hv]];
    }),
    ...LAYOUT.props
      .filter((p) => p.type == "playground")
      .flatMap((p) => {
        const c = Math.cos(p.a),
          s = Math.sin(p.a);
        return EQUIPMENT.map(([u, v, hu, hv]) => [
          p.x + u * c - v * s,
          p.y + u * s + v * c,
          p.a,
          hu,
          hv,
        ]);
      }),
  ];
  // télen a főtéri fa, a bódék és a szánkódomb is (a végén: a telekindexek nem változnak)
  if (!winterOn()) return solids;
  return (winterSolids ??= [
    ...solids,
    ...WINTER_PROPS.map((p) => [p.x, p.y, p.a, ...PROP_FOOTPRINT[p.type]]),
    [SLED_HILL.x, SLED_HILL.y, SLED_HILL.a, SLED_HILL.hu, SLED_HILL.hv],
  ]);
}
// A pont távolsága a legközelebbi szilárd alapterülettől; belül negatív (a
// legkisebb behatolás), így a bennrekedt szereplő kifelé mindig mozdulhat.
function boxDistance(x, y, [cx, cy, a, hu, hv]) {
  const dx = x - cx,
    dy = y - cy,
    u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - hu,
    v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) - hv;
  return u > 0 || v > 0
    ? Math.hypot(Math.max(u, 0), Math.max(v, 0))
    : Math.max(u, v);
}
export function solidDistance(x, y) {
  let best = Infinity;
  for (const box of solidBoxes()) best = Math.min(best, boxDistance(x, y, box));
  return best;
}
// A pont távolsága az `i`-edik telek épületétől (a solidBoxes első elemei a
// telkek, a LAYOUT.lots sorrendjében).
export function lotDistance(i, x, y) {
  return boxDistance(x, y, solidBoxes()[i]);
}
export function cleanTrees() {
  let old = G.g.trees || [];
  G.g.trees = [];
  for (let tree of old) if (treeAllowed(tree[0], tree[1])) G.g.trees.push(tree);
}
// Fasor az utak mentén, a járdán kívül; véletlen kihagyással és eltolással.
// Minden ötödik körül fenyő.
const ROW_STEP = 1.05;
function plantRows() {
  let offset = shoulderHalf + 0.3;
  for (let road of LAYOUT.roads) {
    let walked = Math.random() * ROW_STEP;
    for (let i = 1; i < road.length; i++) {
      let [ax, ay] = road[i - 1],
        [bx, by] = road[i],
        len = Math.hypot(bx - ax, by - ay);
      walked += len;
      if (walked < ROW_STEP) continue;
      walked -= ROW_STEP;
      let nx = -(by - ay) / len,
        ny = (bx - ax) / len;
      for (let side of [-1, 1]) {
        if (Math.random() < 0.15) continue;
        let d = offset + Math.random() * 0.15,
          x = bx + nx * side * d,
          y = by + ny * side * d;
        if (treeAllowed(x, y))
          G.g.trees.push([x, y, 0.7 + Math.random() * 0.2, pineOr(0.2)]);
      }
    }
  }
}
// Családi házak kertjében egy-két fa a ház mögött, az oldalkerítés mellett.
function plantGardens() {
  LAYOUT.lots.forEach((lot, i) => {
    if (lot.kind != "house") return;
    let [hu, hv] = facingSize(i),
      a = lotFacing(i),
      u = -Math.min(0.85, hu - 0.5),
      v = hv - 0.2;
    for (let side of [-1, 1]) {
      if (Math.random() < 0.35) continue;
      let x = lot.x + u * Math.cos(a) - side * v * Math.sin(a),
        y = lot.y + u * Math.sin(a) + side * v * Math.cos(a);
      if (treeAllowed(x, y))
        G.g.trees.push([x, y, 0.75 + Math.random() * 0.25, pineOr(0.5)]);
    }
  });
}
// Ligetek: szabad helyekre szórt, főleg fenyőkből álló facsoportok.
function plantGroves(tries = 260) {
  for (let i = 0; i < tries; i++) {
    let x = (Math.random() * 2 - 1) * (mapHalf - 0.4),
      y = (Math.random() * 2 - 1) * (mapHalf - 0.4);
    if (treeAllowed(x, y))
      G.g.trees.push([x, y, 0.65 + Math.random() * 0.35, pineOr(0.7)]);
  }
}
// Az óriásfenyő: a főtérhez legközelebbi szabad pont, ahol körben sem
// telek, sem út, sem más fa nincs. Csak egy van belőle.
const GIANT_NEAR = [-5.2, -3.2];
function plantGiant() {
  if (G.g.trees.some((t) => t[3] == GIANT)) return;
  let best = null,
    bestD = Infinity;
  for (let x = -mapHalf + 1.5; x <= mapHalf - 1.5; x += 0.25)
    for (let y = -mapHalf + 1.5; y <= mapHalf - 1.5; y += 0.25) {
      let d = Math.hypot(x - GIANT_NEAR[0], y - GIANT_NEAR[1]);
      if (d >= bestD || !giantFits(x, y)) continue;
      best = [x, y];
      bestD = d;
    }
  if (best) G.g.trees.push([best[0], best[1], 1, GIANT]);
}
function giantFits(x, y) {
  if (G.g.trees.some(([tx, ty]) => Math.hypot(x - tx, y - ty) < GIANT_CLEAR))
    return false;
  for (let lot of LAYOUT.lots)
    if (Math.abs(x - lot.x) < 1.4 && Math.abs(y - lot.y) < 1.4) return false;
  for (let j = 0; j < 8; j++) {
    let a = (j * Math.PI) / 4,
      u = x + 0.7 * Math.cos(a),
      v = y + 0.7 * Math.sin(a);
    if (!treeAllowed(u, v, [])) return false;
    if (isNewTown() && groundH(u, v) != groundH(x, y)) return false;
  }
  return treeAllowed(x, y, []);
}
// Régi (treeLayout 1) mentés: a meglévő fák a régi rajz szerinti fajtát
// kapják, és a szabad helyek beültetődnek (óriásfenyő, sűrűbb fasor, ligetek).
export function upgradeTrees() {
  cleanTrees();
  if (G.g.treeLayout >= 2 || !isNewTown()) return;
  G.g.trees.forEach((t, i) => {
    if (t[3] == null) t[3] = i % 3 == 0 ? PINE : LEAFY;
  });
  plantGiant();
  plantRows();
  plantGardens();
  plantGroves();
  G.g.treeLayout = 2;
}
export function plantTrees() {
  cleanTrees();
  if (isNewTown()) {
    plantGiant();
    plantRows();
    plantGardens();
    plantGroves();
    G.g.treeLayout = 2;
    return;
  }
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
// Az 1-es (jelzés nélküli) mentés átállítása a 2-es rácsra; a 2-es és a
// 3-as település érintetlen marad.
export function upgradeTown() {
  if ((G.g.townGeometry || 1) >= 2) return;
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
// Új csomópont a G.g-be; a sorszám típusonként folytatódik.
function addNode(t, x, y) {
  let n = {
    t,
    x,
    y,
    id: t == "K" ? HUB : t + (1 + G.g.nodes.filter((n) => n.t == t).length),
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
  };
  G.g.nodes.push(n);
  return n;
}
// A régi, 3×3-as utcarácsú település (townGeometry: 2).
export function freshClassic(count) {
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
  let add = addNode;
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
  applyGeometry();
  plantTrees();
  begin();
}
function begin() {
  G.sel = HUB;
  G.view = "home";
  G.start = null;
  G.dx = G.dy = G.rot = 0;
  G.z = 1;
  init();
}
// Az előfizetők megoszlása: 6 házanként egy panelház, 2 háztól társasház.
export function mix(count) {
  let panels = Math.floor(count / 6),
    flats = count < 2 ? 0 : Math.max(1, Math.floor(count / 4));
  return { houses: count - panels - flats, flats, panels };
}
// Kezdőkészlet az előfizetőkhöz és lakásszámukhoz; alsó határ a régi készlet.
export function stockFor(nodes) {
  let h = nodes.filter((n) => n.t == "H"),
    single = h.filter((n) => (n.apartments || 1) == 1).length,
    multi = h.length - single,
    big = h.filter((n) => (n.apartments || 1) > 8).length,
    flats = h.reduce((s, n) => s + (n.apartments || 1), 0);
  return {
    stock: [
      Math.max(30, single * 2 + 10),
      Math.max(22, single + 12),
      Math.max(18, multi * 2 + 10),
      Math.max(14, multi + big * 2 + 4),
    ],
    boxes: Math.max(24, h.length + 12),
    split: [
      Math.max(14, Math.ceil(flats / 4) + 4),
      Math.max(10, Math.ceil(flats / 6) + 4),
      Math.max(6, Math.ceil(flats / 8) + 2),
    ],
  };
}
const shuffle = (list) => {
  for (let i = list.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
};
// Az új, háromszintes település (townGeometry: 3) az alaprajzból. A telkek
// közül a választott számú lesz előfizető; a többi díszletként áll.
// `opts.want`: az összetétel a mix(count) helyett; `opts.nearest`: típusonként
// a KP-hoz legközelebbi telkek a véletlen választás helyett.
export function fresh(count, opts = {}) {
  count = Math.max(0, Math.min(count, 20));
  const hubDistance = (i) =>
    Math.hypot(
      LAYOUT.lots[i].x - LAYOUT.hub[0],
      LAYOUT.lots[i].y - LAYOUT.hub[1],
    );
  let want = opts.want || mix(count),
    order = (list) =>
      opts.nearest
        ? list.sort((a, b) => hubDistance(a) - hubDistance(b))
        : shuffle(list),
    chosen = ["house", "flat", "panel"].flatMap((kind) =>
      order(
        LAYOUT.lots.flatMap((lot, i) => (lot.kind == kind ? [i] : [])),
      ).slice(0, want[kind == "house" ? "houses" : kind + "s"]),
    );
  G.g = {
    town:
      pick(["Berek", "Nyír", "Dió", "Fenyő", "Kő"]) +
      pick(["liget", "falva", "háza", "patak"]),
    nodes: [],
    edges: [],
    serial: 0,
    bag: [0, 0, 0],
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
    repairs: 0,
    townGeometry: 3,
    progress: { xp: 0, rewarded: [] },
  };
  let add = addNode;
  add("K", ...LAYOUT.hub);
  for (let [x, y] of LAYOUT.poles) add("O", x, y);
  for (let [x, y] of LAYOUT.pits) add("A", x, y);
  for (let lot of shuffle(chosen)) {
    let { x, y, kind } = LAYOUT.lots[lot],
      n = add("H", x, y),
      number = +n.id.slice(1);
    Object.assign(n, {
      lot,
      kind,
      apartments:
        kind == "panel"
          ? 2 * (4 + Math.floor(Math.random() * 7))
          : kind == "flat"
            ? pick([4, 6, 8])
            : 1,
    });
    if (kind == "house") n.houseSize = number % 2 ? 0.86 : 1;
  }
  let { stock, boxes, split } = stockFor(G.g.nodes);
  Object.assign(G.g, { stock, boxes, split, splitFBT: [...split] });
  applyGeometry();
  plantTrees();
  begin();
}

// Nehézségi szintek: előfizetők, összetétel, tartalék a referenciaterven
// felül, a terv által nem használt típusokból adott darabszám, és a légkábel
// leghosszabb szakasza pályaegységben (span.js).
export const LEVELS = {
  easy: {
    name: "Könnyű",
    count: 6,
    want: { houses: 5, flats: 1, panels: 0 },
    reserve: 0.3,
    spare: 2,
    span: 8,
  },
  normal: {
    name: "Normál",
    count: 12,
    want: mix(12),
    reserve: 0.15,
    spare: 1,
    span: 6,
  },
  hard: {
    name: "Nehéz",
    count: 20,
    want: { houses: 11, flats: 5, panels: 4 },
    reserve: 0.05,
    spare: 0,
    span: 4,
  },
};
// Kezdőkészlet a terv összesítőjéből: ceil(terv × (1 + tartalék)), de
// legalább +1; a nem használt tételből `spare` darab. Az FBT osztó a
// választható többlet (a terv PLC-vel számol).
export function stockFromPlan(totals, level) {
  const { reserve, spare } = LEVELS[level],
    more = (n) =>
      n > 0 ? Math.max(Math.ceil(n * (1 + reserve)), n + 1) : spare;
  return {
    stock: totals.cables.map(more),
    boxes: more(totals.boxes),
    split: totals.split.map(more),
    splitFBT: totals.split.map(() => spare),
  };
}
// Új játék a választott nehézséggel: pálya, referenciaterv, kezdőkészlet.
export function freshLevel(level) {
  const L = LEVELS[level];
  fresh(L.count, { want: L.want, nearest: level == "easy" });
  G.g.span = L.span;
  G.g.plan = planReference(G.g);
  Object.assign(G.g, stockFromPlan(G.g.plan.totals, level), {
    difficulty: level,
  });
}
