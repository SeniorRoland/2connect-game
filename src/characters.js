// Szereplők: a csontvázas figurák illesztése a játék világába (Z felfelé, three-pozíció (x, −y, h)),
// lépésütem, guggolás. Betöltéskor nincs mellékhatás; a modelleket a setupCharacters() tölti be.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { G, worldRuns } from "./state.js";
import { damp } from "./camera.js";
import { turnToward } from "./movement.js";
import { world3 } from "./runtime.js";
import { groundH, isNewTown } from "./terrain.js";
import { near } from "./renderer.js";
import { pedal } from "./kids.js";
import { MAX_HUMANS } from "./population.js";
import { animWalk, resetPose, rigFromSkinned } from "./rig.js";
import { winterOn } from "./winter.js";
import { dressWinter } from "./winterwear.js";

// a modell méterben készül; ennyi világegység egy méter. A régi kockás figurák mérete: az autóhoz, oszlopokhoz, állatokhoz
// illik (a házak ehhez képest kicsik; a település újratervezése hozza egységes léptékre a világot)
export const METER = 0.18;
const UP = new THREE.Vector3(0, 0, 1),
  side = new THREE.Vector3(),
  ahead = new THREE.Vector3(),
  basis = new THREE.Matrix4();

// A modell Y-tengelye a világ +Z, előre-iránya (+Z) a játékbeli heading: (cos h, sin h), three-ban (cos h, −sin h).
// A `z` a talp magassága (a terep groundH-ja).
export function placeFigure(holder, x, y, heading, z = 0) {
  ahead.set(Math.cos(heading), -Math.sin(heading), 0);
  side.crossVectors(UP, ahead);
  basis.makeBasis(side, UP, ahead);
  holder.quaternion.setFromRotationMatrix(basis);
  holder.position.set(x, -y, z);
  holder.scale.setScalar(METER);
}

// lépésütem (rad/s) a világbeli sebességből; a petike 4,4 rad/m-es lépéshossza, felülről korlátozva.
// A szerelő 0,95-ös tempója a mostani léptékben futás: ott a lépés hosszabb (stride), így a talp alig csúszik.
export function stepRate(speedWorld) {
  return Math.min(16, (speedWorld / METER) * 4.4);
}
// lábkilengés: sétánál a petike 0,6-a, gyorsabb tempónál nagyobb lépés
export function stride(speedWorld) {
  return 0.6 + 0.15 * Math.min(1, Math.max(0, (speedWorld - 0.45) / 0.3));
}

// a szerelő guggol a kötéstálcánál és egy munkafázis után rövid ideig; ha közben elindul, feláll
export function crouchTarget(view, workUntil, now, speed = 0) {
  return view == "tray" || (now < workUntil && speed <= 0.05) ? 1 : 0;
}

// Guggolás k (0…1) mértékben: a felsőtest a csípő körül előredől, a comb közel vízszintesre emelkedik, a lábszár
// előre dől, a talp vízszintes és a helyén marad, a karok előre nyúlnak (a petike bow() és ülés-számítása alapján).
export function poseCrouch(r, k) {
  if (k < 0.001 || !r.hip[0]) return;
  const lean = 0.75 * k,
    a = 1.45 * k,
    knee = 2.55 * k,
    b = knee - a,
    thigh = r.hipH - r.kneeH,
    shin = r.kneeH - r.ankleH;
  r.inner.rotation.x += lean;
  r.inner.position.y +=
    r.hipH * (1 - Math.cos(lean)) +
    thigh * Math.cos(a) +
    shin * Math.cos(b) -
    thigh -
    shin;
  r.inner.position.z -=
    r.hipH * Math.sin(lean) + thigh * Math.sin(a) - shin * Math.sin(b);
  for (let i = 0; i < 2; i++) {
    r.hip[i].rotation.x -= lean + a;
    r.knee[i].rotation.x += knee;
    if (r.foot) r.foot[i].rotation.x -= b;
    r.sh[i].rotation.x = THREE.MathUtils.lerp(r.sh[i].rotation.x, -0.9, k);
  }
}

// Ülés (a petike-a-parkban Actor.animate és sitKnee szerint): a comb vízszintesen az ülésen, a csípő ízülete fél
// combnyival az ülés fölött, a térd annyira hajlik, hogy a lábszár a földig érjen, a talp vízszintes, a karok kissé előre.
// seatH: az ülőlap magassága a modell egységeiben (méter).
export function sitKnee(r, seatH) {
  if (!r.kneeH) return 1.45;
  const c = (seatH - 0.04) / r.kneeH;
  return c >= 1 ? 1.45 : Math.min(1.45, 1.5 - Math.acos(c));
}
// straight: kinyújtott láb (csúszdán).
export function poseSit(r, seatH, straight = false) {
  if (!r.hip[0]) return;
  const hy = seatH + (r.thighR || 0) + 0.02,
    knee = straight ? 0.15 : sitKnee(r, hy + 0.04);
  for (let i = 0; i < 2; i++) {
    r.hip[i].rotation.x = -Math.PI / 2;
    r.knee[i].rotation.x = knee;
    r.sh[i].rotation.x = -0.35;
    if (r.foot) r.foot[i].rotation.x = Math.PI / 2 - knee;
  }
  r.inner.position.y = hy - r.hipH;
  r.inner.position.z = -0.05;
}
// Biciklizés: az ülés magassága és a pedálok helye (kids.js) szerint mindkét
// láb csípő–térd–boka szöge kiszámolva, a kezek a kormányon.
export function poseBike(r, seatH, phase, unit) {
  if (!r.hip[0]) return;
  poseSit(r, seatH);
  const hy = r.inner.position.y + r.hipH,
    thigh = r.hipH - r.kneeH,
    shin = r.kneeH - r.ankleH;
  for (let i = 0; i < 2; i++) {
    const [u, h] = pedal(phase, i),
      dz = u / unit - r.inner.position.z - 0.03,
      dy = hy - (h / unit + r.ankleH),
      d = Math.min(Math.hypot(dz, dy), (thigh + shin) * 0.995),
      flex =
        Math.atan2(dz, dy) +
        Math.acos(
          clampCos((thigh ** 2 + d ** 2 - shin ** 2) / (2 * thigh * d)),
        ),
      knee =
        Math.PI -
        Math.acos(
          clampCos((thigh ** 2 + shin ** 2 - d ** 2) / (2 * thigh * shin)),
        );
    r.hip[i].rotation.x = -flex;
    r.knee[i].rotation.x = knee;
    if (r.foot) r.foot[i].rotation.x = flex - knee;
    r.sh[i].rotation.x = -1.15;
  }
}
const clampCos = (v) => Math.max(-1, Math.min(1, v));
// a pad ülőlapjának teteje (props.js bench) a modell egységeiben
const BENCH_SEAT = 0.095 / METER;

// lefuttatja a műveletet; ha az megváltoztatta a játékállapotot, a szerelő 1 másodpercig dolgozik (guggol)
export function markWork(fn, now = performance.now()) {
  const before = JSON.stringify([G.g, G.hand, G.start]);
  const result = fn();
  if (JSON.stringify([G.g, G.hand, G.start]) != before)
    G.workUntil = now + 1000;
  return result;
}

// ---------------------------------------------------------------- betöltés és képkockánkénti frissítés
// a szerelő és a járókelők modelljei; a járókelőkből MAX_HUMANS példány
// készül (a fájlonként egyszer letöltött GLB-ből, mindegyik saját
// geometriával, mert a rig a csontsúlyokat módosítja)
const FILES = ["szerelo", "jarokelo1", "jarokelo2", "jarokelo3", "jarokelo4"];
// a gyerekek a felnőtt modellek kicsinyített példányai
export const CHILD = 0.62;
G.figures = null;
// a régi kockás figurák csak sikertelen betöltés után rajzolódnak (betöltés közben nem villannak fel)
G.figuresFailed = false;
G.workUntil = 0;
G.walkSpeed = 0;
const motion = new WeakMap(),
  hand = new THREE.Vector3(),
  // FPS-ben ennél távolabbi figura nem látszik (≈ 110 m)
  FIGURE_FAR = 20;

// A GLB-k betöltése; betöltés közben nincs szereplő, hibánál a kockás figurák rajzolódnak.
export async function setupCharacters() {
  try {
    const loader = new GLTFLoader();
    const data = await Promise.all(
      FILES.map((n) =>
        fetch(import.meta.env.BASE_URL + "models/" + n + ".glb").then((r) => {
          if (!r.ok) throw Error(n + ": " + r.status);
          return r.arrayBuffer();
        }),
      ),
    );
    const order = [
      0,
      ...Array.from({ length: MAX_HUMANS }, (_, i) => 1 + (i % 4)),
    ];
    const gltfs = await Promise.all(
      order.map((k) => loader.parseAsync(data[k].slice(0), "")),
    );
    const rigs = gltfs.map((g) => {
      const r = rigFromSkinned(g),
        holder = new THREE.Group();
      holder.add(r.root);
      holder.visible = false;
      world3.add(holder);
      return r;
    });
    // a járókelők téli ruhája (winterwear.js); nyáron rejtve marad
    rigs.slice(1).forEach((r, i) => (r.winter = dressWinter(r.root, i)));
    G.figures = {
      worker: rigs[0],
      people: rigs.slice(1),
      amt: 0,
      phase: 0,
      crouch: 0,
    };
  } catch (e) {
    G.figuresFailed = true;
    console.warn(
      "A szereplők modelljei nem töltődtek be, a kockás figurák maradnak.",
      e,
    );
  }
}

// Glincs Titkos Akciója (glincs.js): a Glincs és a rendőrök modellje; csak a mód indításakor
// töltődik le. Hibánál a glincsui.js kockás figurái rajzolódnak.
const COPS = 6;
G.heistFigures = null;
G.heistFiguresFailed = false;
let heistLoading = null;
export const loadHeistFigures = () =>
  (heistLoading ??= (async () => {
    try {
      const loader = new GLTFLoader(),
        [glincs, cop] = await Promise.all(
          ["glincs", "rendor"].map((n) =>
            fetch(import.meta.env.BASE_URL + "models/" + n + ".glb").then(
              (r) => {
                if (!r.ok) throw Error(n + ": " + r.status);
                return r.arrayBuffer();
              },
            ),
          ),
        ),
        rigs = await Promise.all(
          [glincs, ...Array(COPS).fill(cop)].map((d) =>
            loader.parseAsync(d.slice(0), ""),
          ),
        ).then((list) =>
          list.map((g) => {
            const r = rigFromSkinned(g),
              holder = new THREE.Group();
            holder.add(r.root);
            holder.visible = false;
            world3.add(holder);
            return r;
          }),
        );
      G.heistFigures = {
        glincs: rigs[0],
        cops: rigs.slice(1),
        state: { amt: 0, phase: 0, crouch: 0 },
      };
    } catch (e) {
      G.heistFiguresFailed = true;
      heistLoading = null;
      console.warn(
        "A Glincs Titkos Akciója figurái nem töltődtek be, kockásak lesznek.",
        e,
      );
    }
  })());
function updateHeistFigures(dt) {
  const F = G.heistFigures,
    h = G.heist;
  if (!F) return;
  const holder = F.glincs.root.parent,
    s = F.state;
  // karácsonyfa-alakban a glincsui.js rajzolja
  holder.visible = !!h && G.mode == 2 && !G.ride && !h.tree.on;
  if (holder.visible) {
    placeFigure(
      holder,
      G.me.x,
      G.me.y,
      G.facing ?? G.angle,
      groundH(G.me.x, G.me.y),
    );
    // guggolva lépked is; munka közben is lehajol
    s.crouch = damp(
      s.crouch,
      h.work ? 1 : h.crouch ? (G.walkSpeed > 0.05 ? 0.55 : 0.9) : 0,
      8,
      dt,
    );
    pose(F.glincs, s, dt, G.walkSpeed, s.crouch);
  }
  F.cops.forEach((r, i) => {
    const o = h?.cops[i],
      at = r.root.parent;
    at.visible = !!o && (!isNewTown() || near(o.x, o.y, 0.8, FIGURE_FAR));
    if (!at.visible) return;
    let m = motion.get(o);
    if (!m) motion.set(o, (m = { heading: o.a, amt: 0, phase: i }));
    m.heading = turnToward(m.heading, o.a, dt, 9);
    placeFigure(at, o.x, o.y, m.heading, groundH(o.x, o.y));
    pose(r, m, dt, worldRuns() ? o.v : 0);
  });
}

// séta (amt: 0…1, phase: lépésfázis), állás közben enyhe karlengés
// sit: az ülőlap magassága a modell egységeiben (vagy false); straight: kinyújtott láb
// extra: { bike, unit, arms } – pedálfázis, a modell mérete a világban, és a
// két kar (jobb, bal) előírt szöge (null: a járásé marad)
function pose(
  r,
  s,
  dt,
  speed,
  crouch = 0,
  sit = false,
  straight = false,
  extra = {},
) {
  s.amt = damp(s.amt, speed > 0.05 ? 1 : 0, 9, dt);
  s.phase += dt * stepRate(speed);
  resetPose(r);
  animWalk(r, s.phase, s.amt * (1 - crouch), stride(speed));
  if (speed <= 0.05) {
    s.idle = (s.idle || 0) + dt;
    const b = Math.sin(s.idle * 2) * 0.04;
    r.sh[0].rotation.z += -0.05 - b * 0.5;
    r.sh[1].rotation.z += 0.05 + b * 0.5;
  }
  poseCrouch(r, crouch);
  if (sit) poseSit(r, sit === true ? BENCH_SEAT : sit, straight);
  if (extra.bike != null) poseBike(r, sit, extra.bike, extra.unit);
  extra.arms?.forEach((a, i) => {
    if (a != null) r.sh[i].rotation.set(a, 0, 0);
  });
  r.apply();
}

export function updateCharacters(dt) {
  updateHeistFigures(dt);
  const F = G.figures;
  if (!F) return;
  const worker = F.worker.root.parent;
  worker.visible = G.mode == 2 && !G.ride && !G.heist;
  if (worker.visible) {
    placeFigure(
      worker,
      G.me.x,
      G.me.y,
      G.facing ?? G.angle,
      groundH(G.me.x, G.me.y),
    );
    F.crouch = damp(
      F.crouch,
      crouchTarget(G.view, G.workUntil, performance.now(), G.walkSpeed),
      8,
      dt,
    );
    if (G.walkSpeed > 0.05) G.workUntil = 0;
    pose(F.worker, F, dt, G.walkSpeed, F.crouch);
  }
  const byFig = [];
  for (const o of G.people)
    if (!o.kind && !o.hidden && o.fig != null) byFig[o.fig] = o;
  F.people.forEach((r, i) => {
    const o = byFig[i],
      holder = r.root.parent;
    // a kamerától távoli vagy a szem mögötti figura nem mozog és nem rajzolódik
    holder.visible = !!o && (!isNewTown() || near(o.x, o.y, 0.8, FIGURE_FAR));
    if (!holder.visible) return;
    if (r.winter) r.winter.visible = winterOn();
    const want = (o.heading || 0) + (o.dir < 0 ? Math.PI : 0),
      scale = o.child ? CHILD : 1;
    let s = motion.get(o);
    if (!s) motion.set(o, (s = { heading: want, amt: 0, phase: i * 1.7 }));
    // a játszótéren (hinta, körhinta) gyorsabban fordul, hogy kövesse az eszközt
    s.heading = turnToward(s.heading, want, dt, o.playing || o.play ? 30 : 9);
    placeFigure(holder, o.x, o.y, s.heading, groundH(o.x, o.y) + (o.z || 0));
    holder.scale.setScalar(METER * scale);
    if (o.pitch) holder.rotateX(o.pitch); // előredőlés a szánkódombon
    const sit = o.sit || (o.sitH ? o.sitH / (METER * scale) : false);
    pose(
      r,
      s,
      dt,
      o.moving && worldRuns() ? (o.v ?? o.speed) : 0,
      o.crouch || 0,
      sit,
      o.legsOut,
      { bike: o.bike, unit: METER * scale, arms: o.arms },
    );
    // a szánkó kötele a kézből indul (kids.js)
    if (o.grip) {
      holder.updateMatrixWorld(true);
      r.handBones[0].getWorldPosition(hand);
      o.hand = { x: hand.x, y: -hand.y, h: hand.z };
    }
  });
}
