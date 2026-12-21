// Ég: a napfény árnyéka és a sodródó voxelfelhők, a petike-a-parkban mintájára.
// A számolás (shadowFrame, cloudPuffs, driftClouds, cloudFade) mellékhatás
// nélküli; a renderer-beállítás a setupSky-ban, a képkockánkénti frissítés az
// updateSky-ban. A napárnyék a minőségi szinttől függ (quality.js): 0-s
// szinten nincs, lassú gépen a játék magától visszavált.
import * as THREE from "three";
import { G } from "./state.js";
import { hemi, mesh, sun, world3 } from "./runtime.js";
import { applyDaytime } from "./daytime.js";
import { onQualityChange, shadowSize } from "./quality.js";

// Az árnyéktérkép legnagyobb felbontása és a fény iránya (három
// koordinátában, mint eddig a sun.position).
export const SHADOW_MAP = 2048;
// a napfény iránya a napszak szerint változik (daytime.js)
export const SUN_DIR = new THREE.Vector3(-4, 6, 9).normalize();
const SUN_DIST = 30;
// A felhők magassága (világegység), a sodródás sebessége és a körpálya fele.
export const CLOUD_H = 6,
  WIND = 0.25,
  CLOUD_SPAN = 25;
// Réteg: lásd layers.js. A talaj, az út és a fű nagy, lapos kockái nem
// vetnek árnyékot, így a térkép rajzolása olcsó marad.
export { SHADOW_LAYER } from "./layers.js";
import { SHADOW_LAYER } from "./layers.js";
// Az árnyéktérkép minden második képkockán frissül (integrált GPU-n is gyors).
export const SHADOW_EVERY = 2;

// Az árnyékkeret közepe és fél mérete: a kirajzolt körzet (izometrikusan a
// nagyítással nő, FPS-ben 12), a közép a képpontrácsra illesztve, hogy a
// kamera mozgásakor az árnyék széle ne vibráljon.
export function shadowFrame(focus, iso, scale) {
  const half = iso ? scale * 1.6 + 2 : 12,
    texel = (2 * half) / SHADOW_MAP,
    snap = (v) => Math.round(v / texel) * texel;
  return { x: snap(focus.x), y: snap(focus.y), half };
}

// Determinisztikus, kis felhőkészlet: minden felhő 3–7 lapos kockából áll.
export function cloudPuffs() {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 9 }, () => {
    const x = (rnd() * 2 - 1) * CLOUD_SPAN,
      y = (rnd() * 2 - 1) * CLOUD_SPAN,
      n = 3 + Math.floor(rnd() * 5);
    return {
      x,
      y,
      puffs: Array.from({ length: n }, (_, i) => ({
        dx: (i - n / 2) * 0.9 + rnd() * 0.6,
        dy: (rnd() - 0.5) * 1.4,
        h: CLOUD_H + rnd() * 0.5,
        a: 0.6 + rnd() * 0.6,
        b: 0.5 + rnd() * 0.5,
        l: 0.35 + rnd() * 0.3,
      })),
    };
  });
}

// Sodródás kelet felé; a pálya szélén túl a túloldalon tér vissza.
export function driftClouds(clouds, dt) {
  for (const c of clouds) {
    c.x += WIND * dt;
    if (c.x > CLOUD_SPAN) c.x -= 2 * CLOUD_SPAN;
  }
}

// A felhő átlátszatlansága. FPS-ben fent az égen látszik (mint a petikében).
// Felülnézetben a petike a kép közepén halványítja; itt a látott terület csak
// néhány egység, egy felhő az egész képet beborítaná, ezért ott nem látszik.
export const cloudFade = (iso) => (iso ? 0 : 0.9);

let clouds,
  cloudMeshes = [],
  shadows,
  frameNo = 0;
const box = new THREE.Object3D();

// A minőségi szint alkalmazása: napárnyék be/ki, térképméret.
export function applyQuality(level) {
  const size = shadowSize(level);
  sun.castShadow = size > 0;
  G.shadows = size > 0;
  if (size && sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.set(size, size);
    if (sun.shadow.map) {
      sun.shadow.map.dispose();
      sun.shadow.map = null;
    }
  }
  if (shadows) shadows.needsUpdate = true;
}

export function setupSky(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.003;
  Object.assign(sun.shadow.camera, { near: 1, far: SUN_DIST + 12 });
  // az árnyékkamera csak az árnyékvető réteget rajzolja
  sun.shadow.camera.layers.set(SHADOW_LAYER);
  renderer.shadowMap.autoUpdate = false;
  shadows = renderer.shadowMap;
  world3.add(sun.target);
  mesh.receiveShadow = true;
  onQualityChange(applyQuality);
  // felhőnként egy példánylista saját anyaggal (külön halványul); árnyékot
  // nem vetnek (a petikében sem: villódzna)
  clouds = cloudPuffs();
  const geometry = new THREE.BoxGeometry();
  cloudMeshes = clouds.map((c) => {
    const m = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshLambertMaterial({
        color: 0xffffff,
        emissive: 0xa9b6c0,
        transparent: true,
        opacity: 0.85,
      }),
      c.puffs.length,
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    world3.add(m);
    return m;
  });
}

// Képkockánként: a napfény és az árnyékkeret a fókuszt követi, a felhők
// sodródnak (now: a képkocka ideje ms-ban).
let previous = null;
export function updateSky(now, focus, iso, scale, d) {
  if (!clouds) return null;
  const dt =
    previous == null ? 0 : Math.min(0.1, Math.max(0, (now - previous) / 1000));
  previous = now;
  // ég, napfény, égbolt-fény a valós helyi idő szerint
  const light = applyDaytime(
    { scene: world3, sun, hemi, sunDir: SUN_DIR },
    ...(d ? [d] : []),
  );
  if (frameNo++ % SHADOW_EVERY == 0) shadows.needsUpdate = true;
  const f = shadowFrame(focus, iso, scale),
    cam = sun.shadow.camera;
  sun.target.position.set(f.x, -f.y, 0);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, SUN_DIST);
  if (cam.right != f.half) {
    Object.assign(cam, {
      left: -f.half,
      right: f.half,
      top: f.half,
      bottom: -f.half,
    });
    cam.updateProjectionMatrix();
  }
  driftClouds(clouds, dt);
  clouds.forEach((c, k) => {
    const m = cloudMeshes[k];
    c.puffs.forEach((p, i) => {
      box.position.set(c.x + p.dx, -(c.y + p.dy), p.h + p.l / 2);
      box.scale.set(2 * p.a, 2 * p.b, p.l);
      box.updateMatrix();
      m.setMatrixAt(i, box.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    // éjjel a felhő halványabb, hogy a csillagok átlátsszanak
    const want = cloudFade(iso) * (0.3 + 0.7 * light.daylight);
    c.op = c.op == null ? want : c.op + (want - c.op) * Math.min(1, dt * 3);
    m.material.opacity = c.op;
    // éjjel a felhő nem világít
    m.material.emissiveIntensity = 0.15 + 0.85 * light.daylight;
    m.visible = c.op > 0.02;
  });
  return light;
}
// A felhők példánylistái (a böngészőteszt ellenőrzi őket).
export const cloudMeshList = () => cloudMeshes;
