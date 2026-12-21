// A szerelőautó téglalapjának ütközése a település tárgyaival (mellékhatás
// nélkül). A furgon a modell méretén (VAN.half, VAN_SCALE-lel) elforgatott
// téglalap; a tömör alapterületek a gyalogos mozgás solidBoxes téglalapjai
// (épületek, templom, szökőkút, pad, parkoló autó, lépcsőház), a kerek tárgyak
// a fák törzse és lombja, az oszlopok, a közlekedési és az utcai lámpák.
import { G } from "./state.js";
import { VAN } from "./van.js";
import { solidBoxes } from "./town.js";
import { isNewTown } from "./terrain.js";
import { signalPoles } from "./signals.js";
import { streetLamps } from "./streetlights.js";

// A két elforgatott téglalap [x, y, a, hu, hv] átfedése a szétválasztó
// tengelyek tételével: pozitív a legkisebb behatolás, negatív a távolság a
// legjobban elválasztó tengelyen.
export function boxPenetration(p, q) {
  let best = Infinity;
  const axes = [p[2], p[2] + Math.PI / 2, q[2], q[2] + Math.PI / 2],
    radius = ([, , a, hu, hv], ax, ay) =>
      hu * Math.abs(Math.cos(a) * ax + Math.sin(a) * ay) +
      hv * Math.abs(-Math.sin(a) * ax + Math.cos(a) * ay);
  for (const t of axes) {
    const ax = Math.cos(t),
      ay = Math.sin(t),
      d = Math.abs((q[0] - p[0]) * ax + (q[1] - p[1]) * ay);
    best = Math.min(best, radius(p, ax, ay) + radius(q, ax, ay) - d);
  }
  return best;
}
// Kör és elforgatott téglalap átfedése (pozitív: behatolás).
export function circlePenetration([cx, cy, a, hu, hv], x, y, r) {
  const dx = x - cx,
    dy = y - cy,
    u = Math.abs(dx * Math.cos(a) + dy * Math.sin(a)) - hu,
    v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) - hv,
    d =
      u > 0 || v > 0
        ? Math.hypot(Math.max(u, 0), Math.max(v, 0))
        : Math.max(u, v);
  return r - d;
}
// A fa törzse körüli, a furgon magasságában már lombos rész sugara és az
// oszlopé (a keresztkar a furgon fölött van).
export const TREE_R = 0.11,
  GIANT_R = 0.3, // az óriásfenyő alsó ágai
  POLE_R = 0.04;
export function roundObstacles() {
  return [
    ...(G.g.trees || []).map(([x, y, , kind]) => [
      x,
      y,
      kind == 3 ? GIANT_R : TREE_R,
    ]),
    ...G.g.nodes.filter((n) => n.t == "O").map((n) => [n.x, n.y, POLE_R]),
    ...signalPoles().map((p) => [p.x, p.y, POLE_R]),
    ...streetLamps().map((l) => [l.x, l.y, POLE_R]),
  ];
}
// A furgon téglalapja a `p` helyen `a` irányban, `pad` ráhagyással.
export const vanBox = (p, a, pad = 0) => [
  p.x,
  p.y,
  a,
  VAN.half[0] + pad,
  VAN.half[1] + pad,
];
// A furgon közelében levő tárgyak: [x, y, behatolás(téglalap)] alakban.
// Csak az új településen: a régi, sík pályán az autó szabadon mozog, mint eddig.
export const VAN_PAD = 0.02;
function nearby(p) {
  if (!isNewTown()) return [];
  const reach = VAN.half[0] + VAN_PAD + 0.1,
    out = [];
  for (const s of solidBoxes())
    if (Math.hypot(s[0] - p.x, s[1] - p.y) < reach + Math.hypot(s[3], s[4]))
      out.push([s[0], s[1], (box) => boxPenetration(box, s)]);
  for (const [x, y, r] of roundObstacles())
    if (Math.abs(x - p.x) < reach + r && Math.abs(y - p.y) < reach + r)
      out.push([x, y, (box) => circlePenetration(box, x, y, r)]);
  return out;
}
// A legnagyobb behatolás bármely tárgyba (≤ 0: szabad).
export function vanPenetration(p, a) {
  const box = vanBox(p, a, VAN_PAD);
  return Math.max(-Infinity, ...nearby(p).map(([, , pen]) => pen(box)));
}
// Szabad-e a furgon lépése: tárgyba nem mehet; a már (pl. betöltéskor)
// átfedő tárgytól csak távolodhat, a behatolást nem növelve.
export function vanAllows(from, to, heading, fromHeading = heading) {
  const after = vanBox(to, heading, VAN_PAD),
    before = vanBox(from, fromHeading, VAN_PAD);
  return nearby(to).every(([x, y, pen]) => {
    const now = pen(after);
    return (
      now <= 0 ||
      (now <= pen(before) + 1e-9 &&
        Math.hypot(x - to.x, y - to.y) >= Math.hypot(x - from.x, y - from.y))
    );
  });
}
// A furgon sarkai és oldalközepei (a támfal és a lépcső vizsgálatához).
export function vanCorners(p, a) {
  const [hu, hv] = VAN.half,
    c = Math.cos(a),
    s = Math.sin(a);
  return [
    [hu, hv],
    [hu, -hv],
    [-hu, hv],
    [-hu, -hv],
    [0, hv],
    [0, -hv],
  ].map(([u, v]) => ({ x: p.x + u * c - v * s, y: p.y + u * s + v * c }));
}
// A gyalogos szerelő és a parkoló saját furgon: a pont előjeles távolsága a
// furgon aktuális (G.van) téglalapjától; belül negatív. Furgon nélkül végtelen.
export const WALK_VAN_CLEAR = 0.1;
export function vanDistance(x, y) {
  if (!G.van) return Infinity;
  return -circlePenetration(vanBox(G.van, G.van.a ?? 0), x, y, 0);
}
// Gyalog szabad-e a lépés a furgon mellett: a ráhagyáson belülre nem léphet,
// a már bent rekedt szereplő csak távolodhat (mint az épületeknél).
export function walkVanAllows(from, to) {
  const d = vanDistance(to.x, to.y);
  return !(d < WALK_VAN_CLEAR && d < vanDistance(from.x, from.y));
}
