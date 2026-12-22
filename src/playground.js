// Játszótér: az eszközök (hinta, csúszda, mérleghinta, homokozó, körhinta)
// helye és mozgása, a gyerekek játéka. A logika (stepPlayground, playKid)
// mellékhatás nélküli, a G.playground állapotot írja; a rajz
// (drawPlayground) a props.js játszótér-modelljéből hívódik. A szerelő
// egyetlen interakciója: az üres hintához lépve meglöki (meglendül).
import { G } from "./state.js";
import { EQUIPMENT, LAYOUT, PROP_FOOTPRINT } from "./layout.js";
export { EQUIPMENT };
import { isNewTown } from "./terrain.js";
import { cube } from "./renderer.js";

// Az eszközök a játszótér helyi koordinátáiban (u, v; props.js modelAt).
export const SWING_U = [0.45, 0.75],
  SWING_V = -0.35,
  SWING_TOP = 0.5,
  CHAIN = 0.34,
  SLIDE_V = 0.3,
  DECK = 0.27,
  SEESAW = [0.4, 0.5],
  SEESAW_ARM = 0.28,
  SEESAW_H = 0.09,
  SAND = [-0.75, -0.52],
  SAND_SPOTS = [
    [-0.86, -0.55],
    [-0.62, -0.47],
  ],
  CAROUSEL = [-0.08, -0.36],
  CAROUSEL_R = 0.1;
// a csúszda felülete (a lap teteje) u szerint
export const chuteH = (u) =>
  Math.max(0.03, 0.265 - (Math.max(u, -0.56) + 0.52) * 0.5625);

export const playgroundProp = () =>
  isNewTown() ? LAYOUT.props.find((p) => p.type == "playground") : null;
// helyi (u, v) → világ (x, y)
export function toWorld(u, v, p = playgroundProp()) {
  const c = Math.cos(p.a),
    s = Math.sin(p.a);
  return { x: p.x + u * c - v * s, y: p.y + u * s + v * c };
}
// világ (x, y) → helyi (u, v)
export function toLocal(q, p = playgroundProp()) {
  const c = Math.cos(p.a),
    s = Math.sin(p.a),
    dx = q.x - p.x,
    dy = q.y - p.y;
  return { u: dx * c + dy * s, v: -dx * s + dy * c };
}
export function freshPlayground() {
  return {
    swing: [0, 1].map(() => ({ angle: 0, amp: 0, phase: 0 })),
    seesaw: { tilt: 0, phase: 0 },
    carousel: { angle: 0, speed: 0 },
    taken: {},
  };
}
// a hinta ülésének helye és magassága (a lánc a felső rúdról lóg, a
// lengés síkja a helyi v irány)
export function swingSeatLocal(i) {
  const a = G.playground?.swing[i].angle || 0;
  return {
    u: SWING_U[i],
    v: SWING_V + CHAIN * Math.sin(a),
    h: SWING_TOP - CHAIN * Math.cos(a),
  };
}
export function swingSeat(i) {
  const s = swingSeatLocal(i);
  return { ...toWorld(s.u, s.v), h: s.h };
}
const seesawEnd = (i) => (i ? 1 : -1);
export function seesawSeatH(i) {
  return (
    SEESAW_H +
    0.01 +
    seesawEnd(i) * SEESAW_ARM * Math.sin(G.playground.seesaw.tilt)
  );
}
// Az állomások: fajta, sorszám, belépési pont (helyi) és a gyerek iránya.
export const STATIONS = [
  { kind: "swing", index: 0 },
  { kind: "swing", index: 1 },
  { kind: "slide", index: 0 },
  { kind: "seesaw", index: 0 },
  { kind: "seesaw", index: 1 },
  { kind: "sand", index: 0 },
  { kind: "sand", index: 1 },
  { kind: "carousel", index: 0 },
  { kind: "carousel", index: 1 },
];
const key = (st) => st.kind + st.index;
function entry(st) {
  const P = G.playground;
  switch (st.kind) {
    case "swing":
      return [SWING_U[st.index], SWING_V];
    case "slide":
      return [-0.97, SLIDE_V];
    case "seesaw":
      return [SEESAW[0] + seesawEnd(st.index) * SEESAW_ARM, SEESAW[1]];
    case "sand":
      return SAND_SPOTS[st.index];
    default: {
      const a = P.carousel.angle + st.index * Math.PI;
      return [
        CAROUSEL[0] + CAROUSEL_R * Math.cos(a),
        CAROUSEL[1] + CAROUSEL_R * Math.sin(a),
      ];
    }
  }
}
const busy = (kind) =>
  G.people.some(
    (o) => o.child && o.playing && o.station?.kind == kind && !o.hidden,
  );
// Az eszközök mozgása képkockánként (és a szerelő lökése).
export function stepPlayground(dt) {
  const P = (G.playground ??= freshPlayground()),
    p = playgroundProp();
  if (!p) return;
  P.swing.forEach((s, i) => {
    const rider = P.taken["swing" + i]?.playing;
    if (rider) s.amp = Math.min(0.6, s.amp + 0.25 * dt);
    else s.amp *= Math.exp(-0.35 * dt);
    // a szerelő meglöki az üres hintát
    if (!rider && !G.ride && G.me) {
      // (a hinta szilárd: a szerelő az ülés előtt vagy mögött áll meg)
      const q = toLocal(G.me, p);
      if (Math.abs(q.u - SWING_U[i]) < 0.15 && Math.abs(q.v - SWING_V) < 0.3)
        s.amp = Math.max(s.amp, 0.5);
    }
    s.phase += dt * 3.1;
    s.angle = s.amp * Math.sin(s.phase);
  });
  const ss = P.seesaw;
  if (busy("seesaw")) {
    ss.phase += dt * 2.2;
    ss.tilt = 0.22 * Math.sin(ss.phase);
  } else ss.tilt *= Math.exp(-3 * dt);
  const c = P.carousel;
  c.speed += ((busy("carousel") ? 1.3 : 0) - c.speed) * Math.min(1, dt * 0.8);
  c.angle += c.speed * dt;
}
// A gyerek viselkedése: szabad eszközt választ, odamegy, játszik vele,
// majd másikat választ. `leave`: menjen haza (az eszközt elengedi).
const pick = (list) => list[Math.floor(Math.random() * list.length)];
function release(o) {
  if (o.station) delete G.playground.taken[key(o.station)];
  Object.assign(o, {
    station: null,
    playing: false,
    phase: null,
    sitH: 0,
    z: 0,
    crouch: 0,
    legsOut: false,
    path: null,
  });
}
// ---- Kerülőút: a gyerek a tárgyak, a szülők és a szerelő körül megy ----
// Rácsos (CELL) szélességi keresés a játszótér helyi síkján; a tárgyban levő
// kezdő- és végpontot egyenes lépés köti a legközelebbi szabad cellához.
const CELL = 0.05,
  KID_CLEAR = 0.05,
  KID_GAP = 0.12;
const equipmentDistance = (u, v) =>
  Math.min(
    ...EQUIPMENT.map(([cu, cv, hu, hv]) => {
      const a = Math.abs(u - cu) - hu,
        b = Math.abs(v - cv) - hv;
      return a > 0 || b > 0
        ? Math.hypot(Math.max(a, 0), Math.max(b, 0))
        : Math.max(a, b);
    }),
  );
// `avoid`: kikerülendő szereplők helyi pontjai. Az útpontok [u, v] listája
// (az utolsó a cél), vagy null, ha nincs út.
export function kidRoute(from, to, avoid = []) {
  const [hu, hv] = PROP_FOOTPRINT.playground,
    nu = Math.round((2 * hu) / CELL) + 1,
    nv = Math.round((2 * hv) / CELL) + 1,
    at = (k) => [(k % nu) * CELL - hu, Math.floor(k / nu) * CELL - hv],
    open = ([u, v]) =>
      equipmentDistance(u, v) >= KID_CLEAR &&
      avoid.every((q) => Math.hypot(q.u - u, q.v - v) >= KID_GAP),
    free = Array.from({ length: nu * nv }, (_, k) => open(at(k))),
    nearest = ([u, v]) => {
      let best = -1,
        d = Infinity;
      free.forEach((ok, k) => {
        if (!ok) return;
        const [a, b] = at(k),
          e = Math.hypot(a - u, b - v);
        if (e < d) [best, d] = [k, e];
      });
      return best;
    },
    start = nearest(from),
    goal = nearest(to);
  if (start < 0 || goal < 0) return null;
  const prev = new Int32Array(nu * nv).fill(-1),
    queue = [goal];
  prev[goal] = goal;
  for (let i = 0; i < queue.length && prev[start] < 0; i++) {
    const k = queue[i],
      cu = k % nu;
    for (const [du, dv] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const n = k + du + dv * nu;
      if (cu + du < 0 || cu + du >= nu || n < 0 || n >= nu * nv) continue;
      if (!free[n] || prev[n] >= 0) continue;
      prev[n] = k;
      queue.push(n);
    }
  }
  if (prev[start] < 0) return null;
  const cells = [at(start)];
  for (let k = start; k != goal; ) cells.push(at((k = prev[k])));
  // a látható szakaszok összevonása
  const sees = (a, b) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.02);
      for (let i = 1; i < n; i++)
        if (
          !open([
            a[0] + ((b[0] - a[0]) * i) / n,
            a[1] + ((b[1] - a[1]) * i) / n,
          ])
        )
          return false;
      return true;
    },
    out = [cells[0]];
  for (let i = 0; i < cells.length - 1; ) {
    let j = cells.length - 1;
    while (j > i + 1 && !sees(cells[i], cells[j])) j--;
    out.push(cells[(i = j)]);
  }
  return [...out, to];
}
const others = (o) =>
  G.people.filter((q) => q !== o && q.area == "playground" && !q.hidden);
// Más szereplő van-e közvetlenül a gyerek előtt. Két úton levő gyerek közül a
// későbbi sorszámú enged, de egészen közel az elsőbbséget kapó is megáll.
function kidBlocked(o, x, y) {
  const close = (q, r) => {
      const d = Math.hypot(q.x - x, q.y - y);
      return d < r && d < Math.hypot(q.x - o.x, q.y - o.y);
    },
    rank = (q) => G.people.indexOf(q);
  return (
    (!G.ride && G.me && close(G.me, 0.13)) ||
    others(o).some(
      (q) =>
        !q.playing &&
        close(q, 0.1) &&
        !(q.child && q.moving && rank(o) < rank(q) && !close(q, 0.06)),
    )
  );
}
function plan(o, st) {
  const here = toLocal(o),
    avoid = [
      ...others(o).filter((q) => !q.playing),
      ...(!G.ride && G.me ? [G.me] : []),
    ].map((q) => toLocal(q));
  o.path =
    kidRoute([here.u, here.v], entry(st), avoid) ??
    kidRoute([here.u, here.v], entry(st));
}
// Egy lépés a belépési pont felé; igaz, ha odaért.
function approach(o, st, dt) {
  if (!o.path) plan(o, st);
  let step = o.speed * dt;
  while (o.path && step > 0) {
    const last = o.path.length < 2,
      [u, v] = last ? entry(st) : o.path[0],
      t = toWorld(u, v);
    let dx = t.x - o.x,
      dy = t.y - o.y;
    const d = Math.hypot(dx, dy);
    // a forgó körhinta belépési pontja közben odébb ment: utána a szélén
    if (last && st.kind == "carousel" && d > 0.2) {
      plan(o, st);
      if (o.path?.length > 1) return false;
    }
    // az eszközre fel- és a róla lelépés a tárgyon belül halad
    o.stepping = last || equipmentDistance(...Object.values(toLocal(o))) < 0.04;
    const f = Math.min(1, step / (d || 1)),
      x = o.x + dx * f,
      y = o.y + dy * f;
    if (d > 1e-6 && kidBlocked(o, x, y)) {
      // egy ideig vár, utána másfelé kerül
      if ((o.wait = (o.wait || 0) + dt) > 0.8) {
        o.wait = 0;
        o.path = null;
      }
      return false;
    }
    o.x = x;
    o.y = y;
    if (d > 1e-6) {
      o.heading = Math.atan2(dy, dx);
      o.moving = true;
      o.wait = 0;
    }
    if (d > step) return false;
    step -= d;
    if (last) return true;
    o.path.shift();
  }
  return false;
}
// Leszálláskor ne lépjen közvetlenül egy másik, úton levő gyerek mellé: az
// úton levők az eszközön játszókat nem kerülik.
const crowded = (o) =>
  others(o).some(
    (q) => q.child && !q.playing && Math.hypot(q.x - o.x, q.y - o.y) < 0.1,
  );
function place(o, u, v, heading) {
  const p = playgroundProp();
  Object.assign(o, toWorld(u, v, p));
  o.heading = p.a + heading;
}
export function playKid(o, dt, leave = false) {
  const P = G.playground,
    p = playgroundProp();
  o.moving = false;
  o.dir = 1;
  if (!o.station) {
    if (leave) return;
    if ((o.pause -= dt) > 0) return;
    const free = STATIONS.filter((st) => !P.taken[key(st)]);
    if (!free.length) return void (o.pause = 1);
    o.station = pick(free);
    P.taken[key(o.station)] = o;
    o.runs = 2 + Math.floor(Math.random() * 2);
  }
  const st = o.station;
  if (!o.playing) {
    // a tárgyakat kikerülve odamegy a belépési ponthoz
    if (leave) return release(o);
    if (!approach(o, st, dt)) return;
    o.path = null;
    o.playing = true;
    o.timer = 8 + Math.random() * 8;
    o.phase = st.kind == "slide" ? "climb" : null;
    o.clock = 0;
  }
  o.timer -= dt;
  o.clock += dt;
  switch (st.kind) {
    case "swing": {
      const s = swingSeatLocal(st.index);
      place(o, s.u, s.v, Math.PI / 2);
      o.sitH = s.h + 0.012;
      break;
    }
    case "seesaw": {
      const e = seesawEnd(st.index);
      place(o, SEESAW[0] + e * SEESAW_ARM, SEESAW[1], e > 0 ? Math.PI : 0);
      o.sitH = seesawSeatH(st.index) + 0.02;
      break;
    }
    case "sand":
      o.crouch = 1;
      o.heading =
        p.a + Math.PI / 2 + 0.6 * Math.sin(o.clock * 0.4 + st.index * 2);
      break;
    case "carousel": {
      const [u, v] = entry(st);
      place(o, u, v, P.carousel.angle + st.index * Math.PI + Math.PI / 2);
      o.z = 0.035;
      break;
    }
    case "slide":
      slide(o, dt);
      // a csúszdát a lecsúszás végén engedi el (a létrán nem fordul vissza)
      if (o.phase == "done" && (leave || !crowded(o))) {
        if (--o.runs > 0 && !leave) {
          o.playing = false;
          o.phase = null;
          o.legsOut = false;
          o.sitH = 0;
        } else release(o);
      }
      return;
  }
  if (leave || (o.timer <= 0 && !crowded(o))) {
    release(o);
    o.pause = 0.5 + Math.random();
  }
}
// Csúszda: fel a létrán, rövid állás a toronyban, lecsúszás ülve, kinyújtott
// lábbal, végül leszállás.
const CLIMB = 1.4,
  TOP = 0.5,
  GLIDE = 1.1,
  OFF = 0.4;
function slide(o, dt) {
  const t = o.clock;
  o.sitH = 0;
  o.legsOut = false;
  if (t < CLIMB) {
    const f = t / CLIMB;
    place(o, -0.97 + 0.19 * f, SLIDE_V, 0);
    o.z = DECK * f;
    o.moving = true;
    o.phase = "climb";
  } else if (t < CLIMB + TOP) {
    place(o, -0.72, SLIDE_V, 0);
    o.z = DECK;
    o.phase = "top";
  } else if (t < CLIMB + TOP + GLIDE) {
    const f = (t - CLIMB - TOP) / GLIDE,
      u = -0.58 + 0.5 * f * f;
    place(o, u, SLIDE_V, 0);
    o.z = 0;
    o.sitH = chuteH(u) + 0.012;
    o.legsOut = true;
    o.phase = "slide";
  } else if (t < CLIMB + TOP + GLIDE + OFF) {
    place(o, 0.0, SLIDE_V, 0);
    o.z = 0;
    o.phase = "off";
  } else o.phase = "done";
}

// ---- Rajz ----
const WOOD = 0x9a6a3c,
  METAL = 0x5a6470,
  RED = 0xd04a3a,
  YELLOW = 0xe0b030,
  BLUE = 0x3f8fd0,
  GREEN = 0x3f9a5a;
// Vékony rúd két helyi pont között (kis kockák sora).
function rod(m, a, b, n, w, k) {
  // a darabok egymásba érnek: a szakasz vetületével nagyobbak
  const du = Math.abs(b[0] - a[0]) / (2 * n),
    dv = Math.abs(b[1] - a[1]) / (2 * n),
    dh = Math.abs(b[2] - a[2]) / n;
  for (let i = 0; i < n; i++) {
    const f = (i + 0.5) / n;
    m(
      a[0] + (b[0] - a[0]) * f,
      a[1] + (b[1] - a[1]) * f,
      a[2] + (b[2] - a[2]) * f - w - dh / 2,
      w + du,
      w + dv,
      2 * w + dh,
      k,
    );
  }
}
// `m` a játszótér modelAt-je, `p` a díszlet (a körhinta forgó tárcsájához).
export function drawPlayground(m, p, hu, hv) {
  const P = (G.playground ??= freshPlayground());
  m(0, 0, -0.009, hu, hv, 0.012, 0xe2cf96);
  for (const s of [-1, 1]) {
    m(0, s * (hv - 0.02), 0, hu, 0.02, 0.04, WOOD);
    m(s * (hu - 0.02), 0, 0, 0.02, hv, 0.04, WOOD);
  }
  // bokrok a sarkokban
  for (const [u, v] of [
    [hu - 0.12, hv - 0.12],
    [-hu + 0.12, hv - 0.12],
  ]) {
    m(u, v, 0, 0.08, 0.08, 0.1, GREEN);
    m(u, v, 0.08, 0.05, 0.05, 0.05, 0x4fae66);
  }
  // Hinta: A-lábas keret, gumiburkolat, két lengő ülés lánccal.
  m(0.6, SWING_V, 0.002, 0.42, 0.2, 0.004, 0xb0523a);
  for (const u of [0.22, 0.98])
    for (const dv of [-1, 1])
      rod(
        m,
        [u, SWING_V + dv * 0.13, 0],
        [u, SWING_V, SWING_TOP],
        10,
        0.012,
        METAL,
      );
  m(0.6, SWING_V, SWING_TOP - 0.012, 0.39, 0.014, 0.014, METAL);
  for (let i = 0; i < 2; i++) {
    const s = swingSeatLocal(i);
    for (const du of [-0.045, 0.045])
      rod(
        m,
        [s.u + du, SWING_V, SWING_TOP - 0.01],
        [s.u + du, s.v, s.h + 0.01],
        8,
        0.004,
        0x333333,
      );
    m(s.u, s.v, s.h - 0.005, 0.06, 0.03, 0.012, i ? YELLOW : RED);
  }
  // Csúszda: torony tetővel és korláttal, létra, kék csúszólap peremmel.
  const T = -0.7;
  for (const du of [-1, 1])
    for (const dv of [-1, 1])
      m(T + du * 0.12, SLIDE_V + dv * 0.12, 0, 0.015, 0.015, 0.56, RED);
  m(T, SLIDE_V, DECK - 0.02, 0.14, 0.14, 0.02, WOOD);
  for (const dv of [-1, 1])
    m(T, SLIDE_V + dv * 0.125, DECK + 0.06, 0.13, 0.008, 0.008, WOOD);
  m(T, SLIDE_V, 0.56, 0.17, 0.17, 0.03, YELLOW);
  m(T, SLIDE_V, 0.59, 0.1, 0.1, 0.03, YELLOW);
  for (const dv of [-0.07, 0.07])
    m(-0.9, SLIDE_V + dv, 0, 0.01, 0.01, DECK + 0.08, WOOD);
  for (let j = 0; j < 4; j++)
    m(-0.9, SLIDE_V, 0.05 + j * 0.065, 0.01, 0.07, 0.01, WOOD);
  for (let j = 0; j < 14; j++) {
    const u = -0.55 + j * 0.034;
    m(u, SLIDE_V, chuteH(u) - 0.024, 0.018, 0.07, 0.024, BLUE);
    for (const dv of [-1, 1])
      m(
        u,
        SLIDE_V + dv * 0.07,
        chuteH(u) - 0.01,
        0.018,
        0.006,
        0.035,
        0x2f6fae,
      );
  }
  // a csúszda lába
  m(-0.1, SLIDE_V, 0, 0.012, 0.05, 0.03, RED);
  // Mérleghinta: billenő gerenda (szakaszokból), fogantyúk, ülőkék.
  const [SU, SV] = SEESAW,
    tilt = P.seesaw.tilt;
  m(SU, SV, 0, 0.035, 0.05, SEESAW_H - 0.01, METAL);
  for (let k = -6; k <= 6; k++) {
    const d = (k / 6) * (SEESAW_ARM + 0.04);
    m(
      SU + d * Math.cos(tilt),
      SV,
      SEESAW_H + d * Math.sin(tilt) - 0.008,
      0.03,
      0.03,
      0.016,
      YELLOW,
    );
  }
  for (const e of [-1, 1]) {
    const d = e * SEESAW_ARM,
      h = SEESAW_H + d * Math.sin(tilt);
    m(SU + d, SV, h + 0.005, 0.03, 0.035, 0.01, RED);
    m(SU + d - e * 0.05, SV, h, 0.006, 0.03, 0.07, METAL);
  }
  // Homokozó: fa keret, homok, vödör, lapát, homokvár.
  const [AU, AV] = SAND;
  m(AU, AV, 0.001, 0.24, 0.17, 0.02, 0xf0dca0);
  for (const s of [-1, 1]) {
    m(AU, AV + s * 0.18, 0, 0.26, 0.02, 0.05, WOOD);
    m(AU + s * 0.25, AV, 0, 0.02, 0.18, 0.05, WOOD);
  }
  m(AU + 0.12, AV + 0.08, 0.02, 0.022, 0.022, 0.035, RED);
  m(AU + 0.16, AV + 0.05, 0.02, 0.025, 0.006, 0.006, BLUE);
  m(AU - 0.02, AV + 0.09, 0.02, 0.04, 0.035, 0.03, 0xe0c47e);
  m(AU - 0.02, AV + 0.09, 0.05, 0.02, 0.018, 0.025, 0xe0c47e);
  // Körhinta: középoszlop, forgó (12-szögű) tárcsa, kapaszkodókeret.
  const [CU, CV] = CAROUSEL,
    c = Math.cos(p.a),
    sn = Math.sin(p.a),
    cx = p.x + CU * c - CV * sn,
    cy = p.y + CU * sn + CV * c,
    ang = p.a + P.carousel.angle;
  m(CU, CV, 0, 0.03, 0.03, 0.02, METAL);
  for (let k = 0; k < 3; k++) {
    const d = modelAtYaw(cx, cy, ang + (k * Math.PI) / 6);
    d(0, 0, 0.02, 0.14, 0.14, 0.015, k % 2 ? RED : YELLOW);
  }
  const d = modelAtYaw(cx, cy, ang);
  d(0, 0, 0.035, 0.012, 0.012, 0.11, METAL);
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2,
      u = 0.12 * Math.cos(a),
      v = 0.12 * Math.sin(a);
    d(u, v, 0.035, 0.006, 0.006, 0.09, METAL);
    rod(d, [u, v, 0.13], [0, 0, 0.145], 3, 0.005, METAL);
  }
}
// modelAt (scenery.js) mása: a scenery → network körkörös import elkerülésére
function modelAtYaw(x, y, a) {
  const c = Math.cos(a),
    s = Math.sin(a);
  return (u, v, h, w, d, l, k) =>
    cube(x + u * c - v * s, y + u * s + v * c, h, w, d, l, k, a);
}
