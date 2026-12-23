import { withoutKey } from "./touchmode.js";
import { resetCamera } from "./camera.js";
import * as THREE from "three";
import { G } from "./state.js";
import { $, ui } from "./state.js";
import { trace } from "./network.js";
import { LAYOUT } from "./layout.js";
import { isNewTown } from "./terrain.js";

export const world3 = new THREE.Scene(),
  fps = new THREE.PerspectiveCamera(73, 1, 0.014, 60),
  ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
export const mesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshLambertMaterial(),
    16000,
  ),
  obj = new THREE.Object3D(),
  paint = new THREE.Color(),
  sun = new THREE.DirectionalLight(0xfff3dd, 2.1);
mesh.frustumCulled = false;
sun.position.set(-4, 6, 9);
world3.background = new THREE.Color(0x9bd6f5);
export const hemi = new THREE.HemisphereLight(0xf3faff, 0xffefd9, 1.95);
world3.add(mesh, sun, hemi);
G.pitch = 0.075;

G.keys = {};
G.doorOpen = false;
G.wheelTurn = 0;
G.wheelSpin = 0;
G.vehicleSpeed = 0;
G.mode = 2;
G.ride = false;
G.hand = "";
G.me = undefined;
G.van = undefined;
G.angle = 0;
G.project = undefined;
G.near = undefined;
G.notice = "";
G.until = 0;
G.phase = 0;
G.chosen = "";
G.last = 0;
export const { sin, cos, hypot } = Math,
  dist = (a, b) => hypot(a.x - b.x, a.y - b.y),
  // Gomb művelettel: a delegált kezelő (actions.js) hívja az actions[action](...args) függvényt.
  btn = (s, action, ...args) =>
    '<button data-action="' +
    action +
    '"' +
    (args.length ? " data-args='" + attrJson(args) + "'" : "") +
    ">" +
    withoutKey(s) +
    "</button>",
  attrJson = (value) =>
    JSON.stringify(value)
      .replaceAll("&", "&amp;")
      .replaceAll("'", "&#39;")
      .replaceAll("<", "&lt;");
// A mentés tartalma (field3, savefile.js).
export const saveData = () =>
  // Glincs Titkos Akciója közben (glincs.js) a mentés az eredeti, érintetlen pálya
  G.heist ? JSON.parse(G.heist.saved) : currentData();
const currentData = () => ({
  g: G.g,
  me: G.me,
  van: G.van,
  angle: G.angle,
  hand: G.hand,
  start: G.start,
  mode: G.mode,
});
export function save() {
  // kezdőképernyő: még nincs játék; bevezető: a furgon még úton van
  // Glincs Titkos Akciója: a bontás másolaton fut, az eredeti mentés érintetlen
  if (!G.g || G.view == "intro" || G.heist) return;
  try {
    localStorage.field3 = JSON.stringify(saveData());
  } catch {}
}
export function init() {
  G.mode = 2;
  G.doorOpen = false;
  G.wheelTurn = 0;
  G.wheelSpin = 0;
  G.vehicleSpeed = 0;
  resetCamera();
  // Az új településen a kezdőhely az alaprajzból jön (a központ előtt, úton kívül).
  if (isNewTown()) {
    G.me = { ...LAYOUT.spawn.me };
    G.van = { ...LAYOUT.spawn.van };
    G.angle = LAYOUT.spawn.angle;
  } else {
    G.me = { x: -4.38, y: 0.12 };
    G.van = { x: -4.35, y: -0.39, a: 0 };
    G.angle = 0;
  }
  G.hand = "";
  G.ride = false;
  hide();
  trace();
  save();
}
// A panel saját nézetének (pl. a 3D tálca vásznának) felszabadítása:
// a panel elrejtésekor és a következő panel megnyitásakor fut, egyszer.
let panelCleanup = null;
export function onPanelClose(fn) {
  panelCleanup = fn;
}
export function closePanelView() {
  const fn = panelCleanup;
  panelCleanup = null;
  fn?.();
}
export function hide() {
  closePanelView();
  ui.hidden = true;
  G.view = "play";
  G.chosen = "";
  G.keys = {};
  G.onResume?.(); // FPS-ben az elengedett egérrögzítés visszakérése
}
export function say(s) {
  G.notice = s;
  G.until = performance.now() + 3200;
}
resetCamera();
G.cursor = 0;
