// Terepmagasság és a szintek közti átjárhatóság az új (townGeometry: 3)
// településen. A régi geometriánál a talaj sík (0), és minden lépés szabad.
import { G } from "./state.js";
import { LAYOUT, LEVEL_H, MAP_HALF } from "./layout.js";

export const isNewTown = () => G.g?.townGeometry == 3;

const inside = (x, y, [x0, y0, x1, y1]) =>
  x >= x0 && x < x1 && y >= y0 && y < y1;
// A pálya szélén kívüli pontot a szélre húzzuk, így a határon túl is van szint.
const clampMap = (v) => Math.max(-MAP_HALF, Math.min(MAP_HALF - 1e-9, v));

// A ponton levő rámpa vagy lépcső (vagy undefined).
export function rampAt(x, y) {
  return LAYOUT.ramps.find((r) => inside(x, y, r.rect));
}
function terraceLevel(x, y) {
  const cx = clampMap(x),
    cy = clampMap(y);
  return LAYOUT.terraces.find((t) => inside(cx, cy, t.rect))?.level ?? 0;
}
// Rámpán a magasság a tengely mentén lineárisan vált a `from` és a `to` szint között.
function rampH(r, x, y) {
  const [x0, y0, x1, y1] = r.rect,
    t = r.axis == "x" ? (x - x0) / (x1 - x0) : (y - y0) / (y1 - y0);
  return (r.from + (r.to - r.from) * t) * LEVEL_H;
}

export function groundH(x, y) {
  if (!isNewTown()) return 0;
  const r = rampAt(x, y);
  return r ? rampH(r, x, y) : terraceLevel(x, y) * LEVEL_H;
}
// A pont szintje; rámpán vagy lépcsőn null.
export function levelAt(x, y) {
  if (!isNewTown()) return 0;
  return rampAt(x, y) ? null : terraceLevel(x, y);
}
// Átléphet-e a szereplő (vagy az autó, ha `vehicle`) `from`-ról `to`-ra.
// Támfalon (0,1-nél nagyobb szintugrás) senki, lépcsőn autó nem jut át.
export function canMove(from, to, vehicle) {
  if (!isNewTown()) return true;
  if (Math.abs(groundH(to.x, to.y) - groundH(from.x, from.y)) > 0.1)
    return false;
  return !(vehicle && rampAt(to.x, to.y)?.stairs);
}
// Azonos talajon áll-e a két pont (pl. a szerelő és a kocsi beszálláskor):
// teraszon ugyanazon a szinten, ha valamelyik rámpán vagy lépcsőn van, akkor
// legfeljebb 0,2 szintkülönbséggel (a rámpa lejtése 0,88-on ≈ 0,14).
export function sameGround(a, b) {
  if (!isNewTown()) return true;
  const la = levelAt(a.x, a.y),
    lb = levelAt(b.x, b.y);
  if (la != null && lb != null) return la == lb;
  return Math.abs(groundH(a.x, a.y) - groundH(b.x, b.y)) <= 0.2;
}

// Egy szakasz [a, b] kivágott részei nélkül (a kivágások [c, d] párok).
function cut(a, b, holes) {
  let parts = [[a, b]];
  for (const [c, d] of holes)
    parts = parts.flatMap(([p, q]) =>
      d <= p || c >= q
        ? [[p, q]]
        : [...(c > p ? [[p, c]] : []), ...(d < q ? [[d, q]] : [])],
    );
  return parts;
}
let walls;
// A szinthatárok rámpa és lépcső nélküli szakaszai [x0, y0, x1, y1] alakban.
// Az alaprajz statikus, ezért az eredmény egyszer számolódik.
export function wallSegments() {
  if (walls) return walls;
  walls = [];
  const T = LAYOUT.terraces;
  for (const a of T)
    for (const b of T) {
      if (a == b || a.level == b.level) continue;
      const [ax0, ay0, ax1, ay1] = a.rect,
        [bx0, by0, bx1, by1] = b.rect;
      // Vízszintes határ: a alja egybeesik b tetejével.
      if (ay1 == by0) {
        const y = ay1,
          holes = LAYOUT.ramps
            .filter((r) => r.rect[1] < y && r.rect[3] > y)
            .map((r) => [r.rect[0], r.rect[2]]);
        for (const [p, q] of cut(Math.max(ax0, bx0), Math.min(ax1, bx1), holes))
          if (q > p) walls.push([p, y, q, y]);
      }
      // Függőleges határ: a jobb széle egybeesik b bal szélével.
      if (ax1 == bx0) {
        const x = ax1,
          holes = LAYOUT.ramps
            .filter((r) => r.rect[0] < x && r.rect[2] > x)
            .map((r) => [r.rect[1], r.rect[3]]);
        for (const [p, q] of cut(Math.max(ay0, by0), Math.min(ay1, by1), holes))
          if (q > p) walls.push([x, p, x, q]);
      }
    }
  return walls;
}
