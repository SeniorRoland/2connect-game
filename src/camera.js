// Izometrikus kamera a petike-a-parkban mintájára: csillapított követés,
// áttűnő 90 fokos és szabad forgatás, húzással körülnézés, nagyítás.
// Tiszta logika a G mezőin (turn: cél, camTurn: aktuális szög, camAt: követett
// pont, pan: körülnézés eltolása, scaleWant: kért nagyítás); a bekötés a
// loop.js, renderer.js, keyboard.js, pointer.js dolga. Nem mentődik.
import { G } from "./state.js";
import { isoView } from "./movement.js";
import { groundH } from "./terrain.js";

export const CAM = {
  FOLLOW: 3,
  PAN_FOLLOW: 30,
  TURN: 7,
  ZOOM: 6,
  PAN_RETURN: 1.6,
  PAN_HOLD: 3,
  TILT: 0.66,
  PAN_MAX: 4,
  TURN_PX: 0.008,
  ZOOM_STEP: 0.18,
  ZOOM_MIN: 0.95,
  ZOOM_MAX: 4,
  ZOOM_DEFAULT: 2.05,
};
const QUARTER = Math.PI / 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// A sarok nézetek egész turn értékek. Sarokról a szomszédra lép, szabad
// szögből a nyíl irányában következő sarokra.
export function cornerStep(want, dir) {
  const r = Math.round(want);
  if (Math.abs(want - r) < 0.02) return r + dir;
  return dir > 0 ? Math.ceil(want) : Math.floor(want);
}
export function turnBy(dir) {
  G.turn = cornerStep(G.turn, dir);
}
// Középső gombos húzás: azonnal követi a kezet, jobbra húzás = → irány.
export function rotateBy(dxPx) {
  G.turn += (dxPx * CAM.TURN_PX) / QUARTER;
  G.camTurn = G.turn;
}
// Húzás képpontban → a nézőpont világbeli eltolása úgy, hogy a kép a kézzel
// mozogjon („megfogás”). A függőleges a nézet dőlése miatt nyúlik.
export function panDelta(dxPx, dyPx, camTurn, scale, H) {
  const a = isoView(camTurn),
    fx = Math.cos(a),
    fy = Math.sin(a),
    rx = -fy,
    ry = fx,
    u = (2 * (scale / 1.35)) / H,
    s = Math.sin(CAM.TILT);
  return {
    x: -rx * dxPx * u + (fx * dyPx * u) / s,
    y: -ry * dxPx * u + (fy * dyPx * u) / s,
  };
}
export function panBy(dxPx, dyPx) {
  const d = panDelta(dxPx, dyPx, G.camTurn, G.scale, G.H || innerHeight);
  let x = G.pan.x + d.x,
    y = G.pan.y + d.y;
  const l = Math.hypot(x, y);
  if (l > CAM.PAN_MAX) {
    x *= CAM.PAN_MAX / l;
    y *= CAM.PAN_MAX / l;
  }
  Object.assign(G.pan, { x, y, t: 0 });
}
// +1 = kicsinyítés (görgő lefelé, „−”), −1 = nagyítás („+”).
export function zoomStep(sign) {
  G.scaleWant = clamp(
    G.scaleWant + sign * CAM.ZOOM_STEP,
    CAM.ZOOM_MIN,
    CAM.ZOOM_MAX,
  );
}
// Kétujjas nagyítás: az ujjak távolságának aránya szerint, folyamatosan.
export function zoomBy(ratio) {
  G.scaleWant = clamp(G.scaleWant * ratio, CAM.ZOOM_MIN, CAM.ZOOM_MAX);
}
export function zoomReset() {
  G.scaleWant = CAM.ZOOM_DEFAULT;
}
export function resetCamera() {
  G.turn = G.camTurn = 0;
  G.camAt = null;
  G.pan = { x: 0, y: 0, t: 99 };
  G.scale = G.scaleWant = CAM.ZOOM_DEFAULT;
  G.camH = null;
}
// Képkockánként: a szög, a követett pont, a körülnézés és a nagyítás közelít
// a célhoz. Visszaadja a pontot, amire a kamera néz.
export function updateCamera(dt, target) {
  const pan = G.pan;
  pan.t += dt;
  if (pan.t > CAM.PAN_HOLD) {
    pan.x = damp(pan.x, 0, CAM.PAN_RETURN, dt);
    pan.y = damp(pan.y, 0, CAM.PAN_RETURN, dt);
  }
  G.camTurn = damp(G.camTurn, G.turn, CAM.TURN, dt);
  // A követett pont talajmagassága (teraszon) ugyanígy csillapítva.
  const h = groundH(target.x, target.y);
  G.camH = !G.camAt || G.camH == null ? h : damp(G.camH, h, CAM.FOLLOW, dt);
  if (!G.camAt) G.camAt = { x: target.x, y: target.y };
  else {
    const k = pan.t < 0.2 ? CAM.PAN_FOLLOW : CAM.FOLLOW;
    G.camAt.x = damp(G.camAt.x, target.x, k, dt);
    G.camAt.y = damp(G.camAt.y, target.y, k, dt);
  }
  G.scale = damp(G.scale, G.scaleWant, CAM.ZOOM, dt);
  return { x: G.camAt.x + pan.x, y: G.camAt.y + pan.y };
}
