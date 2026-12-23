// Bevezető jelenet minden új játék előtt: a szerelőautó megérkezik az úton,
// a központ előtt betolat a kezdőhelyére, a szerelő kiszáll, és a hátsó
// ajtóhoz sétál; innen indul a játék. A valódi településen, a játék saját
// motorjával fut (G.view = "intro"), és bármikor kihagyható. Közben nincs
// mentés (runtime.js save): újratöltéskor a játék a kezdőhelyről folytatódik.
import { G } from "./state.js";
import { VAN } from "./van.js";
import { LAYOUT } from "./layout.js";
import { isNewTown } from "./terrain.js";
import { resetCamera } from "./camera.js";
import { save } from "./runtime.js";
import { carSignal, CYCLE, junctions } from "./signals.js";

const { van: PARK, me: STAND, angle: LOOK } = LAYOUT.spawn,
  LANE = 12.22, // az érkező utca (L2) jobb sávja, kelet felé
  FROM = -5,
  RADIUS = 1.15, // a balra kanyarodás íve a központ elé (az oszlop mellett)
  BEND = PARK.x - RADIUS, // itt kezdődik a kanyar
  LINE = BEND - FROM,
  ARC = (RADIUS * Math.PI) / 2,
  TOP = LANE - RADIUS;
export const DRIVE = LINE + ARC,
  BACK = PARK.y - TOP;
const CRUISE = 1.45,
  BEND_SPEED = 0.85,
  BACK_SPEED = 0.62,
  BRAKE = 1.1,
  STEER = Math.atan(VAN.wheelbase / RADIUS),
  // a vezetőüléstől az ajtón ki, a jelzőlámpa mögött a hátsó ajtóhoz
  WAY = [
    [PARK.x - VAN.driver[1], PARK.y - VAN.driver[0]],
    [2.86, 13.2],
    [2.86, 13.7],
    [STAND.x, STAND.y],
  ],
  WALK = 0.45,
  FADE = 0.4,
  PATIENCE = 4; // ennyit vár összesen az útjába kerülő járókelőkre

// A furgon helye és iránya az érkezés `s` ívhosszánál.
export function arrive(s) {
  if (s <= LINE) return { x: FROM + s, y: LANE, a: 0 };
  const t = (s - LINE) / RADIUS;
  return {
    x: BEND + RADIUS * Math.sin(t),
    y: LANE - RADIUS + RADIUS * Math.cos(t),
    a: -t,
  };
}
export const reversing = (s) => ({ x: PARK.x, y: TOP + s, a: PARK.a });
const smooth = (t) => t * t * (3 - 2 * t);

// A jelzőlámpa órája úgy indul, hogy a furgon zölden érjen a kereszteződésbe.
function greenOnArrival() {
  const road = LAYOUT.roads.length - 1, // L2
    j = junctions().find((j) => j.roads.includes(road));
  if (!j) return;
  for (let t = 0; t < CYCLE; t += 0.5)
    if (
      [2.5, 4, 6, 8, 9.5].every((d) => carSignal(j, road, t + d) == "green")
    ) {
      G.signalT = t;
      return;
    }
}
// Áll-e valaki (vagy autó) a furgon útjában; `dir`: előre 1, tolatva −1.
function wayBlocked(dir) {
  const { x, y, a } = G.van,
    ahead = (o) => {
      const dx = o.x - x,
        dy = o.y - y,
        u = (dx * Math.cos(a) + dy * Math.sin(a)) * dir;
      return (
        u > 0 &&
        u < 0.95 &&
        Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < 0.3
      );
    };
  return (
    (G.people || []).some((o) => !o.hidden && ahead(o)) ||
    (G.traffic || []).some(ahead)
  );
}

let root = null,
  state = null;
const cover = (v) => root?.style.setProperty("--dark", v);

export function startIntro() {
  if (!isNewTown()) return;
  state = { phase: "drive", s: 0, t: 0, v: CRUISE, waited: 0, beep: 0 };
  G.view = "intro";
  G.mode = 2;
  G.keys = {};
  G.near = undefined;
  G.ride = true;
  G.doorOpen = false;
  Object.assign(G.van, arrive(0));
  G.me = { x: G.van.x, y: G.van.y };
  G.angle = G.facing = 0;
  resetCamera();
  G.turn = G.camTurn = -0.6;
  G.scale = G.scaleWant = 2.9;
  greenOnArrival();
  if (root) root.hidden = false;
  cover(1);
}
// A játék kezdőállapota; a kihagyás is ide vezet.
export function endIntro() {
  if (G.view != "intro") return;
  state = null;
  G.me = { ...STAND };
  G.van = { ...PARK };
  G.angle = G.facing = LOOK;
  G.ride = false;
  G.phase = G.walkSpeed = G.vehicleSpeed = G.wheelTurn = 0;
  G.keys = {};
  resetCamera();
  G.mode = 1;
  G.view = "play";
  if (root) root.hidden = true;
  save();
}
const next = (phase) => Object.assign(state, { phase, s: 0, t: 0, v: 0 });

// A furgon haladása a szakasz végéig (`length`), fékezéssel; true, ha beért.
function roll(dt, length, top, dir) {
  let target = Math.min(
    top,
    Math.sqrt(2 * BRAKE * Math.max(0, length - state.s)) + 0.04,
  );
  if (state.waited < PATIENCE && wayBlocked(dir)) {
    target = 0;
    state.waited += dt;
  }
  const change = target - state.v;
  state.v +=
    Math.sign(change) * Math.min(Math.abs(change), (change < 0 ? 3 : 1.1) * dt);
  const step = Math.min(state.v * dt, length - state.s);
  state.s += step;
  G.vehicleSpeed = dir * state.v;
  G.wheelSpin += (dir * step) / 0.105;
  return length - state.s < 1e-6;
}
function steerTo(want, dt) {
  const d = want - G.wheelTurn;
  G.wheelTurn += Math.sign(d) * Math.min(Math.abs(d), 1.8 * dt);
}
function place(pose) {
  Object.assign(G.van, pose);
  G.me = { x: pose.x, y: pose.y };
  G.angle = pose.a;
}
// A szerelő útja a WAY töréspontjain, `s` megtett úttal.
export function walkOut(s) {
  for (let i = 1; i < WAY.length; i++) {
    const [ax, ay] = WAY[i - 1],
      [bx, by] = WAY[i],
      len = Math.hypot(bx - ax, by - ay);
    if (s < len)
      return {
        x: ax + ((bx - ax) * s) / len,
        y: ay + ((by - ay) * s) / len,
        a: Math.atan2(by - ay, bx - ax),
        done: false,
      };
    s -= len;
  }
  return { ...STAND, a: LOOK, done: true };
}

const phases = {
  drive(dt) {
    const turning = state.s > LINE - 0.35,
      done = roll(dt, DRIVE, turning ? BEND_SPEED : CRUISE, 1);
    place(arrive(state.s));
    const inBend = state.s > LINE - 0.1 && state.s < LINE + ARC - 0.15;
    steerTo(inBend ? -STEER : 0, dt);
    // közben a kép ráfordul a központra és közelebb megy
    const k = smooth(state.s / DRIVE);
    G.turn = -0.6 * (1 - k);
    G.scaleWant = 2.9 - 1.3 * k;
    if (done) next("shift");
  },
  shift(dt) {
    G.vehicleSpeed = 0;
    steerTo(0, dt);
    if (state.t > 0.5) next("back");
  },
  back(dt) {
    if ((state.beep -= dt) <= 0) {
      state.beep = 0.62;
      G.soundEvents?.push({ type: "beep", x: G.van.x, y: G.van.y });
    }
    const done = roll(dt, BACK, BACK_SPEED, -1);
    place(reversing(state.s));
    G.scaleWant = 1.6 - 0.35 * (state.s / BACK);
    if (done) next("stop");
  },
  stop() {
    G.vehicleSpeed = 0;
    if (state.t < 0.6) return;
    Object.assign(G.van, PARK);
    G.ride = false;
    G.me = { x: WAY[0][0], y: WAY[0][1] };
    G.angle = G.facing = Math.PI; // az ajtó felé, kifelé
    G.soundEvents?.push({ type: "door", x: G.van.x, y: G.van.y });
    next("walk");
  },
  walk(dt) {
    state.s += WALK * dt;
    const at = walkOut(state.s);
    G.me = { x: at.x, y: at.y };
    G.angle = at.a;
    G.walkSpeed = at.done ? 0 : WALK;
    G.phase = at.done ? 0 : G.phase + dt * 13;
    if (at.done) next("look");
  },
  look() {
    G.walkSpeed = 0;
    if (state.t > 0.7) next("fade");
  },
  fade() {
    if (state.t > FADE) endIntro();
  },
};
// Képkockánként a loop.js hívja, amíg a bevezető tart.
export function stepIntro(dt) {
  if (G.view != "intro" || !state) return;
  state.t += dt;
  state.total = (state.total || 0) + dt;
  phases[state.phase](dt);
  if (!state) return;
  // áttűnés feketéből az elején, feketébe a végén
  cover(
    state.phase == "fade"
      ? Math.min(1, state.t / FADE)
      : Math.max(0, 1 - state.total / 0.7),
  );
}
// Kihagyás: Szóköz, Enter vagy Esc (keyboard.js), illetve kattintás.
export const introKey = (e) => {
  if (!["escape", " ", "enter"].includes(e.key.toLowerCase())) return;
  e.preventDefault();
  if (!e.repeat) endIntro();
};
export function setupIntro() {
  root = document.createElement("div");
  root.id = "intro";
  root.hidden = true;
  const skip = document.createElement("p");
  skip.textContent = G.touch
    ? "Kihagyás: koppints"
    : "Kihagyás: Szóköz vagy kattintás";
  root.append(skip);
  root.addEventListener("click", endIntro);
  document.body.append(root);
}
