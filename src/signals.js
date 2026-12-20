// Közlekedési lámpák és zebrák az új település kereszteződéseiben
// (mellékhatás nélkül). A kereszteződések az utak metszéspontjai és
// T-elágazásai (LAYOUT.roads). Minden kereszteződés két úttengelyt kapcsol:
// az egyik zöldje alatt a másik piros; a két zöld között sárga és mindkét
// irányban piros szakasz van. A gyalogos a zebrán egy út fölött akkor kelhet
// át, ha annak az útnak piros a jelzése, és a következő zöldjéig át is ér.
// Az órát (G.signalT) az ambient.js lépteti, így teszten is determinisztikus.
import { G } from "./state.js";
import { LAYOUT } from "./layout.js";
import { roadDistance, roadHalf, shoulderHalf } from "./town.js";
import { isNewTown } from "./terrain.js";

export const GREEN = 10,
  YELLOW = 2,
  ALL_RED = 2,
  CYCLE = 2 * (GREEN + YELLOW + ALL_RED);
// A zebra a kereszteződés középétől a járda (gyalogos sáv) közepéig esik,
// félszélessége az út mentén ZEBRA_HALF; a stopvonal közvetlenül előtte van.
export const SIDEWALK = () => (roadHalf + shoulderHalf) / 2,
  ZEBRA_HALF = 0.14,
  stopLine = () => SIDEWALK() + ZEBRA_HALF + 0.06;

G.signalT = 0;

// Az út érintője (egységvektor) és ívhossza a ponthoz legközelebbi helyen.
export function roadFrame(road, x, y) {
  let best = Infinity,
    out = null,
    s = 0;
  for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1],
      [bx, by] = road[i],
      dx = bx - ax,
      dy = by - ay,
      len = Math.hypot(dx, dy),
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len ** 2)),
      d = Math.hypot(x - ax - t * dx, y - ay - t * dy);
    if (d < best)
      [best, out] = [d, { tx: dx / len, ty: dy / len, s: s + t * len }];
    s += len;
  }
  return out;
}
// Az út pontja és iránya az `s` ívhossznál.
export function roadPoint(road, s) {
  for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1],
      [bx, by] = road[i],
      len = Math.hypot(bx - ax, by - ay);
    if (s <= len || i == road.length - 1) {
      const f = Math.max(0, Math.min(1, s / len));
      return {
        x: ax + (bx - ax) * f,
        y: ay + (by - ay) * f,
        tx: (bx - ax) / len,
        ty: (by - ay) / len,
      };
    }
    s -= len;
  }
}
export const roadLength = (road) =>
  road.reduce(
    (sum, p, i) =>
      i ? sum + Math.hypot(p[0] - road[i - 1][0], p[1] - road[i - 1][1]) : 0,
    0,
  );
// Két szakasz metszéspontja (vagy null).
function cross([ax, ay], [bx, by], [cx, cy], [dx, dy]) {
  const r = [bx - ax, by - ay],
    q = [dx - cx, dy - cy],
    den = r[0] * q[1] - r[1] * q[0];
  if (Math.abs(den) < 1e-12) return null;
  const t = ((cx - ax) * q[1] - (cy - ay) * q[0]) / den,
    u = ((cx - ax) * r[1] - (cy - ay) * r[0]) / den;
  return t >= -1e-9 && t <= 1 + 1e-9 && u >= -1e-9 && u <= 1 + 1e-9
    ? [ax + t * r[0], ay + t * r[1]]
    : null;
}
let cache;
// A kereszteződések: { i, x, y, roads: [a, b], offset } – az `a` út a
// ciklus első felében zöld. A szomszédos lámpák kis eltolással váltanak.
export function junctions() {
  if (!isNewTown()) return [];
  if (cache) return cache;
  const R = LAYOUT.roads,
    found = [];
  for (let a = 0; a < R.length; a++)
    for (let b = a + 1; b < R.length; b++) {
      let hit = null;
      for (let i = 1; i < R[a].length && !hit; i++)
        for (let k = 1; k < R[b].length && !hit; k++)
          hit = cross(R[a][i - 1], R[a][i], R[b][k - 1], R[b][k]);
      if (
        hit &&
        !found.some((j) => Math.hypot(j.x - hit[0], j.y - hit[1]) < 0.5)
      )
        found.push({ x: hit[0], y: hit[1], roads: [a, b] });
    }
  return (cache = found.map((j, i) => ({
    ...j,
    i,
    offset: (i * 3.7) % CYCLE,
  })));
}
// Az út jelzése a kereszteződésben az adott időpontban.
export function carSignal(j, road, t = G.signalT) {
  const phase = (((t + j.offset) % CYCLE) + CYCLE) % CYCLE,
    half = GREEN + YELLOW + ALL_RED,
    own = road == j.roads[0] ? phase : (phase + half) % CYCLE;
  return own < GREEN ? "green" : own < GREEN + YELLOW ? "yellow" : "red";
}
// Mennyi idő múlva kap zöldet az út (0, ha most zöld).
export function untilGreen(j, road, t = G.signalT) {
  const phase = (((t + j.offset) % CYCLE) + CYCLE) % CYCLE,
    half = GREEN + YELLOW + ALL_RED,
    own = road == j.roads[0] ? phase : (phase + half) % CYCLE;
  return own < GREEN ? 0 : CYCLE - own;
}
// Gyalogos zöld a `road` út fölötti zebrán: amíg a másik út zöld.
export function pedGreen(j, road, t = G.signalT) {
  const other = j.roads[0] == road ? j.roads[1] : j.roads[0];
  return carSignal(j, other, t) == "green";
}
// A zebrák: minden kereszteződésben a két út minden létező ágán, a
// középtől a járda közepéig; { j, road, x, y, tx, ty } (tx, ty: az út
// iránya, a csíkok erre merőlegesen futnak át az úton).
let zebraCache;
export function zebras() {
  if (!isNewTown()) return [];
  if (zebraCache) return zebraCache;
  zebraCache = [];
  for (const j of junctions())
    for (const road of j.roads) {
      const R = LAYOUT.roads[road],
        f = roadFrame(R, j.x, j.y),
        len = roadLength(R);
      for (const s of [1, -1]) {
        const at = f.s + s * SIDEWALK();
        if (at < 0.05 || at > len - 0.05) continue;
        const q = roadPoint(R, at);
        zebraCache.push({
          j,
          road,
          side: s,
          x: q.x,
          y: q.y,
          tx: q.tx,
          ty: q.ty,
        });
      }
    }
  return zebraCache;
}
// Az óra léptetése (az ambient.js stepAmbient hívja).
export function stepSignals(dt) {
  G.signalT = (G.signalT + dt) % (CYCLE * 1000);
}
// Az út egy másik (nem `own`) útjának úttestén van-e a pont: az ottani út
// sorszáma, vagy -1.
export function onOtherRoad(p, own) {
  const R = LAYOUT.roads;
  for (let i = 0; i < R.length; i++)
    if (i != own && roadDistance(p.x, p.y, R[i]) < roadHalf + 0.02) return i;
  return -1;
}
// A ponthoz tartozó zebra az adott út fölött (vagy undefined).
export function zebraAt(p, road) {
  return zebras().find(
    (z) =>
      z.road == road &&
      Math.abs((p.x - z.x) * z.tx + (p.y - z.y) * z.ty) < ZEBRA_HALF + 0.02 &&
      Math.abs(-(p.x - z.x) * z.ty + (p.y - z.y) * z.tx) < roadHalf + 0.1,
  );
}
// Az autó előtt levő stopvonal távolsága (a kocsi orrától), ha az útja
// abban a kereszteződésben nem zöld; különben Infinity. `s` a kocsi
// ívhossza az úton, `dir` a menetirány, `front` az orr távolsága a
// középtől, `speed` a sebessége.
export function stopAhead(road, s, dir, front, speed = 0, t = G.signalT) {
  let best = Infinity;
  for (const j of junctions()) {
    if (!j.roads.includes(road)) continue;
    const sj = roadFrame(LAYOUT.roads[road], j.x, j.y).s,
      toLine = (sj - s) * dir - stopLine() - front;
    // a stopvonalon már (kicsit is) túl levő kocsi kihalad
    if (toLine < -0.05 || toLine > 3) continue;
    const light = carSignal(j, road, t);
    // sárgánál az áll meg, aki még kényelmesen megállhat (vagy már lassú)
    if (light == "red" || (light == "yellow" && (toLine > 0.35 || speed < 0.4)))
      best = Math.min(best, toLine);
  }
  return best;
}
// A jelzőoszlopok: minden kereszteződés minden olyan ágán, ahonnan autó
// érkezhet, a menetirány szerinti jobb oldalon, a stopvonalnál.
// { j, road, x, y, face } – `face` a fej iránya (az érkező autók felé),
// `ped` az ugyanott álló gyalogos jelző iránya (át az úton).
export const POLE_OFF = 0.84;
let poleCache;
export function signalPoles() {
  if (!isNewTown()) return [];
  if (poleCache) return poleCache;
  poleCache = zebras().map((z) => {
    // az érkező autó iránya: a zebra felől a közép felé
    const dx = -z.side * z.tx,
      dy = -z.side * z.ty,
      // jobb oldal a tükrözött rajzon: a bal normál (lásd lanePoint)
      nx = -dy,
      ny = dx,
      d = stopLine() + 0.06;
    return {
      j: z.j,
      road: z.road,
      x: z.x + z.side * (d - SIDEWALK()) * z.tx + nx * POLE_OFF,
      y: z.y + z.side * (d - SIDEWALK()) * z.ty + ny * POLE_OFF,
      face: Math.atan2(-dy, -dx),
      ped: Math.atan2(-ny, -nx),
    };
  });
  return poleCache;
}
