// Glincs Titkos Akciója: a Glincs-autó zöld fényezése és a mód külső megjelenése. A furgon
// anyagait (vehicle.js) festi át, kilépéskor vissza.
import * as THREE from "three";
import { livery, vehicleMaterials } from "./vehicle.js";
import { loadHeistFigures } from "./characters.js";

// a furgon fehér lemezei → zöld; a lökhárító és a gumi marad
const PAINT = {
  0xf0f5f2: 0x3f9b2f,
  0xf5fbff: 0x4fb23a,
  0xe6efeb: 0x4fb23a,
  0xe9f0ee: 0x388c2a,
};
let sides = null;
function glincsSides() {
  return (sides ??= livery.map(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#b3202c"; // piros csík alul
    ctx.fillRect(0, 400, 1024, 34);
    ctx.fillStyle = "#f4f1e6";
    ctx.fillRect(0, 434, 1024, 10);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f4f1e6";
    return { canvas, ctx };
  }));
}
function drawSides() {
  return glincsSides().map(({ canvas, ctx, map }, i) => {
    if (map) return map;
    // a raktér oldala: a front a +y oldalon balra esik (vehicle.js livery)
    const x = i ? 300 : 724;
    ctx.font = "bold 92px sans-serif";
    ctx.fillText("GLINCS", x, 150);
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("visszük, ami világít", x, 225);
    return (sides[i].map = new THREE.CanvasTexture(canvas));
  });
}
let original = null;
export function init3dLook(on) {
  for (const [from, to] of Object.entries(PAINT))
    vehicleMaterials[from + ":1"]?.color?.setHex(on ? to : +from);
  original ??= livery.map((d) => d.material.map);
  const maps = on ? drawSides() : original;
  livery.forEach((d, i) => {
    d.material.map = maps[i];
    d.material.needsUpdate = true;
  });
  if (on) loadHeistFigures();
}
