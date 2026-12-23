// Glincs Titkos Akciója: a kész pálya másolatán a Glincs lebontja a
// hálózatot. Az eredeti játék (G.g és a hely) a `h.home`-ban vár; amíg a mód
// tart, a runtime.js save() nem ír, a saveData() az eredetit adja.
import { G, ui } from "./state.js";
import { cos, dist, hide, save, saveData, say, sin } from "./runtime.js";
import { trace } from "./network.js";
import { init3dLook } from "./glincslook.js";
import { canOpenTicket } from "./ticket.js";
import { LAYOUT } from "./layout.js";
import { groundH, isNewTown } from "./terrain.js";
import { mapHalf } from "./town.js";
import { VAN } from "./van.js";
import { nearRear } from "./equipment.js";
import { exitPoint } from "./exit.js";
import { dogPoint } from "./population.js";
import { resetCamera } from "./camera.js";
import { release } from "./pointer.js";
import { buildGrid, buildRoads, clearSight } from "./nav.js";
import { callCops, scatter, staff, stepCars, stepCops } from "./police.js";
import { dismantle, itemsLeft, nodeTask, workTime, WORK } from "./dismantle.js";
import { freshMutter, moodOf, speak, stepMutter } from "./mutter.js";
import { disguised, freshTree, stepTree, switchTree } from "./disguise.js";
import {
  clearWanted,
  DOG,
  dogHears,
  freshWanted,
  LOST_AFTER,
  outside,
  sees,
  stepWanted,
  units,
} from "./wanted.js";

export const SACK = 3, // ennyi tárgy fér a zsákba
  LIVES = 3, // ennyiszer kaphatják el
  PENALTY = 60000, // elkapásonként (ms)
  // a futás majdnem kétszer olyan gyors, mint a járőrautó: üldözésből is
  // ki lehet szökni; az autója még ennél is gyorsabb
  SPEED = {
    walk: units(3.5),
    run: units(12),
    crouch: units(2),
    van: units(13),
  },
  CATCH = { cop: 0.24, car: 0.5, van: 0.62, time: 0.35 };
const OLD_KEY = "2connect.gta7"; // a mód első neve: a régi eredmények innen
export const RESULTS_KEY = "2connect.glincs",
  MAX_RESULTS = 10;
G.heist = null;
const bags = {}; // a morgolódás készletei, akciók között is

// Indítható-e: kész pálya, minden ház él, nincs nyitott hibajegy.
export const canHeist = () =>
  !G.heist && canOpenTicket() && G.g.edges.length > 0;

// Eredmények: nehézségenként a tíz legjobb (idő, aztán kevesebb észlelés).
export function readHeists(store) {
  try {
    store ??= globalThis.localStorage;
    const list = JSON.parse(
      store?.getItem(RESULTS_KEY) ?? store?.getItem(OLD_KEY) ?? "[]",
    );
    return Array.isArray(list)
      ? list.filter((r) => r && typeof r == "object" && isFinite(r.ms))
      : [];
  } catch {
    return [];
  }
}
export function addHeist(list, result) {
  const same = (r) => (r.level || null) == (result.level || null);
  return [
    ...list.filter((r) => !same(r)),
    ...[...list.filter(same), result]
      .sort((a, b) => a.ms - b.ms || a.spotted - b.spotted)
      .slice(0, MAX_RESULTS),
  ];
}
function record(result, store) {
  try {
    store ??= globalThis.localStorage;
    store.setItem(
      RESULTS_KEY,
      JSON.stringify(addHeist(readHeists(store), result)),
    );
  } catch {}
}

const PLACE = ["g", "me", "van", "angle", "hand", "start", "mode"];
export function startHeist() {
  if (!canHeist()) return false;
  save(); // az eredeti utolsó állapota; innentől a mentés áll
  const saved = JSON.stringify(saveData()),
    home = Object.fromEntries(PLACE.map((k) => [k, G[k]]));
  G.g = structuredClone(home.g);
  for (const k of ["tutor", "draft", "ticket"]) delete G.g[k];
  G.heist = {
    home,
    saved,
    total: itemsLeft(G.g),
    ms: 0,
    penalty: 0,
    caught: 0,
    sack: [],
    loot: [],
    piles: [],
    crouch: false,
    tree: freshTree(),
    mutter: freshMutter(bags),
    held: false,
    work: null,
    grip: 0,
    barked: 0,
    dogs: new WeakMap(),
    wanted: freshWanted(mapHalf / 14.8),
    cops: [],
    cars: [],
    grid: buildGrid(),
    roads: buildRoads(),
  };
  const spot = isNewTown() ? LAYOUT.spawn : null;
  G.van = spot ? { ...spot.van } : { x: -4.35, y: -0.39, a: 0 };
  G.me = spot ? { ...spot.me } : { x: -4.38, y: 0.12 };
  G.angle = spot ? spot.angle : 0;
  Object.assign(G, {
    hand: "",
    start: null,
    near: null,
    ride: false,
    doorOpen: false,
    planLayer: false,
    draftOn: false,
    vehicleSpeed: 0,
    wheelTurn: 0,
    workUntil: 0,
  });
  before = null;
  speak(G.heist.mutter, "start");
  resetCamera();
  scatter(G.heist, G.me);
  trace();
  init3dLook(true);
  hide();
  return true;
}
// Kilépés: az eredeti, érintetlen pálya jön vissza.
export function stopHeist() {
  const h = G.heist;
  if (!h) return;
  G.heist = null;
  G.traffic = G.traffic.filter((t) => !t.patrol);
  Object.assign(G, h.home, {
    ride: false,
    doorOpen: false,
    near: null,
    vehicleSpeed: 0,
    wheelTurn: 0,
    keys: {},
  });
  init3dLook(false);
  resetCamera();
  trace();
  save();
}

// A gyalogos sebesség (loop.js): a Glincs gyorsabban fut mindenkinél.
export const heistPace = (run) =>
  G.heist.crouch ? SPEED.crouch : run ? SPEED.run : SPEED.walk;
export function toggleCrouch() {
  if (!G.heist || G.ride || G.heist.tree.on) return;
  G.heist.crouch = !G.heist.crouch;
}
// Karácsonyfává változás és vissza (disguise.js).
export function toggleTree() {
  const h = G.heist;
  if (!h || G.ride) return false;
  if (!switchTree(h.tree)) {
    say("Még nincs elég erőd az átváltozáshoz.");
    return false;
  }
  Object.assign(h, { crouch: false, work: null });
  if (h.tree.on) speak(h.mutter, "toTree");
  return true;
}
// Be- és kiszállás: vezetés közben nincs guggolás és fa alak.
export function heistRide() {
  if (!G.heist) return;
  G.heist.crouch = false;
  G.heist.tree.on = false;
}

// Mit csinálna most a nyomva tartott E: { kind, label, time } vagy { why }.
export function heistTask() {
  const h = G.heist;
  if (!h || G.ride) return null;
  const task = nextTask(h);
  return h.tree.on && task?.time
    ? { why: "Fa alakban nem tudsz dolgozni: előbb változz vissza." }
    : task;
}
function nextTask(h) {
  const pile = h.piles.find((p) => dist(p, G.me) < 0.35);
  if (pile && h.sack.length < SACK)
    return { kind: "pick", label: "Zsákmány felvétele", time: 0.5, pile };
  if (h.sack.length && nearRear())
    return {
      kind: "unload",
      label: "Pakolás a Glincs-autóba (" + h.sack.length + ")",
      time: WORK.unload,
    };
  if (!G.near) return null;
  const task = nodeTask(G.g, G.near);
  if (!task.kind) return { why: G.near.id + ": " + task.why };
  if (task.kind != "splice" && h.sack.length >= SACK)
    return { why: "Tele a zsák: ürítsd ki a Glincs-autó hátuljánál." };
  return {
    ...task,
    node: G.near.id,
    label:
      task.kind == "splice"
        ? `K${task.edge}: ${task.count} kötés bontása`
        : task.kind == "cable"
          ? `K${task.edge} leszerelése`
          : G.near.id + ": doboz leszerelése",
    time: workTime(task),
  };
}
const keyOf = (t) => [t.kind, t.node, t.edge, t.pile?.x].join("|");
function finish(h, task) {
  if (task.kind == "unload") {
    h.loot.push(...h.sack);
    h.sack = [];
    G.soundEvents.push({ type: "door", x: G.van.x, y: G.van.y });
  } else if (task.kind == "pick") {
    const { items } = task.pile;
    h.sack.push(...items.splice(0, SACK - h.sack.length));
    h.piles = h.piles.filter((p) => p.items.length);
  } else {
    const item = dismantle(G.g, G.near);
    if (item) h.sack.push(item);
    trace();
  }
}
function stepWork(h, dt, moved) {
  const task = heistTask(),
    hold = h.held || !!G.keys.e;
  if (!hold) h.done = h.worked = false;
  if (!hold || h.done || moved || !task?.time) {
    // munka után tovább nyomva tartva nem szól
    if (hold && !h.done && !moved && task?.why) {
      if (!h.worked) say(task.why);
      h.done = true;
    }
    h.work = null;
    return;
  }
  const key = keyOf(task);
  if (h.work?.key != key) h.work = { key, t: 0, ...task };
  h.work.t += dt;
  // nyomva tartva a következő lépés is folytatódik
  if (h.work.t >= task.time) {
    h.work = null;
    h.worked = true;
    finish(h, task);
  }
}

// A Glincs, ahogy a rendőr látja. Autóban a kocsi látszik.
const target = (h) => {
  const p = G.ride ? G.van : G.me;
  return { x: p.x, y: p.y, crouch: h.crouch && !G.ride };
};
function stepDogs(h, dt, moved, run) {
  if (G.ride || h.tree.hid) return;
  const pace = moved ? (h.crouch ? "crouch" : run ? "run" : "walk") : "crouch";
  for (const o of G.people) {
    if (!o.dog || o.hidden) continue;
    const rest = (h.dogs.get(o) ?? 0) - dt;
    h.dogs.set(o, rest);
    const d = dogPoint(o);
    if (rest > 0 || !dogHears(dist(d, G.me), pace)) continue;
    h.dogs.set(o, DOG.rest);
    h.barked++;
    h.bark = { x: d.x, y: d.y, t: 1.6 };
    G.soundEvents.push({ type: "bark", x: d.x, y: d.y });
    callCops(h, G.me, DOG.call);
  }
  if (h.bark && (h.bark.t -= dt) <= 0) h.bark = null;
}
// Hozzáér-e rendőr a Glincshez (azonos szinten); mozgó autóból nem kapható el.
function gripped(h) {
  if (!h.wanted.stars || h.wanted.lost > 1) return false;
  const p = G.ride ? G.van : G.me;
  if (G.ride && Math.abs(G.vehicleSpeed) > 0.3) return false;
  const near = (c, r) =>
    dist(c, p) < r && Math.abs(groundH(c.x, c.y) - groundH(p.x, p.y)) < 0.15;
  return (
    h.cops.some((c) => near(c, G.ride ? CATCH.van : CATCH.cop)) ||
    h.cars.some((c) => near(c, G.ride ? CATCH.van + 0.2 : CATCH.car))
  );
}
export const heistTime = (h) => h.ms + h.penalty;
export const heistDone = (h) =>
  !itemsLeft(G.g) && !h.sack.length && !h.piles.length;
// Elkapás: a zsák tartalma ott marad, a Glincs az autójánál indul újra.
export function bust() {
  const h = G.heist;
  h.caught++;
  h.penalty += PENALTY;
  if (h.sack.length)
    h.piles.push({ x: G.me.x, y: G.me.y, items: h.sack.splice(0) });
  clearWanted(h.wanted);
  Object.assign(h, { work: null, grip: 0, crouch: false, held: false });
  h.tree.on = false;
  if (h.caught >= LIVES) return end(false);
  speak(h.mutter, "caught");
  if (!G.ride) {
    G.angle = G.van.a;
    G.me = { x: G.van.x, y: G.van.y };
  }
  G.ride = false;
  G.vehicleSpeed = 0;
  G.me = exitPoint() ?? { x: G.van.x, y: G.van.y - VAN.exitSide };
  scatter(h, G.me);
  G.until = 0;
  G.onHeist?.("caught", { left: LIVES - h.caught, pile: h.piles.length > 0 });
}
function end(won) {
  const h = G.heist,
    result = {
      date: new Date().toISOString(),
      town: G.g.town || "",
      level: G.g.difficulty || null,
      ms: Math.round(heistTime(h)),
      spotted: h.wanted.spotted,
      caught: h.caught,
    },
    left = h.total - h.loot.length;
  if (won) record(result);
  stopHeist();
  G.view = "menu"; // az eredeti pálya órája a panel megnyílásáig se járjon
  release();
  G.until = 0; // a játék közbeni üzenet ne takarja a panelt
  G.onHeist?.(won ? "won" : "lost", { ...result, left });
}

const heistMood = (h, p, moving, run) =>
  moodOf({
    ride: G.ride,
    moving,
    run,
    crouch: h.crouch,
    tree: h.tree.on,
    hid: h.tree.hid,
    chased: !!h.wanted.stars && h.wanted.lost < LOST_AFTER,
    stars: h.wanted.stars,
    outside: outside(h.wanted, p),
    dog: !!h.bark,
    notice: h.wanted.notice,
    work: h.work?.kind,
    full: h.sack.length >= SACK,
    left: itemsLeft(G.g),
  });

// Képkockánként, csak játék közben (panelnél, térképnél áll az idő).
let before = null;
export function stepHeist(dt, raw = dt, run = false) {
  const h = G.heist;
  if (!h || G.view != "play" || !ui.hidden) return (before = null);
  if (raw >= 0 && raw < 1) h.ms += raw * 1000;
  const p = target(h),
    moved = !!before && dist(before, p) > 0.02 * dt;
  before = p;
  G.doorOpen = !G.ride && h.sack.length > 0 && nearRear();
  if (stepTree(h.tree, dt)) say("Elfogyott az erőd: visszaváltoztál.");
  stepWork(h, dt, moved);
  staff(h, p);
  // az ambient.js új pályánál üríti a forgalmat: a járőrautók a végén vannak
  G.traffic = [...G.traffic.filter((t) => !t.patrol), ...h.cars];
  stepCops(h, dt);
  stepCars(h, dt, p);
  h.tree.hid = disguised(h.tree, {
    moved,
    // aki az előző lépésben látta, az átváltozást is látta
    seen: [...h.cops, ...h.cars].some((c) => c.sight != null),
    chased: !!h.wanted.stars && h.wanted.lost < LOST_AFTER,
  });
  stepDogs(h, dt, moved, run);
  const van = [G.van.x, G.van.y, G.van.a ?? 0, ...VAN.half],
    clear = (a, b) => clearSight(a, b, G.ride ? [] : [van]),
    looks = [...h.cops, ...h.cars]
      .map((c) => (c.sight = h.tree.hid ? null : sees(c, p, clear)))
      .filter((v) => v != null),
    event = stepWanted(
      h.wanted,
      dt,
      looks.length ? Math.min(...looks) : null,
      p,
    );
  if (event == "spotted") {
    G.soundEvents.push({ type: "siren", x: p.x, y: p.y });
    say("Észrevettek! Tűnj el a kék körből!");
    speak(h.mutter, "spotted");
  } else if (event == "cleared") {
    say("Leráztad őket. Ne vegyenek észre újra!");
    speak(h.mutter, "cleared");
  }
  stepMutter(h.mutter, dt, heistMood(h, p, moved, run));
  h.grip = gripped(h) ? h.grip + dt : 0;
  if (h.grip >= CATCH.time) return bust();
  if (heistDone(h)) {
    if (!h.wanted.stars) return end(true);
    if (!h.full) {
      h.full = true;
      say("Minden az autóban! Már csak a rendőröket kell leráznod.");
    }
  }
}
// Hány méterre van a kör széle (kifelé menet), a kijelzőhöz.
export function zoneEdge(h, p) {
  const z = h.wanted.zone;
  return z ? Math.max(0, z.r - dist(p, z)) / units(1) : 0;
}
// Az irány, amerre a kék körből a legrövidebb kifelé.
export const wayOut = (h, p) => {
  const z = h.wanted.zone,
    a = Math.atan2(p.y - z.y, p.x - z.x);
  return { x: cos(a), y: sin(a) };
};
