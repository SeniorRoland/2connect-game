// Glincs Titkos Akciója: a gyalogos rendőrök és a járőrautók mozgása. Rajzolás és szabályok
// nélkül: az állapotot a glincs.js adja (h.wanted, h.calls), a kocsik a
// G.traffic végén, `patrol` jellel haladnak (ambient.js, cars.js).
import { G } from "./state.js";
import { cos, dist, sin } from "./runtime.js";
import { roadHalf, solidDistance } from "./town.js";
import { canMove } from "./terrain.js";
import { walkable } from "./nav.js";
import { STARS, units } from "./wanted.js";
import { CAR } from "./ambient.js";

// Sebességek (egység/s): a Glincs futása 2,18 (12 m/s), autója 2,36.
export const PACE = {
  patrol: 0.24,
  check: 0.55,
  search: 0.5,
  chase: 0.8,
  car: 0.75,
  carChase: 1.2,
};
const REPLAN = 0.7, // ennyi időnként tervez újra üldözéskor
  AWAY = 9; // ilyen messze jelenik meg vagy tűnik el erősítés

// Egyenesen járható-e a két pont közötti út.
function straight(a, b) {
  const n = Math.ceil(dist(a, b) / 0.12);
  let last = a;
  for (let i = 1; i <= n; i++) {
    const p = {
      x: a.x + ((b.x - a.x) * i) / n,
      y: a.y + ((b.y - a.y) * i) / n,
    };
    if (!canMove(last, p) || (i < n && !walkable(p.x, p.y))) return false;
    last = p;
  }
  return true;
}
// Véletlen járható hely, legalább `min` távolságra a ponttól.
export function farSpot(grid, from, min) {
  let best = grid.random();
  for (let k = 0; k < 60; k++) {
    const p = grid.random();
    if (dist(p, from) >= min) return p;
    if (dist(p, from) > dist(best, from)) best = p;
  }
  return best;
}
const inZone = (grid, z) => {
  for (let k = 0; k < 40; k++) {
    const p = grid.random();
    if (dist(p, z) < z.r * 0.75) return p;
  }
  return grid.random();
};
const freshCop = (grid, away) => ({
  kind: "cop",
  ...farSpot(grid, away, AWAY),
  a: Math.random() * 6.28,
  v: 0,
  mode: "patrol",
  pause: Math.random() * 2,
  look: Math.random() * 6,
  replan: 0,
  path: [],
});
function freshCar(net, away, i) {
  let at = 0;
  for (let k = 0; k < 60; k++) {
    at = Math.floor(Math.random() * net.points.length);
    if (dist(net.points[at], away) > AWAY) break;
  }
  const { x, y } = net.points[at];
  return {
    kind: "car",
    patrol: true,
    police: true,
    riders: 2,
    look: 1000 + i,
    i: 100 + i,
    x,
    y,
    a: null,
    speed: 0,
    cruise: PACE.car,
    at,
    path: [],
    stuck: 0,
  };
}
// A létszám igazítása a csillagokhoz; erősítés csak a játékostól távol
// érkezik, és a fölösleg is csak ott megy haza.
export function staff(h, p) {
  const want = STARS[h.wanted.stars],
    fit = (list, count, fresh) => {
      while (list.length < count) list.push(fresh(list.length));
      if (list.length > count && dist(list[list.length - 1], p) > AWAY)
        list.pop();
    };
  fit(h.cops, want.cops, () => freshCop(h.grid, p));
  fit(h.cars, want.cars, (i) => freshCar(h.roads, p, i));
}
// Elkapás és új kezdés után mindenki távolra kerül.
export function scatter(h, p) {
  h.cops = [];
  h.cars = [];
  staff(h, p);
}

// Mit tesz most a rendőr: üldöz, keres a körön belül, ugatást ellenőriz vagy
// járőrözik.
export function dutyOf(h, c) {
  const w = h.wanted;
  if (w.stars) return w.lost < 2 ? "chase" : "search";
  return c.call ? "check" : "patrol";
}
export function stepCops(h, dt) {
  const w = h.wanted;
  for (const c of h.cops) {
    const mode = dutyOf(h, c);
    if (mode != c.mode) {
      c.mode = mode;
      c.path = [];
      c.pause = c.replan = 0;
    }
    c.v = 0;
    c.replan -= dt;
    if (mode == "chase" && c.replan <= 0) {
      const goal = { x: w.zone.x, y: w.zone.y };
      c.replan = REPLAN;
      c.path = straight(c, goal)
        ? [goal]
        : (h.grid.path(c, goal)?.slice(1) ?? []);
    }
    if (!c.path.length && mode != "chase") {
      // megáll, körülnéz, aztán új célt választ
      c.pause -= dt;
      c.look += dt;
      c.a += Math.sin(c.look * 1.3) * 0.9 * dt;
      if (c.pause > 0) continue;
      if (mode == "check" && c.checked) {
        c.call = null;
        c.checked = false;
        continue;
      }
      const goal =
        mode == "search"
          ? inZone(h.grid, w.zone)
          : mode == "check"
            ? c.call
            : h.grid.random();
      c.path = h.grid.path(c, goal)?.slice(1) ?? [];
      c.checked = mode == "check";
      c.pause = mode == "patrol" ? 1 + Math.random() * 3 : 1.5;
    }
    let left = PACE[mode] * dt;
    while (c.path.length && left > 0) {
      const p = c.path[0],
        d = dist(c, p);
      // a cellák közti cikcakkot levágja
      if (c.path.length > 2 && d < 0.5 && straight(c, c.path[2])) {
        c.path.shift();
        continue;
      }
      if (d > 1e-6) {
        const want = Math.atan2(p.y - c.y, p.x - c.x),
          diff = Math.atan2(Math.sin(want - c.a), Math.cos(want - c.a));
        c.a += diff * Math.min(1, dt * 8);
      }
      if (d <= left) {
        c.x = p.x;
        c.y = p.y;
        c.path.shift();
        left -= d;
      } else {
        c.x += ((p.x - c.x) / d) * left;
        c.y += ((p.y - c.y) / d) * left;
        left = 0;
      }
      c.v = PACE[mode];
    }
  }
}
// Az ugatás a közeli, éppen járőröző rendőröket hívja oda.
export function callCops(h, p, reach) {
  for (const c of h.cops)
    if (dist(c, p) <= units(reach)) {
      c.call = { x: p.x, y: p.y };
      c.checked = false;
      c.path = [];
      c.pause = 0;
    }
}

// Akadály a kocsi előtt a sávban: másik kocsi, gyalogos, a Glincs autója.
function blocked(car, side) {
  const ahead = (p, room, half) => {
    const dx = p.x - car.x,
      dy = p.y - car.y,
      u = dx * cos(car.a) + dy * sin(car.a),
      v = -dx * sin(car.a) + dy * cos(car.a) - side;
    return u > 0 && u < room && Math.abs(v) < half;
  };
  return (
    G.traffic.some((o) => o !== car && ahead(o, 1.05, 0.26)) ||
    ahead(G.van, 0.95, 0.3) ||
    G.people.some((o) => !o.hidden && ahead(o, 0.75, 0.2))
  );
}
export function stepCars(h, dt, p) {
  const w = h.wanted,
    net = h.roads,
    chase = w.stars > 0,
    hot = chase && w.lost < 2;
  for (const car of h.cars) {
    car.hot = chase;
    car.replan = (car.replan || 0) - dt;
    if (hot && car.replan <= 0) {
      car.replan = 1;
      const goal = net.nearest(w.zone);
      if (goal != car.goal || !car.path.length) {
        car.goal = goal;
        car.path = net.path(car.at, goal) ?? [];
      }
    }
    if (!car.path.length && !hot) {
      // járőrözés: véletlen út, kereséskor a kék körön belül
      let goal = 0;
      for (let k = 0; k < 40; k++) {
        goal = Math.floor(Math.random() * net.points.length);
        if (!chase || dist(net.points[goal], w.zone) < w.zone.r) break;
      }
      car.goal = null;
      car.path = net.path(car.at, goal) ?? [];
    }
    // előretekintő pont a jobb sávban (ambient.js lanePoint); üldözéskor a
    // torlódást a másik sávban kerüli
    while (car.path.length && dist(car, net.points[car.path[0]]) < 0.55)
      car.at = car.path.shift();
    const next = net.points[car.path[0]],
      after = net.points[car.path[1]] ?? next;
    let target = 0;
    if (next) {
      const from = net.points[car.at],
        to = after === from ? next : after,
        len = Math.hypot(to.x - from.x, to.y - from.y) || 1,
        tx = (to.x - from.x) / len,
        ty = (to.y - from.y) / len;
      car.a ??= Math.atan2(ty, tx);
      const stop = blocked(car, 0),
        pass = stop && chase,
        lane = ((pass ? -1 : 1) * roadHalf) / 2,
        want = Math.atan2(
          next.y + tx * lane - car.y,
          next.x - ty * lane - car.x,
        ),
        diff = Math.atan2(Math.sin(want - car.a), Math.cos(want - car.a));
      car.a += Math.sign(diff) * Math.min(Math.abs(diff), 2.8 * dt);
      car.stuck = stop ? car.stuck + dt : 0;
      const top = chase ? PACE.carChase : PACE.car,
        // elakadva lassan továbbgurul, hogy ne álljon meg végleg
        jam = stop ? (car.stuck > (chase ? 1 : 12) ? 0.5 : 0) : 1;
      target = top * jam * (Math.abs(diff) > 0.6 ? 0.45 : 1);
    }
    // a Glincs mellett fékez (elkapni a glincs.js szabálya tudja)
    if (hot && dist(car, p) < 0.45) target = 0;
    car.speed +=
      Math.sign(target - car.speed) *
      Math.min(Math.abs(target - car.speed), (target ? 1.4 : 3) * dt);
    if (car.a == null) car.a = 0;
    const step = car.speed * dt,
      to = { x: car.x + cos(car.a) * step, y: car.y + sin(car.a) * step };
    // házba, tárgyba nem csúszik (a kanyart levágva sem)
    if (solidDistance(to.x, to.y) > CAR.W) Object.assign(car, to);
    else car.a += 2 * dt;
    car.spin = ((car.spin || 0) + step / CAR.R) % (Math.PI * 2);
  }
}
