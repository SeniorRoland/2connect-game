// Élet a településen (10. szakasz): közlekedő autók, galambok a szökőkút
// körül, csobogó víz. Mellékhatás nélkül: a lépést a loop, a rajzot a
// renderer képkockája hívja; a hangokat G.soundEvents eseményként adja át
// az audio.js-nek.
import { G, worldRuns } from "./state.js";
import { LAYOUT } from "./layout.js";
import {
  mapHalf,
  roadDistance,
  roadHalf,
  roads,
  solidDistance,
} from "./town.js";
import { onSnow } from "./prints.js";
import { winterOn } from "./winter.js";
import { groundH, isNewTown } from "./terrain.js";
import { modelAt } from "./scenery.js";
import { glowAt } from "./streetlights.js";
import { cos, dist, sin } from "./runtime.js";
import {
  carSignal,
  pedGreen,
  signalPoles,
  stepSignals,
  stopAhead,
} from "./signals.js";

G.traffic = [];
G.birds = [];
G.drops = [];
G.soundEvents = [];
let ambientMap;
// A kombi mérete (cars.js), a szerelőhöz (≈ 0,32 magas, 1,8 m) igazítva:
// kb. 4,1 m hosszú, 1,6 m széles, 1,5 m magas; a kerék sugara 0,33 m.
export const CAR = {
  L: 0.37,
  W: 0.145,
  BELT: 0.15,
  ROOF: 0.27,
  R: 0.06,
  AXLE: 0.25,
};
const CAR_LEN = CAR.L,
  CAR_HALF = CAR.W,
  CRUISE = 0.9,
  EDGE = 14,
  // követés: FOLLOW középtávolságon belül megáll, FOLLOW + SLOW-tól lassít
  FOLLOW = 1.45,
  SLOW = 0.6,
  // a piros lámpa stopvonala előtt ennyi távolságon belül fékez
  STOP_SLOW = 0.6,
  // a rendőrautók aránya
  POLICE = 0.2;
// A kocsi kinézete: sofőr és 1–2 hátsó utas, néha rendőrautó. A szélen
// visszaérkező kocsi újat kap (look: a cars.js ebből tudja, hogy újraépítse).
function dress(car) {
  // Glincs Titkos Akciójában a járőrautókat a police.js adja
  car.police = !G.heist && Math.random() < POLICE;
  car.riders = 2 + (Math.random() < 0.5 ? 1 : 0);
  car.look = (car.look || 0) + 1;
  return car;
}
// A kocsi magassága és bólintása a lejtőn: a talaj az első és a hátsó
// tengelynél (a three-beli +y körüli negatív szög emeli az orrot, mint a
// szerelőautónál).
export function carPose(x, y, a) {
  const front = groundH(x + CAR.AXLE * cos(a), y + CAR.AXLE * sin(a)),
    back = groundH(x - CAR.AXLE * cos(a), y - CAR.AXLE * sin(a));
  return {
    z: (front + back) / 2,
    pitch: front != back ? -Math.atan2(front - back, 2 * CAR.AXLE) : 0,
  };
}
// A sofőrök (cenzúrázott) szövegei, ha a szerelő vagy a furgon elállja az utat.
export const CURSES = [
  "#@%&!",
  "Hé, nem látod, hogy jövök?!",
  "Menj már arrébb!",
  "Az áldóját!",
  "Ez nem zebra!",
  "Na mi lesz már?!",
  "%&@# szerelők!",
];

// Csak a térkép egyik szélétől a másikig futó utakon jár forgalom: a kocsi a
// szélen tűnik el, és a szélről érkezik.
export function throughRoads() {
  const atEdge = ([x, y]) => Math.max(Math.abs(x), Math.abs(y)) > EDGE;
  return roads()
    .map((r, i) => [r, i])
    .filter(([r]) => atEdge(r[0]) && atEdge(r[r.length - 1]))
    .map(([, i]) => i);
}
const roadLength = (road) =>
  road.reduce(
    (sum, p, i) =>
      i ? sum + Math.hypot(p[0] - road[i - 1][0], p[1] - road[i - 1][1]) : 0,
    0,
  );
// Jobb kéz szabály: a menetirány szerinti jobb sáv közepe. A rajzon a világ
// y tengelye tükrözött (three y = −y), így a jobb oldal a bal normál felé esik.
export function lanePoint(road, t, dir) {
  const position = Math.max(0, Math.min(1, t)) * (road.length - 1),
    index = Math.min(road.length - 2, Math.floor(position)),
    f = position - index,
    [ax, ay] = road[index],
    [bx, by] = road[index + 1],
    dx = bx - ax,
    dy = by - ay,
    length = Math.hypot(dx, dy) || 1,
    offset = (dir * roadHalf) / 2;
  return {
    x: ax + dx * f - (dy / length) * offset,
    y: ay + dy * f + (dx / length) * offset,
    a: Math.atan2(dy * dir, dx * dir),
  };
}
// A kocsi helyi koordinátái (u előre, v balra) egy ponthoz képest.
const local = (car, p) => {
  const dx = p.x - car.x,
    dy = p.y - car.y;
  return {
    u: dx * cos(car.a) + dy * sin(car.a),
    v: -dx * sin(car.a) + dy * cos(car.a),
  };
};
// Az előtte haladó (vagy álló) akadály: szerelő, furgon, másik kocsi.
const ahead = (car, p, room) => {
  const { u, v } = local(car, p);
  return u > 0 && u < room && Math.abs(v) < 0.32;
};
// A szerelő (furgon) a kocsi útjában: előtte, vagy a teste mellett olyan
// közel, hogy a kocsi elsodorná (akkor sem halad tovább, ha oldalról lépett
// mellé).
const inPath = (car, p, room, side) => {
  const { u, v } = local(car, p);
  return u > -CAR_LEN - side && u < room && Math.abs(v) < CAR_HALF + side;
};
// Egy pont a kocsi testében van-e (a szerelő és a furgon ütközéséhez).
// `from`: az előző hely; ha az is a kocsiban van, a távolodó lépés szabad.
export function trafficBlocks(p, margin, from) {
  const inside = (car, q) => {
    const { u, v } = local(car, q);
    return Math.abs(u) < CAR_LEN + margin && Math.abs(v) < CAR_HALF + margin;
  };
  return G.traffic.some(
    (car) =>
      inside(car, p) &&
      !(from && inside(car, from) && dist(p, car) > dist(from, car)),
  );
}
function resetAmbient() {
  ambientMap = G.g;
  G.traffic = [];
  G.birds = [];
  G.drops = [];
  if (!isNewTown()) return;
  const through = throughRoads();
  for (let i = 0; i < 4 && through.length; i++) {
    const road = through[i % through.length],
      dir = i % 2 ? -1 : 1,
      t = [0.15, 0.6, 0.85, 0.35][i];
    G.traffic.push(
      dress({
        i,
        road,
        dir,
        t,
        speed: CRUISE,
        cruise: CRUISE * (0.85 + 0.1 * i),
        color: 5 + i,
        ...lanePoint(roads()[road], t, dir),
      }),
    );
  }
  for (const f of fountains())
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2 + 0.4,
        r = 0.85 + (k % 3) * 0.12,
        home = { x: f.x + r * cos(a), y: f.y + r * sin(a) };
      G.birds.push({
        ...home,
        home,
        z: 0,
        a: a + 1.3,
        state: "idle",
        t: k * 0.37,
        vx: 0,
        vy: 0,
        vz: 0,
      });
    }
}
// Karácsonyi téma: varjak a hóban (a petike-a-parkban fauna5.js mintájára).
// Télen CROWS varjú ugrál és csipeget a havas helyeken, fele a főtér
// környékén; a közeledő szerelő vagy autó elől felrebbennek, és egy másik
// havas helyre szállnak. A téma váltásakor jönnek vagy mennek.
export const CROWS = 14,
  CROW_REACH = 0.8,
  CROW_RIDE_REACH = 1.3,
  // a szerelőtől legfeljebb ekkora távolságban ülő varjú károg
  CROW_HEAR = 6;
// Véletlen havas hely a középpont körül: nem szilárd tárgyon, nem fán vagy
// hálózati ponton, és (ha van) a fenyegetéstől legalább 2-re.
export function crowSpot(center, radius, away) {
  const lim = mapHalf * 0.92;
  for (let k = 0; k < 500; k++) {
    const x = Math.max(
        -lim,
        Math.min(lim, center.x + (Math.random() * 2 - 1) * radius),
      ),
      y = Math.max(
        -lim,
        Math.min(lim, center.y + (Math.random() * 2 - 1) * radius),
      );
    if (
      onSnow(x, y) &&
      solidDistance(x, y) > 0.15 &&
      !(G.g.trees || []).some(([tx, ty]) => Math.hypot(tx - x, ty - y) < 0.2) &&
      !G.g.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 0.4) &&
      !(away && Math.hypot(away.x - x, away.y - y) < 2)
    )
      return { x, y };
  }
  return null;
}
function syncCrows() {
  const on = winterOn(),
    have = G.birds.some((b) => b.kind == "crow");
  if (!on && have) G.birds = G.birds.filter((b) => b.kind != "crow");
  if (!on || have) return;
  const plaza = isNewTown() && LAYOUT.props.find((p) => p.type == "plaza");
  for (let k = 0; k < CROWS; k++) {
    const home =
      (plaza && k % 2 == 0 && crowSpot(plaza, 4.5)) ||
      crowSpot({ x: 0, y: 0 }, mapHalf);
    if (!home) continue;
    G.birds.push({
      kind: "crow",
      ...home,
      home,
      z: 0,
      a: Math.random() * 6.28,
      state: "idle",
      t: Math.random() * 2,
      vx: 0,
      vy: 0,
      vz: 0,
    });
  }
}
// Károgás: CAW_MIN–CAW_MAX mp-enként a közeli varjak egyike szól (audio.js);
// a felrebbenő varjú is megszólalhat, de a károgások közt mindig szünet van.
const CAW_MIN = 8,
  CAW_MAX = 20;
let cawClock = 4,
  sinceCaw = 0;
function caw(b) {
  G.soundEvents.push({ type: "caw", x: b.x, y: b.y });
  cawClock = CAW_MIN + Math.random() * (CAW_MAX - CAW_MIN);
  sinceCaw = 0;
}
function stepCaws(dt) {
  sinceCaw += dt;
  if (!winterOn() || (cawClock -= dt) > 0) return;
  const here = G.ride ? G.van : G.me,
    near = G.birds.filter((b) => b.kind == "crow" && dist(b, here) < CROW_HEAR);
  if (near.length) caw(near[Math.floor(Math.random() * near.length)]);
  else cawClock = 2;
}
export const fountains = () =>
  isNewTown() ? LAYOUT.props.filter((p) => p.type == "fountain") : [];

export function stepTraffic(dt) {
  const list = G.traffic,
    reach = FOLLOW + SLOW,
    blockedBy = (a, b) => ahead(a, b, reach);
  for (const car of list) {
    if (car.patrol) continue; // a járőrautót a police.js vezeti
    const byPlayer =
        (!G.ride && inPath(car, G.me, 0.85, 0.14)) ||
        inPath(car, G.van, 0.95, 0.24),
      // a legközelebbi előtte haladó kocsi távolsága (kölcsönös takarásnál
      // a kisebb sorszámú mehet)
      gap = Math.min(
        Infinity,
        ...list
          .filter(
            (o) =>
              o !== car &&
              blockedBy(car, o) &&
              !(blockedBy(o, car) && car.i < o.i),
          )
          .map((o) => local(car, o).u),
      ),
      road = roads()[car.road],
      // piros (és sárga) lámpánál a stopvonal előtt megáll
      line = stopAhead(
        car.road,
        car.t * roadLength(road),
        car.dir,
        CAR_LEN,
        car.speed,
      ),
      // a zebrán (az úttesten) előtte átkelő gyalogost megvárja
      walker = G.people.some((o) => {
        if (o.sit || o.hidden) return false;
        const { u } = local(car, o);
        return (
          u > 0 &&
          u < CAR_LEN + 0.55 &&
          roadDistance(o.x, o.y, road) < roadHalf + 0.02
        );
      }),
      target =
        byPlayer || walker
          ? 0
          : car.cruise *
            Math.max(0, Math.min(1, (gap - FOLLOW) / SLOW, line / STOP_SLOW));
    // dudál és szitkozódik, amikor miatta kell megállnia (álló helyzetben
    // néhány másodpercenként újra)
    car.sayT = Math.max(0, (car.sayT || 0) - dt);
    car.honkT = Math.max(0, (car.honkT || 0) - dt);
    if (byPlayer && car.honkT <= 0) {
      car.honkT = 3.5 + Math.random() * 2;
      car.say = CURSES[Math.floor(Math.random() * CURSES.length)];
      car.sayT = 2.2;
      G.soundEvents.push({
        type: "honk",
        x: car.x,
        y: car.y,
        twice: Math.random() < 0.5,
      });
    }
    if (!byPlayer) car.honkT = Math.min(car.honkT, 0.6);
    car.speed +=
      Math.sign(target - car.speed) *
      Math.min(Math.abs(target - car.speed), 1.6 * dt);
    car.t += (car.dir * car.speed * dt) / roadLength(road);
    car.spin = ((car.spin || 0) + (car.speed * dt) / CAR.R) % (Math.PI * 2);
    if (car.t > 1 || car.t < 0) {
      // a térkép szélén eltűnik, és egy másik átmenő úton érkezik vissza
      const through = throughRoads();
      car.road = through[(through.indexOf(car.road) + 1) % through.length];
      car.t = car.dir > 0 ? 0 : 1;
      dress(car);
    }
    Object.assign(car, lanePoint(roads()[car.road], car.t, car.dir));
  }
}
export function stepBirds(dt) {
  const threat = G.ride ? G.van : G.me;
  for (const b of G.birds) {
    if (b.kind != "crow" && winterOn()) continue; // télen nincs galamb
    const crow = b.kind == "crow",
      reach = crow
        ? G.ride
          ? CROW_RIDE_REACH
          : CROW_REACH
        : G.ride
          ? 0.9
          : 0.5;
    b.t -= dt;
    if (b.state == "idle") {
      if (b.t <= 0) {
        b.a += (Math.random() - 0.5) * 2.4;
        b.t = 0.6 + Math.random() * 1.8;
      }
      b.x += cos(b.a) * 0.05 * dt;
      b.y += sin(b.a) * 0.05 * dt;
      if (dist(b, b.home) > 0.22)
        b.a = Math.atan2(b.home.y - b.y, b.home.x - b.x);
      if (dist(b, threat) < reach) {
        // felrebben, a fenyegetéstől elfelé
        const away =
          Math.atan2(b.y - threat.y, b.x - threat.x) + (Math.random() - 0.5);
        Object.assign(b, {
          state: "fly",
          t: 4 + Math.random() * 2,
          a: away,
          vx: cos(away) * 0.9,
          vy: sin(away) * 0.9,
          vz: 0.55,
        });
        // a varjú másik havas helyre száll (ha talál), gyorsabban, magasabbra
        if (crow) {
          b.home = crowSpot(b, 6, threat) || b.home;
          b.vx *= 1.2;
          b.vy *= 1.2;
          b.vz = 0.8;
          // ijedtében is károg, ha az előző óta eltelt egy kis idő
          if (sinceCaw > 5 && Math.random() < 0.6) caw(b);
        }
        G.soundEvents.push({ type: "flap", x: b.x, y: b.y });
      }
    } else if (b.state == "fly") {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z = Math.min(crow ? 2 : 1.4, b.z + b.vz * dt);
      if (b.t <= 0) b.state = "return";
    } else {
      const dx = b.home.x - b.x,
        dy = b.home.y - b.y,
        d = Math.hypot(dx, dy),
        sp = Math.min(crow ? 1.1 : 0.9, d * 1.5 + 0.1);
      b.a = Math.atan2(dy, dx);
      if (d > 0.02) {
        b.x += (dx / d) * sp * dt;
        b.y += (dy / d) * sp * dt;
      }
      b.z = Math.max(0, b.z - Math.max(0.1, b.z) * 1.2 * dt);
      if (d < 0.03 && b.z < 0.01 && dist(b.home, threat) > reach + 0.2)
        Object.assign(b, { state: "idle", z: 0, t: 1 });
    }
  }
}
// Szökőkút: a felső csőből a felső medencébe, onnan az alsóba hulló cseppek.
const JET = 0.46,
  UPPER = 0.34,
  POOL = 0.1;
let jetClock = 0;
export function stepFountains(dt) {
  // télen a szökőkút nem működik (havas, díszített medence)
  const near = winterOn() ? [] : fountains().filter((f) => dist(f, G.me) < 12);
  // messziről érkezve nem pótolja a kimaradt cseppeket
  jetClock = Math.max(-0.1, jetClock - dt);
  while (jetClock < 0 && near.length) {
    jetClock += 0.03;
    for (const f of near) {
      const a = Math.random() * Math.PI * 2,
        b = Math.random() * Math.PI * 2,
        s = 0.12 + Math.random() * 0.08;
      G.drops.push({
        x: f.x,
        y: f.y,
        z: JET,
        vx: cos(a) * s,
        vy: sin(a) * s,
        vz: 0.5 + Math.random() * 0.12,
        floor: UPPER,
      });
      G.drops.push({
        x: f.x + cos(b) * 0.21,
        y: f.y + sin(b) * 0.21,
        z: UPPER,
        vx: cos(b) * 0.1,
        vy: sin(b) * 0.1,
        vz: 0.05,
        floor: POOL,
      });
    }
  }
  G.drops = G.drops.filter((d) => {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vz -= 1.6 * dt;
    d.z += d.vz * dt;
    return d.z > d.floor;
  });
}
export function stepAmbient(dt) {
  if (ambientMap !== G.g) resetAmbient();
  syncCrows();
  if (!worldRuns()) return;
  stepSignals(dt);
  stepTraffic(dt);
  stepBirds(dt);
  stepCaws(dt);
  stepFountains(dt);
}
// Rajz a renderer képkockájában (a díszletekhez hasonlóan dobozokból).
// [test, farok, fej, csőr, szárny, láb]
const PIGEON_LOOK = [
    0x9aa0a8, 0x6c7178, 0x6a6f8a, 0xe8a87c, 0x8a919a, 0xd9775a,
  ],
  CROW_LOOK = [0x1c1c22, 0x141418, 0x1a1a20, 0x3a3a3a, 0x24242c, 0x2a2a2a];
export function drawAmbient(near, t) {
  if (ambientMap !== G.g) return; // még az előző térkép szereplői
  for (const [i, b] of G.birds.entries()) {
    if (!near(b.x, b.y, 0.2)) continue;
    if (b.kind != "crow" && winterOn()) continue; // télen nincs galamb
    G.lift = groundH(b.x, b.y) + b.z;
    // a valós méretnél kicsit nagyobb, hogy felülről is látszódjon; a varjú
    // nagyobb, fekete, és csipegetés közben ugrál
    const crow = b.kind == "crow",
      flying = b.state != "idle" && b.z > 0.005,
      s = crow ? 2.6 : 1.8,
      hop = crow && !flying ? Math.max(0, sin(t * 3 + i * 1.3)) ** 8 * 0.02 : 0,
      at = modelAt(b.x, b.y, b.a),
      m = (u, v, h, w, d, l, k) =>
        at(u * s, v * s, h * s + hop, w * s, d * s, l * s, k),
      peck = flying ? 0 : Math.max(0, sin(t * 6 + i)) * 0.008,
      flap = flying ? sin(t * (crow ? 18 : 28) + i) * 0.012 : 0,
      [body, tail, head, beak, wing, leg] = crow ? CROW_LOOK : PIGEON_LOOK;
    m(0, 0, 0.008, 0.02, 0.012, 0.02, body); // test
    m(-0.026, 0, 0.016, 0.01, 0.008, 0.006, tail); // farok
    m(0.02, 0, 0.026 - peck, 0.008, 0.008, 0.014, head); // fej
    m(0.03, 0, 0.032 - peck, 0.004, 0.003, 0.004, beak); // csőr
    for (const side of [-1, 1]) {
      m(
        0,
        side * (flying ? 0.026 : 0.012),
        0.02 + flap,
        flying ? 0.014 : 0.016,
        flying ? 0.016 : 0.004,
        0.004,
        wing,
      ); // szárny
      if (!flying) m(0.004, side * 0.006, 0, 0.002, 0.002, 0.008, leg); // láb
    }
  }
  G.lift = 0;
  for (const d of G.drops) {
    if (!near(d.x, d.y, 0.1)) continue;
    G.lift = groundH(d.x, d.y);
    modelAt(d.x, d.y, 0)(0, 0, d.z, 0.006, 0.006, 0.012, 0x8fd8ff);
  }
  G.lift = 0;
}

// Közlekedési lámpák: oszlop, az érkező autók felé néző háromfényű fej és
// alatta, át az úton néző gyalogos jelző. Az égő fény világos, a többi sötét.
const LIGHTS = {
  red: [0xff3b2f, 0x3a1512],
  yellow: [0xffc531, 0x3a3010],
  green: [0x3dff6a, 0x10351a],
};
export function drawSignals(near) {
  for (const p of signalPoles()) {
    if (!near(p.x, p.y, 0.5)) continue;
    G.lift = groundH(p.x, p.y);
    const m = modelAt(p.x, p.y, p.face),
      light = carSignal(p.j, p.road);
    m(0, 0, 0, 0.016, 0.016, 0.46, 0x4b5258);
    m(0.022, 0, 0.33, 0.016, 0.032, 0.13, 0x1f2326);
    // az égő fény fénylő felület (éjjel is világít)
    const g = glowAt(p.x, p.y, p.face);
    ["red", "yellow", "green"].forEach((c, k) =>
      (c == light ? g : m)(
        0.04,
        0,
        0.42 - k * 0.04,
        0.005,
        0.015,
        0.026,
        LIGHTS[c][+(c != light)],
      ),
    );
    const walk = pedGreen(p.j, p.road),
      q = modelAt(p.x, p.y, p.ped),
      gq = glowAt(p.x, p.y, p.ped);
    q(0.02, 0, 0.2, 0.014, 0.024, 0.08, 0x1f2326);
    (walk ? q : gq)(0.036, 0, 0.245, 0.005, 0.014, 0.026, LIGHTS.red[+walk]);
    (walk ? gq : q)(0.036, 0, 0.21, 0.005, 0.014, 0.026, LIGHTS.green[+!walk]);
  }
  G.lift = 0;
}
