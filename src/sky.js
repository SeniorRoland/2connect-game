// Ég: a napfény árnyéka és a sodródó voxelfelhők.
// A számolás (shadowFrame, cloudPuffs, driftClouds) mellékhatás nélküli; a
// renderer-beállítás a setupSky-ban, a képkockánkénti frissítés az updateSky-ban.
import * as THREE from "three";
import { fps, mesh, sun, world3 } from "./runtime.js";

// Az árnyéktérkép felbontása (a petike mintájára) és a fény iránya (három
// koordinátában, mint eddig a sun.position).
export const SHADOW_MAP = 2048;
const SUN_DIR = new THREE.Vector3(-4, 6, 9).normalize(),
  SUN_DIST = 30;
// A felhők magassága (világegység), a sodródás sebessége és a körpálya fele.
export const CLOUD_H = 6,
  WIND = 0.25,
  CLOUD_SPAN = 25;
// Rétegek: lásd layers.js. A talaj, az út és a fű nagy, lapos kockái nem
// vetnek árnyékot, így a térkép rajzolása olcsó marad.
export { CLOUD_LAYER, SHADOW_LAYER } from "./layers.js";
import { CLOUD_LAYER, SHADOW_LAYER } from "./layers.js";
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

let clouds,
  cloudMeshRef,
  shadows,
  frameNo = 0;
const box = new THREE.Object3D();

export function setupSky(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.003;
  Object.assign(sun.shadow.camera, { near: 1, far: SUN_DIST + 12 });
  // az árnyékkamera csak a felhő- és az árnyékvető réteget rajzolja
  sun.shadow.camera.layers.set(CLOUD_LAYER);
  sun.shadow.camera.layers.enable(SHADOW_LAYER);
  renderer.shadowMap.autoUpdate = false;
  shadows = renderer.shadowMap;
  world3.add(sun.target);
  mesh.receiveShadow = true;
  fps.layers.enable(CLOUD_LAYER);
  clouds = cloudPuffs();
  const count = clouds.reduce((s, c) => s + c.puffs.length, 0);
  cloudMeshRef = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count,
  );
  cloudMeshRef.layers.set(CLOUD_LAYER);
  cloudMeshRef.castShadow = true;
  cloudMeshRef.frustumCulled = false;
  world3.add(cloudMeshRef);
}

// Képkockánként: a napfény és az árnyékkeret a fókuszt követi, a felhők
// sodródnak (now: a képkocka ideje ms-ban).
let previous = null;
export function updateSky(now, focus, iso, scale) {
  if (!clouds) return;
  const dt =
    previous == null ? 0 : Math.min(0.1, Math.max(0, (now - previous) / 1000));
  previous = now;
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
  let i = 0;
  for (const c of clouds)
    for (const p of c.puffs) {
      box.position.set(c.x + p.dx, -(c.y + p.dy), p.h + p.l / 2);
      box.scale.set(2 * p.a, 2 * p.b, p.l);
      box.updateMatrix();
      cloudMeshRef.setMatrixAt(i++, box.matrix);
    }
  cloudMeshRef.instanceMatrix.needsUpdate = true;
}
// A felhők példánylistája (a böngészőteszt réteget ellenőriz rajta).
export const cloudMesh = () => cloudMeshRef;
