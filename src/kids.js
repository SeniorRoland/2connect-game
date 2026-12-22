// Évszakhoz illő játszó gyerekek az új településen. Télen szánkóznak a
// hódombon, a szülők szánkón húzzák őket a rét ösvényén, a főtér mögött
// hógolyóznak; nyáron ugyanott bicikliznek és labdáznak. A lépés (stepKids) a
// population.js walk-jából, a rajz (drawKids) a renderer képkockájából
// hívódik. A szereplők a G.people elemei (`play`: a tevékenység); a figurát a
// characters.js rajzolja az itt beállított póz szerint (sitH, bike, arms,
// crouch, pitch). Betöltéskor nincs mellékhatás.
import { G } from "./state.js";
import { GARDEN, MEADOW, PATH_HALF, SLED_HILL } from "./layout.js";
import { groundH, isNewTown } from "./terrain.js";
import { cube, rod } from "./renderer.js";
import { vanDistance } from "./collide.js";
import { SNOW, winterOn } from "./winter.js";

G.kidGames = [];
G.snowballs = [];
G.snowPuffs = [];
const { cos, sin, hypot, min, max, PI } = Math;
const clamp = (v, a, b) => max(a, min(b, v));
// `a` közelítése `b`-hez állandó sebességgel
const toward = (a, b, step) => a + clamp(b - a, -step, step);
const angleDiff = (a, b) => Math.atan2(sin(a - b), cos(a - b));

// ---- Pályák: zárt, egyenletesen mintavételezett vonalak ----
// at(s): hely és haladási irány az `s` ívhossznál (körbeér).
export function track(corners, step = 0.05) {
  const pts = [];
  let carry = 0;
  corners.forEach(([ax, ay], i) => {
    const [bx, by] = corners[(i + 1) % corners.length],
      len = hypot(bx - ax, by - ay);
    for (; carry < len; carry += step)
      pts.push([
        ax + ((bx - ax) * carry) / len,
        ay + ((by - ay) * carry) / len,
      ]);
    carry -= len;
  });
  const L = pts.length * step,
    n = pts.length;
  return {
    L,
    at(s) {
      const f = (((s % L) + L) % L) / step,
        i = Math.floor(f) % n,
        k = f - Math.floor(f),
        [ax, ay] = pts[i],
        [bx, by] = pts[(i + 1) % n],
        [cx, cy] = pts[(i + 2) % n],
        a = Math.atan2(by - ay, bx - ax),
        turn = angleDiff(Math.atan2(cy - by, cx - bx), a);
      return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, a: a + turn * k };
    },
  };
}
const arc = (cx, cy, r, from, to, n = 24) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [cx + r * cos(a), cy + r * sin(a)];
  });
// A rét széle: lekerekített téglalap.
export const LOOP = (() => {
  const { x, y, hu, hv, r } = MEADOW,
    u = hu - r,
    v = hv - r;
  return track([
    ...arc(x + u, y + v, r, 0, PI / 2),
    ...arc(x - u, y + v, r, PI / 2, PI),
    ...arc(x - u, y - v, r, PI, 1.5 * PI),
    ...arc(x + u, y - v, r, 1.5 * PI, 2 * PI),
  ]);
})();

// ---- Szánkódomb ----
// A domb helyi u tengelye kelet felé mutat: meredek hát, csúcs, hosszú lejtő.
const H = SLED_HILL,
  BANK = 0.3,
  CREST = [-H.hu + BANK, -H.hu + BANK + 0.5];
export const SLOPE = H.h / (H.hu - CREST[1]);
export function hillHeight(x, y) {
  const u = x - H.x,
    v = Math.abs(y - H.y);
  return clamp(
    min(
      ((u + H.hu) * H.h) / BANK,
      (H.hu - u) * SLOPE,
      ((H.hv - v) * H.h) / BANK,
    ),
    0,
    H.h,
  );
}
// Körpálya: a csúcsról (s = 0) le és ki a síkra, a végén megfordulva a másik
// oldalon vissza fel. RUN: a lecsúszás hossza.
const LANE = 0.2,
  TOP_U = CREST[1] - 0.05,
  RUN = 2.45,
  END_U = TOP_U + RUN;
export const HILL = track([
  [H.x + TOP_U, H.y - LANE],
  ...arc(H.x + END_U, H.y, LANE, -PI / 2, PI / 2),
  ...arc(H.x + TOP_U, H.y, LANE, PI / 2, 1.5 * PI).slice(0, -1),
]);

// ---- Szereplők ----
const PULL = 0.38, // a szülő és a húzott szánkó távolsága
  TOW = 0.27, // a gyerek és a maga után húzott szánkó távolsága
  SLED_SEAT = 0.042,
  BIKE_SEAT = 0.112,
  WHEEL = 0.036,
  ARM = 0.067; // a gyerek karjának hossza (a vállától a kezéig)
const SHOULDER = 0.156;
export const ROPE = 0x8a5a33;
const SLEDS = [0xc23b32, 0x2f6fae, 0xd9962e, 0x3f8a55],
  BIKES = [0xd8433f, 0x2f8fd0, 0xf0b429];
const base = (play, shift, more) => ({
  kind: 0,
  area: play == "snowball" ? "garden" : "meadow",
  play,
  child: true,
  dir: 1,
  pause: 0,
  moving: false,
  shift,
  hidden: true,
  ...more,
});
// Az összes gyerek (és szülő) a játék indulásakor; az évszakon és a
// napszakon kívüliek rejtve maradnak (population.js).
export function makeKids() {
  G.kidGames = [];
  G.snowballs = [];
  G.snowPuffs = [];
  if (!isNewTown()) return [];
  const out = [],
    add = (o) => (out.push(o), o);
  for (let k = 0; k < 2; k++) {
    const rider = base("rider", 0.15, { winter: true, extra: k > 0 });
    add(
      base("pull", 0.15, {
        winter: true,
        extra: k > 0,
        child: false,
        s: (k * LOOP.L) / 2 + 1,
        v: 0,
        speed: 0.2 + 0.015 * k,
        color: SLEDS[2 + k],
        rider,
      }),
    );
    add(rider);
  }
  for (let k = 0; k < 2; k++)
    add(
      base("hill", 0.2, {
        winter: true,
        extra: k > 0,
        phase: "walk",
        s: RUN + 1.2 + k * 1.1,
        lag: TOW,
        v: 0,
        t: 0,
        speed: 0.21 + 0.02 * k,
        color: SLEDS[k],
      }),
    );
  for (let k = 0; k < 3; k++)
    add(
      base("bike", 0.3, {
        summer: true,
        extra: k > 1,
        s: (k * LOOP.L) / 3,
        v: 0,
        roll: 0,
        speed: 0.42 + 0.04 * k,
        color: BIKES[k],
      }),
    );
  const player = (play, place, u, v, k, more) =>
      add(
        base(play, 0.25, {
          home: { x: place.x + u, y: place.y + v },
          x: place.x + u,
          y: place.y + v,
          heading: 0,
          speed: 0.24,
          t: 1 + k * 0.6,
          act: "idle",
          ...more,
        }),
      ),
    ballGame = (place, homes, extra) =>
      G.kidGames.push({
        kind: "ball",
        color: extra ? 0x3f8fd0 : 0xe0483a,
        kids: homes.map(([u, v], k) =>
          player("ball", place, u, v, k, { summer: true, extra }),
        ),
        holder: null,
        fly: null,
        t: 0,
      });
  ballGame(
    MEADOW,
    [0, 1, 2].map((k) => [
      0.8 * cos((k * 2 * PI) / 3),
      0.8 * sin((k * 2 * PI) / 3),
    ]),
    false,
  );
  ballGame(
    GARDEN,
    [
      [-0.65, 0],
      [0.65, 0],
    ],
    true,
  );
  G.kidGames.push({
    kind: "snow",
    kids: [
      [-0.72, -0.28],
      [0.72, 0.26],
      [-0.66, 0.28],
      [0.68, -0.27],
    ].map(([u, v], k) =>
      player("snowball", GARDEN, u, v, k, {
        winter: true,
        extra: k > 1,
        team: k % 2,
        heading: k % 2 ? PI : 0,
      }),
    ),
  });
  for (const o of out)
    if (o.play == "pull") onTrack(o, LOOP);
    else if (o.play == "bike") onTrack(o, LOOP);
    else if (o.play == "hill") onHill(o);
  return out;
}
// A pályán haladó szereplő (és a húzott szánkó) helye az ívhosszából.
function onTrack(o) {
  const p = LOOP.at(o.s);
  Object.assign(o, { x: p.x, y: p.y, heading: p.a });
  if (o.play == "bike") {
    o.sitH = BIKE_SEAT;
    o.bike = o.roll / 2;
  }
  if (o.rider) {
    const q = LOOP.at(o.s - PULL);
    Object.assign(o.rider, {
      x: q.x,
      y: q.y,
      heading: q.a,
      sitH: SLED_SEAT,
      legsOut: true,
      noPrints: true,
    });
    o.grip = true;
    o.arms = [0.45, null];
  }
}
function onHill(o) {
  const p = HILL.at(o.s);
  Object.assign(o, { x: p.x, y: p.y, heading: p.a, z: hillHeight(p.x, p.y) });
}

// ---- Akadályok ----
// A szerelő (gyalog) és a furgon távolsága egy ponttól.
const intruder = (x, y) =>
  min(
    !G.ride && G.me ? hypot(G.me.x - x, G.me.y - y) - 0.06 : Infinity,
    vanDistance(x, y),
  );
const CLEAR = 0.16;
// Szabad-e a pálya az `s` előtt (`reach` hosszon).
function clearAhead(path, s, reach) {
  for (let d = 0.1; d <= reach; d += 0.08) {
    const p = path.at(s + d);
    if (intruder(p.x, p.y) < CLEAR) return false;
  }
  return true;
}
// Az előtte haladótól mért hézag (annak hossza `tail`).
const gapTo = (path, o, list, tail) =>
  min(
    Infinity,
    ...list
      .filter((q) => q !== o)
      .map((q) => ((((q.s - o.s) % path.L) + path.L) % path.L) - tail(q)),
  );

// ---- Lépés ----
// `want(o)`: kint van-e az évszak, a napszak és a grafikai szint szerint.
export function stepKids(dt, want) {
  const all = G.people.filter((o) => o.play);
  if (!all.length) return;
  for (const o of all) {
    o.moving = false;
    if (o.play == "rider") continue; // a szülővel együtt
    const on = want(o);
    if (!on) o.hidden = true;
    else if (o.hidden) appear(o, all);
    if (o.rider) o.rider.hidden = o.hidden;
  }
  const out = (play) => all.filter((o) => o.play == play && !o.hidden);
  follow(out("pull"), dt, () => PULL + 0.12);
  follow(out("bike"), dt, () => 0.2);
  const hill = out("hill");
  for (const o of hill) sled(o, hill, dt);
  for (const g of G.kidGames)
    if (g.kind == "ball") ballGame(g, dt);
    else snowFight(g, dt);
  stepSnow(dt, all);
}
// Megjelenés: csak szabad helyen; a pályán haladó ehhez odébb is indulhat.
function appear(o, all) {
  const free = (x, y) =>
      intruder(x, y) > CLEAR + 0.1 &&
      !all.some((q) => q !== o && !q.hidden && hypot(q.x - x, q.y - y) < 0.45),
    room = () => free(o.x, o.y) && (!o.rider || free(o.rider.x, o.rider.y));
  if (o.play == "pull" || o.play == "bike")
    for (let k = 0; k < 20 && !room(); k++) {
      o.s += 0.7;
      onTrack(o);
    }
  if (o.play == "hill")
    for (let k = 0; k < 10 && !room(); k++) {
      Object.assign(o, { phase: "walk", lag: TOW, sitH: 0, crouch: 0 });
      o.s = RUN + 0.8 + k * 0.25;
      onHill(o);
    }
  if (o.home ? intruder(o.x, o.y) > CLEAR : room()) o.hidden = false;
}
// Egymás mögött, azonos irányban haladók: az utolérő lassít, a szerelő és a
// furgon előtt mind megáll.
function follow(list, dt, tail) {
  for (const o of list) {
    const gap = gapTo(LOOP, o, list, tail),
      open =
        clearAhead(LOOP, o.s, 0.3) &&
        (!o.rider || clearAhead(LOOP, o.s - PULL, 0.2)),
      target = open ? o.speed * clamp((gap - 0.3) / 0.4, 0, 1) : 0;
    o.v = toward(o.v, target, dt * (target < o.v ? 2.5 : 0.4));
    if (o.v < 0.002) o.v = 0;
    o.s = (o.s + o.v * dt) % LOOP.L;
    if (o.roll != null) o.roll += (o.v * dt) / WHEEL;
    o.moving = o.v > 0.02 && o.play != "bike";
    onTrack(o);
  }
}
// Szánkózás: gyalog fel (a szánkó kötélen), a csúcson felül, lecsúszik,
// kigurul, felkel, és megint felhúzza.
function sled(o, list, dt) {
  o.t += dt;
  const others = list.filter((q) => q !== o);
  o.pitch = 0;
  switch (o.phase) {
    case "walk": {
      const gap = gapTo(HILL, o, list, (q) => q.lag),
        open = clearAhead(HILL, o.s, 0.25) && gap > 0.3,
        left = HILL.L - o.s;
      o.v = toward(o.v, open ? o.speed : 0, dt * 1.5);
      const step = min(o.v * dt, left);
      o.s += step;
      // induláskor a kötél előbb megfeszül, aztán jön a szánkó
      o.lag = min(TOW, o.lag + step);
      o.moving = o.v > 0.02;
      if (left - step < 1e-6)
        Object.assign(o, { phase: "load", s: 0, v: 0, t: 0 });
      break;
    }
    case "load": // a szánkót maga alá húzza, és leguggol
      o.lag = toward(o.lag, 0, dt * 0.4);
      o.crouch = clamp((o.t - 0.6) / 0.4, 0, 1);
      if (
        o.t > 1.3 &&
        o.lag == 0 &&
        others.every((q) => q.s > RUN + 0.35 || q.phase == "load") &&
        clearAhead(HILL, 0, RUN)
      )
        Object.assign(o, {
          phase: "slide",
          t: 0,
          v: 0.1,
          crouch: 0,
          sitH: SLED_SEAT,
          legsOut: true,
        });
      break;
    case "slide": {
      const left = RUN - o.s,
        p = HILL.at(o.s),
        steep = p.x > H.x + CREST[1] && p.x < H.x + H.hu;
      if (!clearAhead(HILL, o.s, 0.45)) o.v = toward(o.v, 0, dt * 6);
      else {
        o.v += dt * (steep ? 0.75 : o.v < 0.3 ? 0.4 : 0);
        o.v = min(o.v, 1.3, Math.sqrt(1.5 * max(0, left)) + 0.03);
      }
      o.s = min(RUN, o.s + o.v * dt);
      if (steep) o.pitch = Math.atan(SLOPE);
      if (left < 0.01)
        Object.assign(o, {
          phase: "getup",
          t: 0,
          v: 0,
          sitH: 0,
          legsOut: false,
          crouch: 1,
        });
      break;
    }
    default: // getup
      o.crouch = clamp(1 - o.t / 0.5, 0, 1);
      if (o.t > 0.8) Object.assign(o, { phase: "walk", t: 0, crouch: 0 });
  }
  onHill(o);
  o.noPrints = o.z > 0 || o.phase != "walk";
  o.grip = o.phase == "walk" || o.phase == "load";
  o.arms = o.sitH ? [-0.7, -0.7] : o.phase == "walk" ? [0.5, null] : null;
}

// ---- Labda ----
// Egy helyben játszó gyerek lépése a cél felé (más szereplőn nem megy át).
function shuffle(o, goal, dt, all) {
  const dx = goal.x - o.x,
    dy = goal.y - o.y,
    d = hypot(dx, dy),
    step = min(d, o.speed * dt);
  if (d < 0.004) return true;
  const x = o.x + (dx / d) * step,
    y = o.y + (dy / d) * step;
  if (
    intruder(x, y) < min(CLEAR, intruder(o.x, o.y)) ||
    all.some((q) => q !== o && !q.hidden && hypot(q.x - x, q.y - y) < 0.2)
  )
    return false;
  Object.assign(o, { x, y, moving: true });
  return false;
}
const faceTo = (o, p, dt, rate = 7) => {
  const want = Math.atan2(p.y - o.y, p.x - o.x),
    d = angleDiff(want, o.heading);
  o.heading += d * (1 - Math.exp(-rate * dt));
  return Math.abs(d);
};
const HOLD = -1.25;
// A két kéz közti pont a kar állásából (0: lóg, −π/2: előre, −π: fel).
export function handPoint(o, arm = o.arm ?? HOLD, heading = o.heading) {
  const f = ARM * sin(-arm) + 0.012;
  return {
    x: o.x + f * cos(heading),
    y: o.y + f * sin(heading),
    h: groundH(o.x, o.y) + (o.z || 0) + SHOULDER - ARM * cos(arm),
  };
}
function setArm(o, goal, dt, rate = 9) {
  o.arm = (o.arm ?? 0) + (goal - (o.arm ?? 0)) * (1 - Math.exp(-rate * dt));
}
const jitter = (p, r) => ({
  x: p.x + (Math.random() * 2 - 1) * r,
  y: p.y + (Math.random() * 2 - 1) * r,
});
// Az a → b szakaszon áll-e a szerelő vagy a furgon.
function lineBlocked(a, b) {
  for (let i = 0; i <= 10; i++)
    if (
      intruder(a.x + ((b.x - a.x) * i) / 10, a.y + ((b.y - a.y) * i) / 10) <
      0.08
    )
      return true;
  return false;
}
function ballGame(g, dt) {
  const kids = g.kids.filter((o) => !o.hidden);
  if (kids.length < 2) {
    g.holder = g.fly = null;
    return;
  }
  if (g.fly && !kids.includes(g.fly.to)) g.fly = null;
  if (!g.fly && !kids.includes(g.holder)) {
    g.holder = kids[0];
    g.next = null;
    g.t = 1;
    g.off = null;
  }
  const rest = (o, look) => {
    faceTo(o, look, dt, 4);
    setArm(o, 0, dt, 5);
    shuffle(o, o.goal ?? o.home, dt, g.kids);
  };
  if (g.fly) {
    const f = g.fly;
    f.t += dt;
    shuffle(f.to, f.to.goal, dt, g.kids);
    faceTo(f.to, f.from, dt);
    setArm(f.to, f.T - f.t < 0.55 ? HOLD : -0.5, dt);
    for (const o of kids) if (o !== f.to) rest(o, f.to);
    if (f.t >= f.T) {
      const at = flight(f, 1),
        h = handPoint(f.to);
      // a kézbe kerülés pontatlansága simán tűnik el
      g.off = { x: at.x - h.x, y: at.y - h.y, h: at.h - h.h };
      Object.assign(g, { holder: f.to, fly: null, next: null });
      g.t = 0.6 + Math.random() * 0.9;
    }
  } else {
    const o = g.holder;
    if (g.off) {
      const k = Math.exp(-10 * dt);
      for (const c of ["x", "y", "h"]) g.off[c] *= k;
    }
    g.t -= dt;
    if (!g.next || !kids.includes(g.next)) {
      const list = kids.filter((q) => q !== o);
      g.next = list[Math.floor(Math.random() * list.length)];
    }
    const off = faceTo(o, g.next, dt);
    // dobás előtt a feje mellé emeli a labdát
    setArm(o, g.t < 0.3 && off < 0.4 ? -2.5 : HOLD, dt);
    for (const q of kids) if (q !== o) rest(q, o);
    if (g.t <= 0 && off < 0.15) {
      if (lineBlocked(o, g.next)) {
        g.next = null;
        g.t = 0.6;
      } else {
        const to = g.next,
          goal = (to.goal = jitter(to.home, 0.1)),
          from = handPoint(o),
          face = Math.atan2(o.y - goal.y, o.x - goal.x),
          b = handPoint({ ...goal, z: 0 }, HOLD, face);
        if (g.off) for (const c of ["x", "y", "h"]) from[c] += g.off[c];
        const d = hypot(b.x - from.x, b.y - from.y);
        g.fly = {
          from: o,
          to,
          a: from,
          b,
          t: 0,
          T: 0.55 + d * 0.35,
          top: 0.16 + d * 0.08,
        };
        g.off = null;
      }
    }
  }
  for (const o of g.kids) o.arms = o.arm < -0.05 ? [o.arm, o.arm] : null;
}
function flight({ a, b, top }, f) {
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    h: a.h + (b.h - a.h) * f + 4 * top * f * (1 - f),
  };
}
// A labda helye (null: nincs kint).
export function ballPoint(g) {
  if (g.fly) return flight(g.fly, min(1, g.fly.t / g.fly.T));
  if (!g.holder) return null;
  const p = handPoint(g.holder),
    o = g.off;
  return o ? { x: p.x + o.x, y: p.y + o.y, h: p.h + o.h } : p;
}

// ---- Hógolyó ----
const FALL = 1.3;
function snowFight(g, dt) {
  const kids = g.kids.filter((o) => !o.hidden);
  for (const o of kids) {
    const foes = kids.filter((q) => q.team != o.team);
    o.t -= dt;
    o.crouch ??= 0;
    const enemy = foes.includes(o.target) ? o.target : (o.target = foes[0]);
    if (enemy) faceTo(o, enemy, dt, 5);
    switch (o.act) {
      case "make": // hógolyót gyúr
        o.crouch = toward(o.crouch, 1, dt * 3);
        setArm(o, 0, dt);
        if (o.t <= 0) Object.assign(o, { act: "aim", t: 0.55 });
        break;
      case "aim":
        o.crouch = toward(o.crouch, 0, dt * 3);
        setArm(o, -2.7, dt, 8);
        if (o.t > 0) break;
        if (enemy && !lineBlocked(o, enemy)) throwSnow(o, enemy);
        Object.assign(o, { act: "follow", t: 0.35 });
        break;
      case "follow": // a dobás lendülete
        setArm(o, -0.5, dt, 14);
        if (o.t <= 0) {
          Object.assign(o, { act: "idle", t: 0.6 + Math.random() * 1.8 });
          o.goal = jitter(o.home, 0.1);
        }
        break;
      default:
        o.crouch = toward(o.crouch, 0, dt * 3);
        setArm(o, 0, dt, 5);
        shuffle(o, o.goal ?? o.home, dt, g.kids);
        if (o.t <= 0 && foes.length) {
          o.target = foes[Math.floor(Math.random() * foes.length)];
          Object.assign(o, { act: "make", t: 0.9 });
        }
    }
    // a jobb kézzel dob; akit eltaláltak, egy pillanatra összehúzza magát
    o.arms = o.arm < -0.05 ? [o.arm, null] : null;
    if ((o.hit = max(0, (o.hit || 0) - dt)) > 0) o.arms = [-1.9, -1.9];
  }
}
function throwSnow(o, enemy) {
  const a = handPoint(o),
    b = jitter(enemy, 0.07),
    T = hypot(b.x - a.x, b.y - a.y) / 1.5,
    aim = groundH(b.x, b.y) + 0.11;
  G.snowballs.push({
    ...a,
    by: o,
    vx: (b.x - a.x) / T,
    vy: (b.y - a.y) / T,
    vh: (aim - a.h) / T + (FALL * T) / 2,
  });
}
function stepSnow(dt, all) {
  if (!winterOn()) {
    G.snowballs = [];
    G.snowPuffs = [];
    return;
  }
  G.snowballs = G.snowballs.filter((b) => {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.vh -= FALL * dt;
    b.h += b.vh * dt;
    const ground = groundH(b.x, b.y),
      low = b.h - ground,
      kid = all.find(
        (o) =>
          o !== b.by &&
          !o.hidden &&
          low < 0.2 &&
          hypot(o.x - b.x, o.y - b.y) < 0.05,
      );
    if (kid && kid.play == "snowball") kid.hit = 0.4;
    if (!kid && low > 0.01 && !(low < 0.3 && intruder(b.x, b.y) < 0))
      return true;
    for (let k = 0; k < 7; k++) {
      const a = Math.random() * 2 * PI,
        s = 0.05 + Math.random() * 0.12;
      G.snowPuffs.push({
        x: b.x,
        y: b.y,
        h: max(b.h, ground + 0.01),
        vx: s * cos(a),
        vy: s * sin(a),
        vh: 0.1 + Math.random() * 0.2,
        t: 0.5,
      });
    }
    return false;
  });
  G.snowPuffs = G.snowPuffs.filter((p) => {
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vh -= FALL * dt;
    p.h = max(p.h + p.vh * dt, groundH(p.x, p.y));
    return p.t > 0;
  });
}

// ---- Rajz ----
// Helyi (u, v, h) → világpont; `slope`: a talaj emelkedése a világ x mentén.
const frame =
  (x, y, a, ground, slope = 0) =>
  (u, v, h) => {
    const dx = u * cos(a) - v * sin(a);
    return {
      x: x + dx,
      y: y + u * sin(a) + v * cos(a),
      h: ground + h + slope * dx,
    };
  };
// Fa szánkó: két, elöl felkunkorodó talp, ülőlécek; a kötél a kézből az
// elejéhez fut.
function drawSled(x, y, a, ground, slope, color) {
  const at = frame(x, y, a, ground, slope),
    tilt = -Math.atan(slope);
  for (const v of [-0.032, 0.032]) {
    rod(at(-0.085, v, 0.006), at(0.075, v, 0.006), color, 0.005);
    rod(at(0.075, v, 0.006), at(0.105, v, 0.03), color, 0.005);
    rod(at(0.105, v, 0.03), at(0.07, v, 0.034), color, 0.004);
    for (const u of [-0.055, 0.045])
      rod(at(u, v, 0.006), at(u, v, 0.034), color, 0.004);
  }
  rod(at(0.105, -0.032, 0.03), at(0.105, 0.032, 0.03), color, 0.004);
  for (let k = 0; k < 4; k++) {
    const p = at(-0.005, -0.03 + k * 0.02, 0.031);
    cube(p.x, p.y, p.h, 0.078, 0.008, 0.007, 0xc99a5b, a, 0, tilt);
  }
  return at(0.105, 0, 0.03);
}
// A húzó kéz: a figura kézcsontja (characters.js), modell nélkül becsült pont.
const grip = (o) =>
  o.hand && hypot(o.hand.x - o.x, o.hand.y - o.y) < 0.12
    ? o.hand
    : frame(
        o.x,
        o.y,
        o.heading,
        groundH(o.x, o.y) + (o.z || 0),
      )(-0.03, 0.03, o.child ? 0.1 : 0.16);
const SPOKES = 10;
function drawBike(o) {
  const at = frame(o.x, o.y, o.heading, groundH(o.x, o.y)),
    dark = 0x24282e,
    metal = 0xb9c0c7,
    bar = (a, b, k = o.color, r = 0.0045) => rod(at(...a), at(...b), k, r);
  for (const u of [-0.078, 0.078]) {
    const rim = (i, r = WHEEL - 0.004) => {
      const q = (i * 2 * PI) / SPOKES - o.roll;
      return [u + r * cos(q), 0, WHEEL + r * sin(q)];
    };
    for (let i = 0; i < SPOKES; i++) bar(rim(i), rim(i + 1.15), dark, 0.004);
    for (let i = 0; i < 2; i++)
      bar(rim(i * 2.5), rim(i * 2.5 + 5), metal, 0.0014);
  }
  const rear = [-0.078, 0, WHEEL],
    crank = [-0.002, 0, 0.042],
    saddle = [-0.034, 0, 0.1],
    head = [0.054, 0, 0.098];
  bar(rear, crank);
  bar(rear, saddle, o.color, 0.0035);
  bar(crank, saddle);
  bar(crank, head);
  bar(saddle, head);
  bar([0.078, 0, WHEEL], [0.048, 0, 0.132], metal);
  bar([0.046, -0.038, 0.134], [0.046, 0.038, 0.134], dark, 0.004);
  const s = at(-0.036, 0, 0.1);
  cube(s.x, s.y, s.h, 0.02, 0.011, 0.01, dark, o.heading);
  for (const [i, v] of [
    [0, -0.017],
    [1, 0.017],
  ]) {
    const [u, h] = pedal(o.bike, i),
      p = at(u, v * 1.4, h - 0.004);
    bar([crank[0], v, crank[2]], [u, v, h], metal, 0.003);
    cube(p.x, p.y, p.h, 0.012, 0.01, 0.005, dark, o.heading);
  }
}
// A pedál helye (előre, magasság) a biciklis helyi síkjában; i: jobb, bal.
export const CRANK = [-0.002, 0.042, 0.017];
export function pedal(phase, i) {
  const a = -phase + i * PI;
  return [CRANK[0] + CRANK[2] * cos(a), CRANK[1] + CRANK[2] * sin(a)];
}
function drawHill() {
  // vízszintes rétegek a dőlt oldalakhoz, rajtuk a lejtő sima hólapja
  const N = 7,
    top = H.h / N;
  G.lift = groundH(H.x, H.y);
  for (let i = 0; i < N; i++) {
    const z = (i + 1) * top,
      back = -H.hu + (z * BANK) / H.h,
      front = H.hu - z / SLOPE,
      v = H.hv - (z * BANK) / H.h;
    cube(
      H.x + (back + front) / 2,
      H.y,
      i * top - (i ? 0 : 0.01),
      (front - back) / 2,
      v,
      top + (i ? 0 : 0.01),
      i == N - 1 ? SNOW : i % 2 ? 0xd3dde9 : 0xdce4ee,
    );
  }
  const run = H.hu - CREST[1],
    tilt = Math.atan(SLOPE),
    slab = (y, half, color, up) =>
      cube(
        H.x + CREST[1] + run / 2,
        y,
        H.h / 2 - 0.016 + up,
        hypot(run, H.h) / 2,
        half,
        0.016,
        color,
        0,
        0,
        tilt,
      );
  slab(H.y, H.hv - BANK + 0.03, SNOW, 0);
  // a szánkó kitaposott nyoma
  for (const v of [-0.032, 0.032]) slab(H.y - LANE + v, 0.006, 0xc4d0de, 0.001);
  G.lift = 0;
}
// A rét kitaposott körösvénye (nyáron föld, télen letaposott hó).
const PATH_STEP = 0.2;
function drawPath(near) {
  const n = Math.round(LOOP.L / PATH_STEP),
    color = winterOn() ? 0xd6dee8 : 0xd3bd8b;
  G.lift = groundH(MEADOW.x, MEADOW.y);
  for (let i = 0; i < n; i++) {
    const p = LOOP.at((i * LOOP.L) / n);
    if (near(p.x, p.y, 0.2, 14))
      cube(p.x, p.y, -0.009, 0.108, PATH_HALF, 0.0105, color, p.a);
  }
  G.lift = 0;
}
const STRIPE = 0xf6f3ea;
function drawBall(p, color) {
  // három egymásba tolt kockából gömbölyded, csíkos labda
  const r = 0.024,
    s = 0.016;
  cube(p.x, p.y, p.h - s, r, s, 2 * s, color);
  cube(p.x, p.y, p.h - s, s, r, 2 * s, color);
  cube(p.x, p.y, p.h - r, s, s, 2 * r, STRIPE);
}
// `near`: a renderer kiválogatása; `blocks`: takarja-e a szerelőt a domb.
export function drawKids(near, blocks = () => false) {
  if (!isNewTown()) return;
  drawPath(near);
  if (winterOn() && near(H.x, H.y, 1.6, 30)) {
    G.fading = blocks([H.x, H.y, H.a, H.hu, H.hv], H.h);
    drawHill();
    G.fading = false;
  }
  for (const o of G.people) {
    if (!o.play || o.hidden || !near(o.x, o.y, 0.5, 14)) continue;
    if (o.play == "bike") drawBike(o);
    if (o.play == "pull") {
      const c = o.rider,
        front = drawSled(c.x, c.y, c.heading, groundH(c.x, c.y), 0, o.color);
      rod(grip(o), front, ROPE, 0.003);
    }
    if (o.play == "hill") {
      const p = HILL.at(o.s - o.lag),
        u = p.x - H.x,
        slope = u > CREST[1] && u < H.hu && o.phase != "load" ? -SLOPE : 0,
        front = drawSled(
          p.x,
          p.y,
          p.a,
          groundH(p.x, p.y) + hillHeight(p.x, p.y),
          slope,
          o.color,
        );
      if (o.phase == "walk" || (o.phase == "load" && o.lag > 0.1))
        rod(grip(o), front, ROPE, 0.003);
    }
  }
  for (const g of G.kidGames) {
    const p = g.kind == "ball" && ballPoint(g);
    if (p && near(p.x, p.y, 0.1, 14)) drawBall(p, g.color);
  }
  for (const o of G.people)
    if (o.act == "aim" && !o.hidden && near(o.x, o.y, 0.1, 10)) {
      const p = handPoint(o);
      cube(p.x, p.y, p.h - 0.01, 0.011, 0.011, 0.022, 0xffffff);
    }
  for (const b of G.snowballs)
    if (near(b.x, b.y, 0.1, 10))
      cube(b.x, b.y, b.h - 0.011, 0.012, 0.012, 0.024, 0xffffff);
  for (const p of G.snowPuffs)
    if (near(p.x, p.y, 0.1, 10)) {
      const r = 0.009 * (0.4 + p.t);
      cube(p.x, p.y, p.h, r, r, 2 * r, 0xffffff);
    }
}
