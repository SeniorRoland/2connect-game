// Utcai lámpák és a „világító” felületek. A lámpák helye (streetLamps) a
// statikus alaprajzból számolódik, mellékhatás nélkül. A fénylő felületek
// (izzó, toronyóra számlapja, közlekedési lámpa égő fénye) külön, fényt nem
// igénylő (MeshBasicMaterial) példánylistába kerülnek, így éjjel is
// világítanak; a közeli lámpák néhány pontfényt is kapnak (a fények száma
// állandó, így nincs árnyaló-újrafordítás). A három-objektumok csak a
// setupStreetLights-ban jönnek létre.
import * as THREE from "three";
import { G } from "./state.js";
import { LAYOUT } from "./layout.js";
import { roadDistance, roadHalf, solidDistance } from "./town.js";
import { groundH, isNewTown, rampAt } from "./terrain.js";
import { junctions, roadLength, roadPoint, signalPoles } from "./signals.js";

// A lámpaoszlop a járda külső szélén, az út tengelyétől LAMP_OFF-ra; a kar a
// kocsiút fölé nyúlik.
export const LAMP_OFF = 0.86,
  LAMP_STEP = 2.6,
  LAMP_H = 0.62,
  ARM = 0.2;
G.lamps = 0;
// Szürkületi küszöb: efölött égnek az utcai lámpák és az autók lámpái is.
export const LAMPS_ON = 0.05;
export const lampsLit = (lamps = G.lamps) => lamps > LAMPS_ON;
let cache;
export function streetLamps() {
  if (!isNewTown()) return [];
  if (cache) return cache;
  const out = [],
    avoid = [
      ...LAYOUT.poles,
      ...LAYOUT.pits,
      ...signalPoles().map((p) => [p.x, p.y]),
    ];
  LAYOUT.roads.forEach((R, ri) => {
    const len = roadLength(R);
    let side = ri % 2 ? 1 : -1;
    for (let s = 1.2; s < len - 0.6; s += LAMP_STEP) {
      side = -side;
      const q = roadPoint(R, s),
        nx = -q.ty * side,
        ny = q.tx * side,
        x = q.x + nx * LAMP_OFF,
        y = q.y + ny * LAMP_OFF;
      if (
        Math.max(Math.abs(x), Math.abs(y)) > 14.6 ||
        junctions().some((j) => Math.hypot(j.x - x, j.y - y) < 1.5) ||
        avoid.some(([ax, ay]) => Math.hypot(ax - x, ay - y) < 0.4) ||
        out.some((l) => Math.hypot(l.x - x, l.y - y) < 1.2) ||
        LAYOUT.roads.some(
          (o) => o !== R && roadDistance(x, y, o) < roadHalf + 0.25,
        ) ||
        solidDistance(x, y) < 0.15 ||
        rampAt(x, y)?.stairs
      )
        continue;
      // a kar az út felé (a lámpától befelé)
      out.push({ x, y, face: Math.atan2(-ny, -nx) });
    }
  });
  return (cache = out);
}

// ---- Fénylő felületek ----
const GLOW_MAX = 1500;
let glowMesh = null,
  glowCount = 0,
  lights = [];
const box = new THREE.Object3D(),
  tint = new THREE.Color();
// Fénylő kocka (a cube paramétereivel; G.lift-et is figyelembe veszi).
// Indítás előtt (Node-tesztben) nem rajzol.
// Node-tesztben a glowHooks.glow figyeli a fénylő kockákat.
export const glowHooks = {};
export function glow(x, y, h, a, b, l, col, r = 0, ty = 0) {
  if (glowHooks.glow) return glowHooks.glow(...arguments);
  if (!glowMesh || glowCount >= GLOW_MAX) return;
  box.position.set(x, -y, h + (G.lift || 0) + l / 2);
  box.rotation.set(0, ty, -r);
  box.scale.set(2 * a, 2 * b, l);
  box.updateMatrix();
  glowMesh.setMatrixAt(glowCount, box.matrix);
  glowMesh.setColorAt(glowCount++, tint.setHex(col));
}
// Egy modell helyi koordinátáiban (u előre, v balra) fénylő kocka.
export const glowAt = (x, y, a) => (u, v, h, w, d, l, k) =>
  glow(
    x + u * Math.cos(a) - v * Math.sin(a),
    y + u * Math.sin(a) + v * Math.cos(a),
    h,
    w,
    d,
    l,
    k,
    a,
  );
export function beginGlow() {
  glowCount = 0;
}
export function endGlow() {
  if (!glowMesh) return;
  glowMesh.count = glowCount;
  glowMesh.instanceMatrix.needsUpdate = true;
  if (glowMesh.instanceColor) glowMesh.instanceColor.needsUpdate = true;
}
// A pontfények száma a minőségi szinttől függ: az egyszerűbb grafikában 2.
export const LIGHTS = 4;
export function setupStreetLights(scene) {
  glowMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial({ toneMapped: false }),
    GLOW_MAX,
  );
  glowMesh.frustumCulled = false;
  glowMesh.count = 0;
  scene.add(glowMesh);
  lights = Array.from({ length: LIGHTS }, () => {
    const p = new THREE.PointLight(0xffd59a, 0, 2.6, 1.2);
    scene.add(p);
    return p;
  });
}

const POLE = 0x3d4449,
  BULB_ON = 0xffe3a3,
  BULB_OFF = 0xc9ccc8;
// A lámpák rajza és a közeli lámpák pontfénye (`focus`: a szerelő vagy az
// autó). A `near(x, y, r)` a kamera környéki kiválogatás.
export function drawStreetLamps(near, cube, focus) {
  const on = lampsLit(),
    shown = [];
  for (const l of streetLamps()) {
    if (!near(l.x, l.y, 0.6)) continue;
    G.lift = groundH(l.x, l.y);
    const c = Math.cos(l.face),
      s = Math.sin(l.face),
      at = (u, v) => [l.x + u * c - v * s, l.y + u * s + v * c];
    cube(l.x, l.y, 0, 0.02, 0.02, 0.06, POLE);
    cube(l.x, l.y, 0, 0.012, 0.012, LAMP_H, POLE);
    cube(
      ...at(ARM / 2, 0),
      LAMP_H - 0.012,
      ARM / 2 + 0.012,
      0.01,
      0.012,
      POLE,
      l.face,
    );
    cube(...at(ARM, 0), LAMP_H - 0.03, 0.045, 0.026, 0.022, POLE, l.face);
    glow(
      ...at(ARM, 0),
      LAMP_H - 0.038,
      0.036,
      0.02,
      0.008,
      on ? BULB_ON : BULB_OFF,
      l.face,
    );
    shown.push(l);
  }
  G.lift = 0;
  // a fókuszhoz legközelebbi égő lámpák pontfényt kapnak
  const count = G.quality?.level === 0 ? 2 : LIGHTS,
    nearest = on
      ? shown
          .map((l) => [Math.hypot(l.x - focus.x, l.y - focus.y), l])
          .sort((a, b) => a[0] - b[0])
          .slice(0, count)
      : [];
  lights.forEach((p, i) => {
    const hit = nearest[i]?.[1];
    p.intensity = hit ? 1.6 * G.lamps : 0;
    if (hit) {
      const x = hit.x + ARM * Math.cos(hit.face),
        y = hit.y + ARM * Math.sin(hit.face);
      p.position.set(x, -y, groundH(x, y) + LAMP_H - 0.08);
    }
  });
}
