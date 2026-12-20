// Szereplők: a csontvázas figurák illesztése a 2Connect világába (Z felfelé, three-pozíció (x, −y, h)),
// lépésütem, guggolás. Betöltéskor nincs mellékhatás; a modelleket a setupCharacters() tölti be.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { G } from "./state.js";
import { damp } from "./camera.js";
import { turnToward } from "./movement.js";
import { world3 } from "./runtime.js";
import { groundH } from "./terrain.js";
import { animWalk, resetPose, rigFromSkinned } from "./rig.js";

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
export function poseSit(r, seatH) {
  if (!r.hip[0]) return;
  const hy = seatH + (r.thighR || 0) + 0.02,
    knee = sitKnee(r, hy + 0.04);
  for (let i = 0; i < 2; i++) {
    r.hip[i].rotation.x = -Math.PI / 2;
    r.knee[i].rotation.x = knee;
    r.sh[i].rotation.x = -0.35;
    if (r.foot) r.foot[i].rotation.x = Math.PI / 2 - knee;
  }
  r.inner.position.y = hy - r.hipH;
  r.inner.position.z = -0.05;
}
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
// a járókelők modelljei; a padon ülőknek egy-egy újabb példány (ugyanazok a GLB-k)
const FILES = [
  "szerelo",
  "jarokelo1",
  "jarokelo2",
  "jarokelo3",
  "jarokelo4",
  "jarokelo2",
  "jarokelo3",
];
G.figures = null;
// a régi kockás figurák csak sikertelen betöltés után rajzolódnak (betöltés közben nem villannak fel)
G.figuresFailed = false;
G.workUntil = 0;
G.walkSpeed = 0;
const motion = new WeakMap();

// A GLB-k betöltése; betöltés közben nincs szereplő, hibánál a kockás figurák rajzolódnak.
export async function setupCharacters() {
  try {
    const loader = new GLTFLoader();
    const gltfs = await Promise.all(
      FILES.map((n) =>
        loader.loadAsync(import.meta.env.BASE_URL + "models/" + n + ".glb"),
      ),
    );
    const rigs = gltfs.map((g) => {
      const r = rigFromSkinned(g),
        holder = new THREE.Group();
      holder.add(r.root);
      holder.visible = false;
      world3.add(holder);
      return r;
    });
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

// séta (amt: 0…1, phase: lépésfázis), állás közben enyhe karlengés
function pose(r, s, dt, speed, crouch = 0, sit = false) {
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
  if (sit) poseSit(r, BENCH_SEAT);
  r.apply();
}

export function updateCharacters(dt) {
  const F = G.figures;
  if (!F) return;
  const worker = F.worker.root.parent;
  worker.visible = G.mode == 2 && !G.ride;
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
  const humans = G.people.filter((o) => !o.kind);
  F.people.forEach((r, i) => {
    const o = humans[i],
      holder = r.root.parent;
    holder.visible = !!o;
    if (!o) return;
    const want = (o.heading || 0) + (o.dir < 0 ? Math.PI : 0);
    let s = motion.get(o);
    if (!s) motion.set(o, (s = { heading: want, amt: 0, phase: i * 1.7 }));
    s.heading = turnToward(s.heading, want, dt, 9);
    placeFigure(holder, o.x, o.y, s.heading, groundH(o.x, o.y));
    pose(r, s, dt, o.moving && G.view == "play" ? o.speed : 0, 0, o.sit);
  });
}
