// Karácsonyi téma: lábnyomok a hóban (a petike-a-parkban prints5.js
// mintájára). Aki gyalog havon jár – a szerelő és a közeli járókelők –,
// lépésenként felváltva bal és jobb nyomot hagy a haladás irányába fordítva.
// A nyom kékes árnyék, lassan a hó színébe fakul, PRINT_LIFE mp múlva
// eltűnik. A lépést a loop, a rajzot a renderer képkockája hívja.
import { G } from "./state.js";
import { LAYOUT, PROP_FOOTPRINT } from "./layout.js";
import { roadDistance, roads, shoulderHalf } from "./town.js";
import { groundH, isNewTown, rampAt } from "./terrain.js";
import { cube } from "./renderer.js";
import { SNOW, winterOn } from "./winter.js";

export const PRINT_LIFE = 60,
  // lépéshossz (≈ 0,5 m) és a két talp távolsága a test közepétől
  PRINT_STEP = 0.09,
  PRINT_SIDE = 0.018,
  MAX_PRINTS = 1200,
  // ennyinél nagyobb elmozdulás nem lépés (áthelyezés): nincs nyom
  PRINT_JUMP = 0.5,
  // csak a szerelő közelében járó járókelők hagynak nyomot
  PRINT_NEAR = 6;
const FRESH = 0xb9c6d6,
  // a havas felszín teteje a talajmagassághoz képest (props.js teraszlap)
  TOP = -0.01;
// a burkolt, hó nélküli díszletek (letakarított tér, parkoló, játszótér)
const PAVED = ["plaza", "parking", "playground"];

G.prints = [];
let last = new Map();
export function resetPrints() {
  G.prints = [];
  last = new Map();
}

function inside(p, x, y) {
  const [hu, hv] = PROP_FOOTPRINT[p.type],
    dx = x - p.x,
    dy = y - p.y;
  return (
    Math.abs(dx * Math.cos(p.a) + dy * Math.sin(p.a)) <= hu &&
    Math.abs(-dx * Math.sin(p.a) + dy * Math.cos(p.a)) <= hv
  );
}
// Havas-e a hely: tél van, és nem út, padka, rámpa, lépcső vagy burkolat.
export function onSnow(x, y) {
  if (!winterOn()) return false;
  if (roads().some((road) => roadDistance(x, y, road) < shoulderHalf))
    return false;
  if (!isNewTown()) return true;
  return (
    !rampAt(x, y) &&
    !LAYOUT.props.some((p) => PAVED.includes(p.type) && inside(p, x, y))
  );
}

// A nyom színe a korától: frissen kékes árnyék, a végén a hó színe.
export function printColor(age) {
  const f = Math.min(1, Math.max(0, age / PRINT_LIFE));
  let out = 0;
  for (const shift of [16, 8, 0]) {
    const a = (FRESH >> shift) & 255,
      b = (SNOW >> shift) & 255;
    out |= Math.round(a + (b - a) * f) << shift;
  }
  return out;
}

function walker(key, p) {
  const s = last.get(key);
  if (!s) return void last.set(key, { x: p.x, y: p.y, side: 1 });
  const dx = p.x - s.x,
    dy = p.y - s.y,
    d = Math.hypot(dx, dy);
  if (d > PRINT_JUMP) return void Object.assign(s, { x: p.x, y: p.y });
  if (d < PRINT_STEP) return;
  const a = Math.atan2(dy, dx),
    side = (s.side = -s.side),
    x = p.x - Math.sin(a) * PRINT_SIDE * side,
    y = p.y + Math.cos(a) * PRINT_SIDE * side;
  s.x = p.x;
  s.y = p.y;
  if (!onSnow(x, y)) return;
  G.prints.push({ x, y, a, side, age: 0 });
  if (G.prints.length > MAX_PRINTS) G.prints.shift();
}

export function stepPrints(dt) {
  for (const p of G.prints) p.age += dt;
  while (G.prints.length && G.prints[0].age >= PRINT_LIFE) G.prints.shift();
  if (!winterOn()) {
    if (G.prints.length) resetPrints();
    return;
  }
  if (G.me && !G.ride) walker("me", G.me);
  else last.delete("me");
  for (const o of G.people || []) {
    if (
      o.hidden ||
      o.sit ||
      o.noPrints ||
      !G.me ||
      Math.hypot(o.x - G.me.x, o.y - G.me.y) > PRINT_NEAR
    )
      last.delete(o);
    else walker(o, o);
  }
}

// Lapos, árnyék nélküli kockák a hó tetején.
export function drawPrints(near) {
  for (const p of G.prints) {
    if (!near(p.x, p.y, 0.05)) continue;
    G.lift = groundH(p.x, p.y);
    cube(p.x, p.y, TOP + 0.0005, 0.022, 0.009, 0.0015, printColor(p.age), p.a);
  }
  G.lift = 0;
}
