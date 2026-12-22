import { G, worldRuns } from "./state.js";
import { VAN } from "./van.js";
import { roadHalf, roads, shoulderHalf, solidDistance } from "./town.js";
import { canMove, groundH, isNewTown, rampAt } from "./terrain.js";
import { LAYOUT, LEVEL_H } from "./layout.js";
import { cos, dist, sin } from "./runtime.js";
import { modelAt } from "./scenery.js";
import { rod } from "./renderer.js";
import { onOtherRoad, pedGreen, untilGreen, zebraAt } from "./signals.js";
import { dayLight, clockNow } from "./daytime.js";
import { PROP_FOOTPRINT, WINTER_PROPS } from "./layout.js";
import { winterOn } from "./winter.js";
import { winterColors } from "./winterwear.js";
import { settle } from "./collide.js";
import { makeKids, stepKids } from "./kids.js";
import {
  freshPlayground,
  playgroundProp,
  playKid,
  stepPlayground,
  toWorld,
} from "./playground.js";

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
// csomóponttól (az aknát kivéve), épülettől távol, és az előző helyéről támfal nélkül elérhető.
// Lépcsőre nem lép (az nem járda); rámpán átmegy.
export function clearPath(p, self) {
  return (
    (!self || canMove(self, p, false)) &&
    !(isNewTown() && rampAt(p.x, p.y)?.stairs) &&
    solidDistance(p.x, p.y) > 0.08 &&
    dist(p, G.van) > VAN.crowd &&
    dist(p, G.me) > (G.ride ? 0.58 : 0.16) &&
    !G.people.some((o) => o !== self && !o.hidden && dist(o, p) < 0.2) &&
    !G.g.trees.some(([x, y]) => Math.hypot(x - p.x, y - p.y) < 0.43) &&
    // az akna fedelén át lehet lépni (a kereszteződések sarkán is van)
    !G.g.nodes.some((n) =>
      n.t == "A"
        ? false
        : "HK".includes(n.t)
          ? Math.abs(n.x - p.x) < 0.55 && Math.abs(n.y - p.y) < 0.55
          : dist(n, p) < 0.29,
    )
  );
}
// Kutyák színe (bunda, világosabb folt) a petike-a-parkban mintájára.
const DOGS = [
  [0xc68642, 0x8a5a2b],
  [0x2b2b2b, 0xf0f0f0],
  [0xe6c27a, 0xb08850],
  [0xffffff, 0x8a5a2b],
];
// Padon ülők (a petike npcs.js „sit” szereplői): két véletlen padon egy-egy
// ember az ülőlap közepén, háttal a háttámlának (a pad helyi +v oldala).
function seatPeople() {
  if (!isNewTown()) return;
  const benches = LAYOUT.props.filter((p) => p.type == "bench");
  for (let k = 0; k < 2 && benches.length; k++) {
    const b = benches.splice(Math.floor(Math.random() * benches.length), 1)[0];
    G.people.push({
      kind: 0,
      sit: true,
      x: b.x + 0.01 * sin(b.a),
      y: b.y - 0.01 * cos(b.a),
      heading: b.a - Math.PI / 2,
      dir: 1,
      speed: 0,
      pause: 0,
      moving: false,
      shift: 0.4 + 0.3 * k,
    });
  }
}
// A pont a szereplő saját útján kívüli úttesten van-e (az út sorszáma, -1).
const crossing = (p, o) => (isNewTown() ? onOtherRoad(p, o.road) : -1);
// Mennyi idő alatt ér át a szereplő a `other` úton (0: nem ér át, mert a
// túloldalon nem folytatódik a járdája).
function crossTime(o, other, road, length) {
  const step = 0.02 / length;
  for (let k = 1, t = o.t; k < 200; k++) {
    t += o.dir * step;
    if (t < 0.08 || t > 0.92) return 0;
    if (crossing(sidewalkPoint(road, t, o.side), o) != other)
      return (k * 0.02) / o.speed;
  }
  return 0;
}
// Gyalogos zöld, és a következő autós zöldig (ráhagyással) át is ér.
const pedGreenFor = (z, other, need) =>
  pedGreen(z.j, other) && untilGreen(z.j, other) > need + 0.5;
// A szereplők legfeljebb ennyi GLB-figurát kapnak (characters.js).
// a karácsonyi árusokkal együtt (a figurák száma ennyi)
// (télen a főtéri vásárlókkal, sétálókkal, szánkózókkal és hógolyózókkal; a
// nyári gyerekek a csak téli szereplők figuráit kapják, lásd assignFigures)
export const MAX_HUMANS = 45;
// Az utcai járókelők: [fajta, sebesség, műszak, egyszerűbb grafikában is].
// A műszak a napszak (daylight 0…1) küszöbe: ennél világosabbnál van kint.
// A két kutyasétáltató és az állatok éjjel is kint vannak.
const STREET = [
  [0, 0.21, 0],
  [1, 0.26, 0],
  [0, 0.18, 0.35],
  [2, 0.29, 0],
  [0, 0.22, 0],
  [0, 0.19, 0.6],
  [0, 0.2, 0.25, true],
  [0, 0.23, 0.5, true],
];
function streetPeople() {
  // a régi (klasszikus) településen csak az eredeti hat szereplő jár
  for (let i = 0; i < (isNewTown() ? STREET.length : 6); i++) {
    const [kind, speed, shift, extra] = STREET[i],
      o = {
        road: i % roads().length,
        side: i % 2 ? -1 : 1,
        dir: i % 2 ? -1 : 1,
        kind,
        speed,
        shift,
        extra,
        pause: 0,
      };
    // két sétáló pórázon kutyát vezet
    if (i == 0 || i == 4)
      o.dog = {
        color: DOGS[Math.floor(Math.random() * DOGS.length)],
        lead: DOG_LEAD,
      };
    for (let t of [0.35, 0.45, 0.55, 0.65, 0.25, 0.75]) {
      o.t = t;
      Object.assign(o, sidewalkPoint(roads()[o.road], t, o.side));
      if (clearPath(o, o) && crossing(o, o) < 0) {
        G.people.push(o);
        break;
      }
    }
  }
}
// Véletlen szabad pont egy díszlet (tér, játszótér) helyi téglalapjában.
function spotIn(p, inset, self) {
  const [hu, hv] = PROP_FOOTPRINT[p.type];
  for (let k = 0; k < 40; k++) {
    const u = (Math.random() * 2 - 1) * (hu - inset),
      v = (Math.random() * 2 - 1) * (hv - inset),
      q = toWorld(u, v, p);
    if (clearPath(q, self && { ...self, ...q })) return q;
  }
  return null;
}
// Főtér: sétálgatók (céltól célig, ott elidőznek) és egy beszélgető pár.
function plazaPeople() {
  const p = isNewTown() && LAYOUT.props.find((q) => q.type == "plaza");
  if (!p) return;
  // az utolsó öt csak télen, a vásár idején (k >= 5)
  for (let k = 0; k < 10; k++) {
    const q = spotIn(p, 0.3);
    if (q)
      G.people.push({
        kind: 0,
        area: "plaza",
        wander: true,
        ...q,
        heading: Math.random() * 6.28,
        dir: 1,
        speed: 0.12 + 0.015 * k,
        pause: Math.random() * 3,
        shift: k < 5 ? 0.3 + 0.1 * k : 0.15 + 0.05 * (k - 5),
        extra: k == 2 || k == 4 || k == 9,
        winter: k >= 5,
      });
  }
  for (let k = 0; k < 20; k++) {
    const q = spotIn(p, 0.4),
      a = Math.random() * Math.PI,
      r = { x: q?.x + 0.24 * Math.cos(a), y: q?.y + 0.24 * Math.sin(a) };
    if (!q || !clearPath(r)) continue;
    G.people.push(
      {
        kind: 0,
        area: "plaza",
        ...q,
        heading: a,
        dir: 1,
        speed: 0,
        pause: 0,
        shift: 0.45,
      },
      {
        kind: 0,
        area: "plaza",
        ...r,
        heading: a + Math.PI,
        dir: 1,
        speed: 0,
        pause: 0,
        shift: 0.45,
        extra: true,
      },
    );
    break;
  }
}
// Karácsonyi árusok (csak télen kint): a bódé pultja mögött, a vevők felé
// (a bódé helyi −v iránya) nézve. Előttük vásárlók, a fenyő körül nézelődők.
function vendors() {
  if (!isNewTown()) return;
  for (const s of WINTER_PROPS.filter((p) => p.goods))
    for (const [u, shift] of [
      [-0.09, 0.2],
      [0.1, 0.35],
    ])
      G.people.push({
        kind: 0,
        area: "plaza",
        buyer: true,
        winter: true,
        ...toWorld(u, -0.34, s),
        heading: s.a + Math.PI / 2,
        dir: 1,
        speed: 0,
        pause: 0,
        shift,
        extra: shift > 0.3,
      });
  const tree = WINTER_PROPS.find((p) => p.type == "xmastree");
  if (tree)
    for (const [b, shift] of [
      [1.9, 0.2],
      [2.6, 0.3],
      [-1.2, 0.4],
    ])
      G.people.push({
        kind: 0,
        area: "plaza",
        winter: true,
        x: tree.x + 0.55 * Math.cos(b),
        y: tree.y + 0.55 * Math.sin(b),
        heading: b + Math.PI,
        dir: 1,
        speed: 0,
        pause: 0,
        shift,
        extra: b < 0,
      });
  for (const s of WINTER_PROPS.filter((p) => p.goods))
    G.people.push({
      kind: 0,
      area: "plaza",
      vendor: s.goods,
      winter: true,
      ...toWorld(0, 0.06, s),
      heading: s.a - Math.PI / 2,
      dir: 1,
      speed: 0,
      pause: 0,
      // a vásár este is nyitva: napszaktól függetlenül kint
      shift: 0,
    });
}
// Játszótér: két szülő a szélén figyel, négy gyerek játszik az eszközökön.
function playgroundPeople() {
  const p = playgroundProp();
  if (!p) return;
  for (const [u, v, shift] of [
    [1.1, -0.72, 0.4],
    [-0.3, 0.78, 0.55],
  ]) {
    const q = toWorld(u, v, p);
    G.people.push({
      kind: 0,
      area: "playground",
      ...q,
      heading: p.a,
      dir: 1,
      speed: 0,
      pause: 0,
      shift,
    });
  }
  [
    [-0.35, 0.0],
    [0.1, 0.05],
    [0.55, 0.12],
    [0.95, 0.2],
  ].forEach(([u, v], k) =>
    G.people.push({
      kind: 0,
      area: "playground",
      child: true,
      ...toWorld(u, v, p),
      heading: p.a,
      dir: 1,
      speed: 0.24 + 0.02 * k,
      pause: k * 0.7,
      shift: 0.45 + 0.08 * k,
      extra: k >= 2,
    }),
  );
}
// Kint van-e a szereplő a napszak (és a grafikai szint) szerint.
const wanted = (o, daylight) =>
  daylight >= (o.shift || 0) &&
  !(o.extra && G.quality?.level === 0) &&
  inSeason(o);
// Az évszakhoz kötött szereplők (`winter`, `summer`) a másikban nincsenek kint.
const inSeason = (o) => (!o.winter || winterOn()) && !(o.summer && winterOn());
// A figurák kiosztása állandó (elrejtéskor sem cserélődnek). A csak télen és
// a csak nyáron kint levő szereplők osztoznak a figurákon: egyszerre soha
// nincsenek kint, így a letöltött figurák száma nem nő.
function assignFigures() {
  const people = G.people.filter((o) => !o.kind),
    shared = [];
  let next = 0;
  for (const o of people)
    if (!o.summer) {
      o.fig = next++;
      if (o.winter) shared.push(o.fig);
    }
  for (const o of people) if (o.summer) o.fig = shared.shift() ?? next++;
}
let season;
export function walk(dt) {
  const daylight = dayLight(clockNow()).daylight;
  if (G.populationMap !== G.g) {
    G.populationMap = G.g;
    G.people = [];
    G.playground = freshPlayground();
    streetPeople();
    seatPeople();
    plazaPeople();
    vendors();
    playgroundPeople();
    G.people.push(...makeKids());
    assignFigures();
    // a játszó gyerekek szabad helyen jelennek meg (kids.js)
    for (const o of G.people) o.hidden = !!o.play || !wanted(o, daylight);
    season = winterOn();
  }
  // témaváltás: a másik évszak szereplői azonnal eltűnnek, és a megjelenő
  // téli tárgyakból (domb, fenyő, bódé) a szerelő kikerül
  for (const o of G.people) if (!inSeason(o)) o.hidden = true;
  if (season !== winterOn()) {
    season = winterOn();
    settle();
  }
  if (!worldRuns()) return;
  stepPlayground(dt);
  stepKids(dt, (o) => wanted(o, daylight));
  for (let o of G.people) {
    if (o.play) continue;
    const want = wanted(o, daylight);
    o.moving = false;
    if (o.hidden) {
      // visszatér (a helyén, ha az szabad)
      // az árus a (szilárd) bódéban áll
      if (want && (o.child || o.vendor || clearPath(o, o))) o.hidden = false;
      continue;
    }
    if (o.child) {
      playKid(o, dt, !want);
      if (!want && !o.station) o.hidden = true;
      continue;
    }
    if (o.area) {
      if (!want && (o.pause > 0 || !o.wander)) o.hidden = true;
      else areaStep(o, dt);
      continue;
    }
    if (o.sit) {
      if (!want) o.hidden = true;
      continue;
    }
    if (o.dog) dogStep(o, dt);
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
      p = sidewalkPoint(road, Math.max(0, Math.min(1, t)), o.side),
      // másik út úttestére lépne: csak zebrán, szabad jelzésnél, és ha a
      // túloldalon folytatódik a járdája; az átkelést nem hagyja félbe
      other = crossing(p, o),
      entering = other >= 0 && crossing(o, o) != other,
      z = entering && zebraAt(p, other),
      need = entering ? crossTime(o, other, road, length) : 0;
    if (entering && z && need && !pedGreenFor(z, other, need)) {
      o.pause = 0.3; // vár a zebra előtt
      o.waiting = true;
    } else if (
      t < 0.08 ||
      t > 0.92 ||
      (entering && (!z || !need)) ||
      !clearPath(p, o)
    ) {
      if (other >= 0 && !entering)
        o.pause = 0.2; // az úttesten nem fordul
      else {
        o.dir *= -1;
        o.pause = 0.65 + Math.random() * 1.5;
        // a műszak végén a fordulónál hazamegy
        if (!want) o.hidden = true;
      }
    } else {
      Object.assign(o, p, { t });
      o.moving = true;
      o.waiting = false;
    }
  }
}
// A téren lévők: a sétálgató céltól célig megy, ott elidőzik; az álldogáló
// (beszélgető, gyereket figyelő szülő) helyben marad, néha kicsit fordul.
function areaStep(o, dt) {
  if (!o.wander) {
    if ((o.pause -= dt) <= 0) {
      o.pause = 3 + Math.random() * 5;
      o.look = (Math.random() - 0.5) * 0.6;
    }
    o.heading +=
      ((o.base ??= o.heading) + (o.look || 0) - o.heading) *
      Math.min(1, dt * 2);
    return;
  }
  if ((o.pause -= dt) > 0) return;
  const p = LAYOUT.props.find((q) => q.type == o.area);
  if (!o.target) {
    o.target = spotIn(p, 0.3, o);
    if (!o.target) return void (o.pause = 1);
  }
  const dx = o.target.x - o.x,
    dy = o.target.y - o.y,
    d = Math.hypot(dx, dy),
    step = o.speed * dt;
  if (d <= step) {
    o.target = null;
    o.pause = 2 + Math.random() * 5;
    return;
  }
  const q = { x: o.x + (dx / d) * step, y: o.y + (dy / d) * step };
  o.heading = Math.atan2(dy, dx);
  if (!clearPath(q, o) || crossing(q, o) >= 0) {
    o.target = null;
    o.pause = 0.6;
    return;
  }
  o.x = q.x;
  o.y = q.y;
  o.moving = true;
}
// Pórázon vezetett kutya a sétáló helyi koordinátáiban (u előre, v balra):
// séta közben a gazdi előtt, a járda úttesttől távolabbi felén; a zebra
// előtt (várakozáskor vagy ha az előtte lévő pont már úttest) a gazdi
// mellé húzódik. A póráz egyetlen egyenes szakasz a kézből a nyakörvig.
export const DOG_LEAD = 0.17,
  DOG_SIDE = 0.07,
  DOG_H = 0.06,
  DOG_SCALE = 0.6;
const BESIDE = -0.03;
function dogHeading(o) {
  return (o.heading || 0) + (o.dir < 0 ? Math.PI : 0);
}
function dogAt(o, lead) {
  const a = dogHeading(o),
    // az úttest a járdán haladó jobbján (side·dir > 0) vagy balján van
    dv = (o.side || 1) * (o.dir || 1) * DOG_SIDE;
  return {
    x: o.x + lead * cos(a) - dv * sin(a),
    y: o.y + lead * sin(a) + dv * cos(a),
    a,
    u: lead,
    v: dv,
  };
}
// Úttesten van-e a kutya (a gazdi saját útján, vagy egy másikon, amelyen a
// gazdi éppen nem kel át).
function dogOnRoad(o, d) {
  if (!isNewTown()) return false;
  const other = onOtherRoad(d, o.road);
  return other >= 0 && crossing(o, o) != other;
}
function dogStep(o, dt) {
  const ahead = dogAt(o, DOG_LEAD),
    want = o.waiting || dogOnRoad(o, ahead) ? BESIDE : DOG_LEAD;
  o.dog.lead ??= DOG_LEAD;
  o.dog.lead +=
    Math.sign(want - o.dog.lead) *
    Math.min(Math.abs(want - o.dog.lead), dt * 0.5);
}
// A kutya helye: a póráz hossza (lead) szerint, de soha nem az úttesten.
export function dogPoint(o) {
  let lead = o.dog?.lead ?? DOG_LEAD,
    d = dogAt(o, lead);
  while (lead > BESIDE && dogOnRoad(o, d))
    d = dogAt(o, (lead = Math.max(BESIDE, lead - 0.02)));
  return d;
}
function leashDog(o, t, i) {
  const d = dogPoint(o),
    step = o.moving ? 0.03 * sin(t * 9 + i) : 0,
    [fur, patch] = o.dog.color,
    s = DOG_SCALE;
  G.lift = groundH(d.x, d.y);
  animal(modelAt(d.x, d.y, d.a), DOG_H, step, t, fur, patch, s);
  // a gazdi kezétől a kutya nyakörvéig egyetlen, egyenes szakasz (a két
  // végpont a saját talajmagasságán: rámpán is összeér)
  const ca = cos(d.a),
    sa = sin(d.a),
    at = (u, v, h, ground) => ({
      x: o.x + u * ca - v * sa,
      y: o.y + u * sa + v * ca,
      h: ground + h,
    }),
    hand = at(0.03, -0.075, 0.145, groundH(o.x, o.y)),
    collar = at(
      d.u + (DOG_H + 0.03) * s,
      d.v,
      (DOG_H + 0.07) * s,
      groundH(d.x, d.y),
    );
  G.lift = 0;
  rod(hand, collar, 0x7a2e2e, 0.004);
}
// Négylábú (macska, kutya): h a törzs magassága, k a bunda, light a has,
// s a méretarány (a GLB-figurákhoz: kutya ~0,6 m, macska ~0,35 m magas).
export function animal(m0, h, step, t, k, light, s = 1) {
  const m = (u, v, z, a, b, l, c) =>
    m0(u * s, v * s, z * s, a * s, b * s, l * s, c);
  for (let s of [-1, 1])
    for (let q of [-1, 1])
      m(q * (h * 0.77 + s * step * 0.45), s * 0.03, 0.009, 0.014, 0.012, h, k);
  m(0, 0, h, h * 1.17, 0.045, 0.067, k);
  m(-0.025, 0, h + 0.008, h * 0.45, 0.048, 0.022, light);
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
    h > 0.08 ? 0.062 : 0.103,
    k,
  );
}
// A kockás tartalék figura sálja és bojtos sapkája; u a test közepe, top a
// fejtető magassága.
function cubeWinterwear(m, { scarf, hat }, u, top) {
  m(u, 0, top - 0.1, 0.05, 0.054, 0.022, scarf);
  m(u + 0.052, 0.022, top - 0.155, 0.006, 0.012, 0.06, scarf);
  m(u, 0, top - 0.022, 0.053, 0.056, 0.04, hat);
  m(u, 0, top + 0.018, 0.014, 0.014, 0.022, 0xf6f3ee);
}
export function life(t) {
  for (let [i, o] of G.people.entries()) {
    if (o.hidden) continue;
    let { x, y, kind } = o,
      m = modelAt(x, y, (o.heading || 0) + (o.dir < 0 ? Math.PI : 0)),
      step = o.moving ? 0.03 * sin(t * 7 + i) : 0;
    if (o.dog) leashDog(o, t, i);
    G.lift = groundH(x, y) + (o.z || 0);
    if (o.child) {
      // gyerek (kockás figura csak sikertelen betöltésnél): kisebb, ülve lejjebb
      if (!G.figuresFailed) continue;
      const m0 = m,
        c = 0.62;
      G.lift += o.sitH ? Math.max(0, o.sitH - 0.11 * c) : 0;
      m = (u, v, h, a, b, l, k) =>
        m0(u * c, v * c, h * c, a * c, b * c, l * c, k);
    }
    let k = kind == 1 ? 0xdf8734 : 0x935335;
    if (!kind && o.sit) {
      // ülő kockás figura (csak sikertelen modellbetöltésnél)
      if (!G.figuresFailed) continue;
      const wear = winterOn() && winterColors(i),
        shirt = wear ? wear.coat : [0xd84350, 0x697ada][i % 2];
      for (let s of [-1, 1]) {
        m(0.05, 0.031 * s, 0.085, 0.05, 0.024, 0.024, 0x314769);
        m(0.1, 0.031 * s, 0.0, 0.024, 0.024, 0.09, 0x314769);
      }
      m(-0.01, 0, 0.1, 0.04, 0.057, 0.118, shirt);
      m(-0.01, 0, 0.22, 0.041, 0.046, 0.081, 0xf4bf91);
      if (wear) cubeWinterwear(m, wear, -0.01, 0.301);
      continue;
    }
    if (!kind) {
      if (!G.figuresFailed) continue;
      const wear = winterOn() && winterColors(i);
      let shirt = wear
          ? wear.coat
          : [0xd84350, 0x697ada, 0xffb536, 0x07a695][i % 4],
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
      if (wear) {
        // a kabát a csípő alá ér
        m(0, 0, 0.1, 0.05, 0.061, 0.147, wear.coat);
        cubeWinterwear(m, wear, 0, 0.33);
      }
    } else
      animal(
        m,
        kind == 1 ? 0.064 : 0.093,
        step,
        t,
        k,
        kind == 1 ? 0xf3bd7a : 0xb99d81,
        kind == 1 ? 0.35 : 0.5,
      );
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
