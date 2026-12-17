// Szereplők: a csontvázas figurák illesztése a 2Connect világába (Z felfelé, three-pozíció (x, −y, h)),
// lépésütem, guggolás. Betöltéskor nincs mellékhatás; a modelleket a setupCharacters() tölti be.
import * as THREE from "three";
import { G } from "./state.js";

// a modell méterben készül; ennyi világegység egy méter
export const METER = 0.18;
const UP = new THREE.Vector3(0, 0, 1),
  side = new THREE.Vector3(),
  ahead = new THREE.Vector3(),
  basis = new THREE.Matrix4();

// A modell Y-tengelye a világ +Z, előre-iránya (+Z) a játékbeli heading: (cos h, sin h), three-ban (cos h, −sin h).
export function placeFigure(holder, x, y, heading) {
  ahead.set(Math.cos(heading), -Math.sin(heading), 0);
  side.crossVectors(UP, ahead);
  basis.makeBasis(side, UP, ahead);
  holder.quaternion.setFromRotationMatrix(basis);
  holder.position.set(x, -y, 0);
  holder.scale.setScalar(METER);
}

// lépésütem (rad/s) a világbeli sebességből; a petike 4,4 rad/m-es lépéshossza, felülről korlátozva
export function stepRate(speedWorld) {
  return Math.min(9, (speedWorld / METER) * 4.4);
}

// a szerelő guggol a kötéstálcánál és egy munkafázis után rövid ideig
export function crouchTarget(view, workUntil, now) {
  return view == "tray" || now < workUntil ? 1 : 0;
}

// Guggolás k (0…1) mértékben: a comb előre, a térd hátra hajlik, a talp vízszintes és a helyén marad, a karok előre nyúlnak.
export function poseCrouch(r, k) {
  if (k < 0.001 || !r.hip[0]) return;
  const a = 1.25 * k, knee = 2.1 * k, b = knee - a,
    thigh = r.hipH - r.kneeH,
    shin = r.kneeH - r.ankleH;
  for (let i = 0; i < 2; i++) {
    r.hip[i].rotation.x -= a;
    r.knee[i].rotation.x += knee;
    if (r.foot) r.foot[i].rotation.x -= b;
    r.sh[i].rotation.x = THREE.MathUtils.lerp(r.sh[i].rotation.x, -0.9, k);
  }
  r.inner.position.y += thigh * Math.cos(a) + shin * Math.cos(b) - thigh - shin;
  r.inner.position.z -= thigh * Math.sin(a) - shin * Math.sin(b);
}

// lefuttatja a műveletet; ha az megváltoztatta a játékállapotot, a szerelő 1 másodpercig dolgozik (guggol)
export function markWork(fn, now = performance.now()) {
  const before = JSON.stringify([G.g, G.hand, G.start]);
  const result = fn();
  if (JSON.stringify([G.g, G.hand, G.start]) != before) G.workUntil = now + 1000;
  return result;
}
