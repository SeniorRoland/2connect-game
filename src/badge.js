// A teljesen lefedett ház jelvénye: ha a bekötött kábel a ház minden lakását
// ellátja (a ház aktív, network.js trace), a ház fölött a „one” ikon érme
// alakban lassan forog és ritmusosan fel-le lebeg. A logikai rész mellékhatás
// nélküli; a three objektumok az első rajzoláskor készülnek.
import * as THREE from "three";
import { G } from "./state.js";
import { world3 } from "./runtime.js";

// forgás (rad/s), lebegés kitérése (világegység) és üteme (s), az érme sugara
// és a felirat fölötti magassága
export const SPIN = 0.9,
  BOB = 0.035,
  BOB_PERIOD = 1.6,
  RADIUS = 0.16,
  LIFT = 0.36;
export const hasBadge = (n) => n.t == "H" && !!G.active?.has(n.id);
export const badgePose = (t) => ({
  spin: t * SPIN,
  bob: BOB * Math.sin((2 * Math.PI * t) / BOB_PERIOD),
});

let material, geometry;
const pool = [];
// Egy érme: két, egymásnak háttal fordított korong, így mindkét oldalról
// olvasható (nem tükrözött) a felirat.
function coin() {
  if (!material) {
    const tex = new THREE.TextureLoader().load(
      (import.meta.env?.BASE_URL ?? "./") + "icons/one.png",
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    material = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.5,
    });
    geometry = new THREE.CircleGeometry(RADIUS, 40);
  }
  const group = new THREE.Group();
  for (const turn of [0, Math.PI]) {
    const face = new THREE.Mesh(geometry, material);
    // a korong függőleges, a két lap 0,002-re egymástól
    face.rotation.set(Math.PI / 2, turn, 0);
    face.position.y = turn ? 0.001 : -0.001;
    group.add(face);
  }
  world3.add(group);
  pool.push(group);
  return group;
}
// Egy érme helye és mérete: {x, y, h} a felirat magassága, a fölötte LIFT-tel
// lebeg; a karácsonyfa csúcsán saját emelés (lift) és méret (s) is adható.
export function badgeTransform({ x, y, h, lift = LIFT, s = 1 }, time) {
  const { spin, bob } = badgePose(time);
  return { x, y: -y, z: h + lift + bob * s, s, spin };
}
// A képkocka jelvényei: `spots` [{x, y, h, lift?, s?}], `time` másodpercben.
// A fölösleges érmék rejtve maradnak.
export function drawBadges(spots, time) {
  spots.forEach((spot, i) => {
    const g = pool[i] ?? coin(),
      { x, y, z, s, spin } = badgeTransform(spot, time);
    g.visible = true;
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    g.rotation.z = spin;
  });
  for (let i = spots.length; i < pool.length; i++) pool[i].visible = false;
}
