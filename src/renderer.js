import { badShown, cableLook } from "./ticket.js";
import * as THREE from "three";
import { VAN } from "./van.js";
import { driverView } from "./vanpose.js";
import { G } from "./state.js";
import { COMPANY } from "./name.js";
import { drawHeist } from "./glincsui.js";
import { renderer } from "./scene3d.js";
import { c } from "./state.js";
import {
  lotDistance,
  roadDistance,
  roadHalf,
  roads,
  shoulderHalf,
  GIANT,
} from "./town.js";
import { pitMarks, wallPoint } from "./drop.js";
import {
  apartmentCount,
  cableReach,
  cableRun,
  houseFloors,
  houseLabel,
  incoming,
  node,
  out,
} from "./network.js";
import {
  cos,
  dist,
  fps,
  hypot,
  mesh,
  obj,
  ortho,
  paint,
  sin,
  world3,
} from "./runtime.js";
import { cottage, grass, grassPoints, tree, treeHeight } from "./scenery.js";
// Ennél közelebbi fa részletes, a távolabbi kevés kockából áll.
const TREE_DETAIL = 6.5;
import { groundH, isNewTown } from "./terrain.js";
import { roofTint, snowTint, winterOn } from "./winter.js";
import { sightBlocked, sightBlockedRound } from "./occlusion.js";
import {
  building,
  buildingBlocks,
  buildingHeight,
  drawLots,
  drawProps,
  drawTerrain,
  FAR,
  treeTopBadge,
} from "./props.js";
import { life } from "./population.js";
import { drawAmbient, drawSignals } from "./ambient.js";
import { drawPrints } from "./prints.js";
import { drawKids } from "./kids.js";
import { drawSnowfall } from "./snowfall.js";
import { drawSleigh } from "./sleigh.js";
import { beginGlow, drawStreetLamps, endGlow, glow } from "./streetlights.js";
import { updateStars } from "./stars.js";
import { updateCars } from "./cars.js";
import { isoView } from "./movement.js";
import { updateVehicle } from "./vehicle.js";
import { color, FAR_AWAY, TARGET } from "./map.js";
import { metresUp } from "./span.js";
import { updateSky } from "./sky.js";
import { SHADOW_LAYER } from "./layers.js";
import { drawBadges, hasBadge } from "./badge.js";

// Árnyékvető másolat: a nem lapos kockák (a halványítottak is) ide is
// bekerülnek; csak az árnyéktérkép rajzolja (sky.js SHADOW_LAYER).
const CASTERS = 16000;
export const caster = new THREE.InstancedMesh(
  mesh.geometry,
  new THREE.MeshBasicMaterial(),
  CASTERS,
);
caster.layers.set(SHADOW_LAYER);
caster.castShadow = true;
caster.frustumCulled = false;
world3.add(caster);
// a lapos (talaj, út, fű, burkolat) kocka nem vet árnyékot
const FLAT = 0.03;
export const ghost = new THREE.InstancedMesh(
  mesh.geometry,
  new THREE.MeshLambertMaterial({
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  }),
  16000,
);
export const mask = new THREE.InstancedMesh(
  mesh.geometry,
  new THREE.MeshBasicMaterial({
    transparent: true,
    colorWrite: false,
    depthWrite: true,
  }),
  16000,
);
mask.instanceMatrix = ghost.instanceMatrix;

mask.frustumCulled = ghost.frustumCulled = false;
mask.renderOrder = 1;
ghost.renderOrder = 2;
world3.add(mask, ghost);
G.fading = false;
G.ghostCount = 0;
// A böngészőteszt ide tehet helyettesítő függvényt (cube, tag, cableSegment, drawCable),
// hogy a rajzolási hívásokat elkapja. Játék közben üres.
export const testHooks = {};
// A rajzolt objektum talajmagassága: a cube a `h`-hoz adja. A rajzoló egy
// objektum előtt groundH-ra állítja, utána vissza 0-ra.
G.lift = 0;
// Az oszlop félszélessége; a levezetett kábel az oszlop felszínén fut le.
export const POLE_HALF = 0.025,
  DROP_OFFSET = POLE_HALF + 0.007;
// tx, ty: dőlés a (three) x és y tengely körül, a kocka közepe körül (a rámpa
// lejtős útlapja); a többi rajzolás 0-val hívja.
export function cube(x, y, h, a, b, l, col, r = 0, tx = 0, ty = 0) {
  if (G.lift) h += G.lift;
  if (testHooks.cube)
    return G.lift
      ? testHooks.cube(x, y, h, a, b, l, col, r)
      : testHooks.cube(...arguments);
  obj.position.set(x, -y, h + l / 2);
  obj.rotation.set(tx, ty, -r);
  obj.scale.set(2 * a, 2 * b, l);
  obj.updateMatrix();
  if (G.shadows && l > FLAT && G.casters < CASTERS)
    caster.setMatrixAt(G.casters++, obj.matrix);
  if (G.fading) {
    ghost.setMatrixAt(G.ghostCount, obj.matrix);
    ghost.setColorAt(G.ghostCount++, paint.setHex(col));
    return;
  }
  mesh.setMatrixAt(G.cursor, obj.matrix);
  mesh.setColorAt(G.cursor++, paint.setHex(col));
}

export const cableRadius = 0.006;
// Egyenes rúd `a`-tól `b`-ig ({x, y, h} világkoordinátában), r sugárral:
// a póráz egyetlen, a két végpont irányába dőlő szakasza.
export function rod(a, b, color, r = cableRadius) {
  if (testHooks.rod) return testHooks.rod(...arguments);
  const from = new THREE.Vector3(a.x, -a.y, a.h),
    to = new THREE.Vector3(b.x, -b.y, b.h),
    direction = to.clone().sub(from),
    length = direction.length();
  if (!length) return;
  obj.position.copy(from.add(to).multiplyScalar(0.5));
  obj.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    direction.normalize(),
  );
  obj.scale.set(r * 2, r * 2, length);
  obj.updateMatrix();
  mesh.setMatrixAt(G.cursor, obj.matrix);
  mesh.setColorAt(G.cursor++, paint.setHex(color));
}
export function cableSegment(a, b, color) {
  if (testHooks.cableSegment) return testHooks.cableSegment(...arguments);
  let from = new THREE.Vector3(a.x, -a.y, a.h),
    to = new THREE.Vector3(b.x, -b.y, b.h),
    direction = to.clone().sub(from),
    length = direction.length();
  if (!length) return;
  // Új településen a kamerától távoli, rövid kábelszakasz kimarad (a hosszú,
  // összevont föld alatti szakaszt a cableNear már eldöntötte).
  if (length < 1 && isNewTown() && !near((a.x + b.x) / 2, (a.y + b.y) / 2, 0.5))
    return;
  obj.position.copy(from.add(to).multiplyScalar(0.5));
  obj.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 0, 1),
    direction.normalize(),
  );
  obj.scale.set(cableRadius * 2, cableRadius * 2, length + cableRadius * 2);
  obj.updateMatrix();
  mesh.setMatrixAt(G.cursor, obj.matrix);
  mesh.setColorAt(G.cursor++, paint.setHex(color));
}
// A támfalon át vezetett föld alatti kábel védőcsöve.
export const pipeColor = 0x7d8790;
// Föld alatti kábel `a`-tól `b`-ig: 0,1-enként mintavételezve 0,06-tal a
// talaj alatt. Ahol a talaj két minta között 0,1-nél többet ugrik (támfal,
// rámpa oldala), a kábel a fal síkjában függőlegesen vált szintet, védőcsőben.
// Az azonos magasságú mintasorozat egy szakasszá vonódik össze, így sík
// talajon (és a régi pályán) a kábel egyetlen szakasz.
function underground(a, b, color) {
  const steps = Math.max(1, Math.ceil(dist(a, b) / 0.1)),
    at = (f) =>
      f == 0
        ? { x: a.x, y: a.y }
        : f == 1
          ? { x: b.x, y: b.y }
          : { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f },
    under = (p) => ({ x: p.x, y: p.y, h: groundH(p.x, p.y) - 0.06 }),
    route = [under(at(0))];
  let from = 0;
  for (let i = 1; i <= steps; i++) {
    const f = i / steps,
      last = route[route.length - 1],
      next = under(at(f));
    if (Math.abs(next.h - last.h) > 0.1) {
      // A fal helye felezéssel; a két végpont a fal két oldalán, 1e-4-en belül.
      let lo = from,
        hi = f;
      while ((hi - lo) * dist(a, b) > 1e-4) {
        const m = (lo + hi) / 2;
        if (Math.abs(under(at(m)).h - last.h) > 0.1) hi = m;
        else lo = m;
      }
      const top = under(at(lo)),
        bottom = under(at(hi)),
        high = Math.max(top.h, bottom.h) + 0.06,
        low = Math.min(top.h, bottom.h);
      route.push(top, bottom);
      cube(
        (top.x + bottom.x) / 2,
        (top.y + bottom.y) / 2,
        low,
        0.02,
        0.02,
        high - low,
        pipeColor,
      );
    }
    route.push(next);
    from = f;
  }
  // Sík szakaszok összevonása: a két azonos magasságú szomszéd közti pont elhagyható.
  const kept = route.filter(
    (p, i) =>
      i == 0 ||
      i == route.length - 1 ||
      p.h != route[i - 1].h ||
      p.h != route[i + 1].h,
  );
  for (let i = 1; i < kept.length; i++)
    if (
      kept[i - 1].x != kept[i].x ||
      kept[i - 1].y != kept[i].y ||
      kept[i - 1].h != kept[i].h
    )
      cableSegment(kept[i - 1], kept[i], color);
}
// A kábel végének magassága a talajtól. Az új település telkén álló épület
// a régi házhoz képest másfélszeres (BUILD_SCALE), a kábel is ennyivel feljebb fut be.
function endHeight(n) {
  if (n.t == "H" && n.lot != null && isNewTown()) return 0.41 * 1.5;
  return { O: 0.96, K: 0.8, A: 0.04, H: 0.41 }[n.t] || 0.17;
}
export function drawCable(a, b, color, temporary = false) {
  if (testHooks.drawCable) return testHooks.drawCable(...arguments);
  // Akna–akna és központ–akna: a teljes szakasz a föld alatt fut.
  const pair = a.t + b.t;
  if (!temporary && (pair == "AA" || pair == "KA" || pair == "AK")) {
    underground(a, b, color);
    return;
  }
  if (
    !temporary &&
    ((a.t == "O" && b.t == "A") || (a.t == "A" && b.t == "O"))
  ) {
    let pole = a.t == "O" ? a : b,
      pit = a.t == "A" ? a : b,
      dx = pit.x - pole.x,
      dy = pit.y - pole.y,
      x =
        pole.x +
        (Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx || 1) * DROP_OFFSET : 0),
      y =
        pole.y +
        (Math.abs(dy) > Math.abs(dx) ? Math.sign(dy) * DROP_OFFSET : 0),
      ground = groundH(pole.x, pole.y),
      top = { x, y, h: ground + 0.96 },
      bottom = { x, y, h: ground - 0.06 };
    cableSegment({ x: pole.x, y: pole.y, h: ground + 0.96 }, top, color);
    cableSegment(top, bottom, color);
    // Az oszlop tövétől az aknáig a föld alatti szabály szerint.
    underground(bottom, pit, color);
    return;
  }
  if (
    !temporary &&
    ((a.t == "A" && b.t == "H") || (a.t == "H" && b.t == "A"))
  ) {
    houseDrop(a.t == "A" ? a : b, a.t == "H" ? a : b, color);
    return;
  }
  const { steps, point } = aerialPath(a, b);
  for (let i = 0; i < steps; i++) {
    cableSegment(point(i), point(i + 1), color);
  }
}
// Légkábel és a többi: a végek a saját talajuk fölött, belógással. Alsó
// korlát a minta és a szomszéd minták talaja fölött 0,03, így a támfal
// pereménél sem vág a terasz földjébe. point(i), i = 0…steps.
function aerialPath(a, b) {
  let steps = Math.ceil(dist(a, b) * 20) + 12,
    ends = [groundH(a.x, a.y) + endHeight(a), groundH(b.x, b.y) + endHeight(b)],
    at = (i) => {
      const f = Math.min(steps, Math.max(0, i)) / steps;
      return { f, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    },
    ground = (i) => groundH(at(i).x, at(i).y),
    point = (i) => {
      const { f, x, y } = at(i),
        floor = Math.max(ground(i - 1), ground(i), ground(i + 1)) + 0.03;
      return {
        x,
        y,
        h:
          Math.max(
            floor,
            ends[0] * (1 - f) + ends[1] * f - 0.44 * f * (1 - f),
          ) + 0.0135,
      };
    };
  return { steps, point };
}
// Karácsonyi izzók a légkábelen (téli témában): BULB_STEP-enként, a kábel alá
// lógva, négy váltakozó színnel; jel nélkül sötétek.
export const BULB_STEP = 0.05,
  BULB_DARK = 0x2c3138,
  BULB_COLORS = [0xff3b3b, 0xffd23a, 0x3bd16a, 0x3b8cff];
const UNDERGROUND = new Set(["AA", "KA", "AK", "OA", "AO", "AH", "HA"]);
// 0: nincs izzó, 1: sötét, 2: világít
export const bulbsFor = (a, b, lit) =>
  winterOn() && !UNDERGROUND.has(a.t + b.t) ? (lit ? 2 : 1) : 0;
export function cableBulbs(a, b, lit) {
  const { steps, point } = aerialPath(a, b),
    n = Math.floor(dist(a, b) / BULB_STEP),
    out = [];
  for (let j = 1; j < n; j++) {
    const i = (j / n) * steps,
      lo = Math.floor(i),
      f = i - lo,
      p = point(lo),
      q = point(lo + 1);
    out.push({
      x: p.x + (q.x - p.x) * f,
      y: p.y + (q.y - p.y) * f,
      h: p.h + (q.h - p.h) * f - 0.014,
      col: lit ? BULB_COLORS[j % 4] : BULB_DARK,
      lit,
    });
  }
  return out;
}
function drawBulbs(a, b, lit) {
  for (const p of cableBulbs(a, b, lit))
    if (near(p.x, p.y, 0.05))
      (lit ? glow : cube)(p.x, p.y, p.h, 0.0055, 0.0055, 0.011, p.col);
}

// Akna–ház bekötés: a föld alatt a ház akna felőli faláig, ott egy cső hozza
// fel a kábelt a falon levő kis dobozba.
function houseInside(house) {
  if (house.lot != null && isNewTown())
    return (x, y) => lotDistance(house.lot, x, y) <= 0;
  const half =
    0.18 * (apartmentCount(house) > 1 ? 0.68 : 0.54) * (house.houseSize || 1);
  return (x, y) => Math.abs(x - house.x) < half && Math.abs(y - house.y) < half;
}
function houseDrop(pit, house, color) {
  const wall = wallPoint(house, pit, houseInside(house), 0.02),
    ground = groundH(wall.x, wall.y),
    top = ground + endHeight(house) * 0.8;
  // cső: szürke henger-szerű hasáb a talajtól a dobozig
  cube(wall.x, wall.y, ground, 0.016, 0.016, top - ground, 0x8a949c);
  // a ház kis bekötődoboza a cső tetején
  const r = Math.atan2(pit.y - house.y, pit.x - house.x);
  cube(wall.x, wall.y, top, 0.03, 0.05, 0.06, 0xd8dde0, r);
  underground({ x: wall.x, y: wall.y, h: ground - 0.06 }, pit, color);
}
export function drawPit(n) {
  cube(n.x, n.y, 0.005, 0.14, 0.14, 0.02, 0x273342);
  if (n.box) {
    cube(n.x, n.y, 0.025, 0.065, 0.01, 0.002, 0x14b8ac);
    cube(n.x, n.y, 0.025, 0.01, 0.065, 0.002, 0x14b8ac);
  }
  // minden kábel irányjelet kap a fedélen; az aknából kimenő nyílheggyel
  for (const { angle, out: outgoing } of pitMarks(
    n,
    [...incoming(n), ...out(n)],
    node,
  )) {
    const ux = Math.cos(angle),
      uy = Math.sin(angle),
      end = 0.13 / Math.max(Math.abs(ux), Math.abs(uy)),
      middle = end - 0.04,
      col = outgoing ? 0xffc247 : 0x9aa7b0;
    cube(
      n.x + ux * middle,
      n.y + uy * middle,
      0.028,
      0.05,
      0.011,
      0.004,
      col,
      angle,
    );
    if (outgoing)
      for (const side of [-1, 1]) {
        // nyílhegy: a kifelé eső csúcsból hátrafelé futó két szár
        const back = angle + Math.PI + side * 0.6,
          tip = middle + 0.03,
          px = n.x + ux * tip + Math.cos(back) * 0.014,
          py = n.y + uy * tip + Math.sin(back) * 0.014;
        cube(px, py, 0.028, 0.03, 0.009, 0.004, col, back);
      }
  }
}

// Izometrikus nézetben a szerelő (szemmagasságban vett) képe körüli feliratok
// rejtve maradnak, hogy ne takarják; körülnézéskor is hozzá igazodik.
export function hidesLabel(x, y, d, w) {
  const [mx, my, , mw] = G.project(
    G.me.x,
    G.me.y,
    (G.eye ?? 0.29) + groundH(G.me.x, G.me.y),
  );
  return (
    Math.abs((x / w - mx / mw) * G.W) < 90 &&
    Math.abs((y / w - my / mw) * G.H) < (G.H * 0.55) / G.scale + 32
  );
}
export function tag(n, h, s, bg, showNear = false) {
  if (testHooks.tag) return testHooks.tag(...arguments);
  if (G.view == "intro") return; // a bevezetőben nincsenek feliratok
  let [x, y, d, w] = G.project(n.x, n.y, h);
  if (w < 0.1 || d > w || (!showNear && G.mode == 2 && hidesLabel(x, y, d, w)))
    return;
  x = ((1 + x / w) * G.W) / 2;
  y = ((1 - y / w) * G.H) / 2;
  let a = c.measureText(s).width + 14;
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x - a / 2, y - 11, a, 22, 6);
  c.fill();
  c.fillStyle = "white";
  c.fillText(s, x, y + 5);
}
// Az új településen FPS-ben a csomópontfeliratok sugara a szerelőtől.
export const LABEL_FPS = 12;
// A kiválogatás sugara a kamera fókuszától: izometrikusan a nagyítással nő,
// FPS-ben a tárgy méretétől függ (`fps`: kicsiknél 9, nagyoknál FAR). A régi
// településen minden kirajzolódik.
export function cullRadius(fps = 9) {
  if (!isNewTown()) return Infinity;
  return G.mode == 2 ? G.scale * 1.6 + 2 : fps;
}
// A pont (r ráhagyással) a kamera fókuszának közelében van-e. FPS-ben a szem
// mögött levő (r + 1-nél távolabbi) pont kimarad.
export function near(x, y, r = 0, fps = 9) {
  if (G.mode == 2) {
    const f = G.look ?? G.camAt ?? G.me;
    return Math.hypot(x - f.x, y - f.y) <= cullRadius() + r;
  }
  const dx = x - G.me.x,
    dy = y - G.me.y;
  if (isNewTown() && dx * cos(G.angle) + dy * sin(G.angle) < -(r + 1))
    return false;
  return Math.hypot(dx, dy) <= cullRadius(fps) + r;
}
// Az új településen a kamerától távoli kábel kimarad. A kábelt kétegységenként
// mintavételezzük, hogy a hosszú, részben látszó kábel ne tűnjön el; a régi
// településen minden kábel látszik.
export function cableNear(A, B) {
  if (!isNewTown()) return true;
  const parts = Math.max(1, Math.ceil(dist(A, B) / 2));
  for (let i = 0; i <= parts; i++)
    if (
      near(A.x + ((B.x - A.x) * i) / parts, A.y + ((B.y - A.y) * i) / parts, 1)
    )
      return true;
  return false;
}
export function scene() {
  let iso = G.mode == 2,
    a = iso ? isoView(G.camTurn) : G.angle,
    u = cos(a),
    v = sin(a),
    // FPS-ben vezetve a szem és a nézet a bólintó karosszériával együtt mozog
    ride = G.ride && !iso ? driverView(G.van, G.pitch, a) : null,
    tilt = iso ? 0.66 : ride ? ride.tilt : G.pitch,
    t = sin(tilt),
    r = cos(tilt),
    back = iso ? 12 : 0,
    // Glincs Titkos Akciója: guggolva alacsonyabb szemmagasság
    eye = G.mode
      ? G.ride
        ? 0.27
        : G.heist?.crouch && !iso
          ? 0.18
          : 0.29
      : 0.18;
  const cam = iso ? ortho : fps,
    half = G.scale / 1.35;
  if (iso)
    Object.assign(cam, {
      left: (-half * G.W) / G.H,
      right: (half * G.W) / G.H,
      top: half,
      bottom: -half,
    });
  else cam.aspect = G.W / G.H;
  cam.up.set(0, 0, 1);
  let driverX = ride ? ride.x : G.me.x,
    driverY = ride ? ride.y : G.me.y;
  G.eye = eye;
  if (iso && G.look) {
    driverX = G.look.x;
    driverY = G.look.y;
  }
  // A szem a terep fölött: FPS-ben gyalog a szerelő talpánál mért groundH,
  // vezetve a vezetőülés (driverView), izometrikusan a követett pont
  // csillapított talajmagassága (G.camH), hogy a támfalon átnézve ne ugorjon.
  if (ride) eye = ride.h;
  else eye += iso && G.camH != null ? G.camH : groundH(driverX, driverY);
  cam.position.set(
    driverX - u * r * back,
    -driverY + v * r * back,
    eye + t * back,
  );
  cam.lookAt(driverX + u * r, -driverY - v * r, eye - t);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  G.project = (x, y, h) => {
    let p = new THREE.Vector3(x, -y, h).project(cam);
    return [p.x, p.y, p.z, 1];
  };
  G.cursor = 0;
  beginGlow();
  G.ghostCount = 0;
  G.casters = 0;
  G.fading = false;
  // A takarás magassága a szerelő talajához mérve: a magasabb teraszon álló
  // tárgy annyival magasabb, az alacsonyabbon állót a szintkülönbség rövidíti.
  const meH = groundH(G.me.x, G.me.y);
  // Csak a szerelő előtt (a kamera felé) álló, a látósugárba nyúló tárgy
  // takar; a mögötte levő nem (occlusion.js). Kerek és téglalap alapú tárgy.
  // a sugár a szereplő testmagasságából indul: a csak a lábát takaró tárgy
  // nem lesz áttetsző
  const sight = { u, v, t, r },
    margin = G.ride ? 0.38 : 0.13,
    body = G.ride ? 0.12 : 0.16;
  function blocks(x, y, radius, h) {
    if (!iso) return false;
    h += groundH(x, y) - meH;
    return sightBlockedRound(G.me, sight, x, y, radius, h, margin, body);
  }
  function blocksBox(box, h) {
    if (!iso) return false;
    h += groundH(box[0], box[1]) - meH;
    return sightBlocked(G.me, sight, box, h, margin, body);
  }
  G.lift = 0;
  const newTown = isNewTown();
  if (newTown) drawTerrain(near, blocksBox);
  else {
    cube(0, 0, -0.15, 13, 13, 0.14, snowTint(0x91c972));
    for (let [half, h, color] of [
      [shoulderHalf, -0.012, 0xded6bf],
      [roadHalf, -0.01, 0x687889],
    ])
      for (let road of roads())
        for (let i = 1; i < road.length; i++) {
          let [x, y] = road[i - 1],
            [xx, yy] = road[i],
            dx = xx - x,
            dy = yy - y;
          cube(
            (x + xx) / 2,
            (y + yy) / 2,
            h,
            Math.hypot(dx, dy) / 2 + 0.06,
            half,
            0.012,
            color,
            Math.atan2(dy, dx),
          );
        }
    for (let road of roads())
      for (let i = 1; i < road.length; i += 3) {
        let [x, y] = road[i - 1],
          [xx, yy] = road[i],
          mx = (x + xx) / 2,
          my = (y + yy) / 2;
        if (
          roads().some(
            (other) =>
              other !== road && roadDistance(mx, my, other) < roadHalf + 0.16,
          )
        )
          continue;
        cube(
          mx,
          my,
          0.003,
          Math.hypot(xx - x, yy - y) / 2,
          0.009,
          0.002,
          0xffedb5,
          Math.atan2(yy - y, xx - x),
        );
      }
  }
  for (let [x, y, variant] of grassPoints())
    if (hypot(x - G.me.x, y - G.me.y) < 3.5) {
      if (newTown) G.lift = groundH(x, y);
      grass(x, y, variant);
    }
  G.lift = 0;
  G.g.trees.forEach(([x, y, k, kind], i) => {
    const h = treeHeight(k, kind);
    if (newTown) {
      if (!near(x, y, 0.4 + h, 16)) return;
      G.lift = groundH(x, y);
    }
    G.fading =
      kind == null
        ? blocks(x, y, 0.4, k * 1.1)
        : blocks(x, y, kind == GIANT ? 0.7 : 0.4, h * 1.3);
    // távolabb egyszerűbb fa (a kockakeret miatt)
    tree(x, y, k, i, kind, hypot(x - G.me.x, y - G.me.y) > TREE_DETAIL);
    G.fading = false;
    G.lift = 0;
  });
  drawSleigh((G.last || 0) / 1000); // télen időnként átrepül (sleigh.js)
  if (newTown) {
    drawLots(near, blocksBox);
    drawProps(near, blocksBox);
  }
  life(G.last / 1000);
  drawKids(near, blocksBox);
  drawPrints(near);
  drawAmbient(near, G.last / 1000);
  drawSnowfall(near);
  drawSignals(near);
  if (newTown) drawStreetLamps(near, cube, G.ride ? G.van : G.me);
  const badges = [];
  for (let n of G.g.nodes) {
    let { x, y, t } = n;
    if (!iso && !G.mode && (x - G.me.x) * u + (y - G.me.y) * v < -0.32)
      continue;
    // Az új település épülete a telek szintjén; a távoli csomópontnak csak
    // a felirata marad.
    let onLot = newTown && t == "H" && n.lot != null,
      show =
        !newTown ||
        near(x, y, onLot ? 1.5 + buildingHeight(n) : 1.5, t == "A" ? 9 : FAR);
    G.fading = onLot
      ? buildingBlocks(n, blocksBox)
      : blocks(
          x,
          y,
          { H: 0.57, K: 0.47, O: 0.17, A: 0.2 }[t],
          {
            H: apartmentCount(n) > 1 ? houseFloors(n) * 0.36 + 0.06 : 0.87,
            K: 0.85,
            O: 1,
            A: 0.21,
          }[t],
        );
    // Oszlop, akna, doboz, központ (és telek nélküli ház) a saját talaján.
    const ground = groundH(x, y);
    G.lift = ground;
    if (show && t == "H") onLot ? building(n) : cottage(n);
    G.lift = ground;
    if (show && t == "K") {
      let k = t == "K";
      cube(x, y, 0, 0.34, 0.31, k ? 0.8 : 0.46, k ? 0x204465 : 0xffe6bc);
      cube(
        x,
        y,
        k ? 0.74 : 0.46,
        0.39,
        0.36,
        k ? 0.1 : 0.29,
        k ? 0xffab32 : roofTint(parseInt(n.roof.slice(1), 16)),
        0,
        !k,
      );
      for (let i of [-1, 1]) {
        cube(x + i * 0.345, y, 0.01, 0.012, 0.075, 0.3, 0x854e39);
        for (let j of [-1, 1])
          cube(x + i * 0.17, y + j * 0.315, 0.16, 0.085, 0.012, 0.17, 0x48839f);
      }
    }
    if (show && t == "O") {
      cube(x, y, 0, POLE_HALF, POLE_HALF, 1, 0x976541);
      cube(x, y, 0.9, 0.19, 0.04, 0.055, 0x344354);
    }
    if (show && t == "A") drawPit(n);
    // A passzív doboz kicsi, az oszlop oldalán kiálló, a keresztkar alatt.
    if (show && n.box && t == "O")
      cube(x, y + POLE_HALF + 0.03, 0.66, 0.045, 0.03, 0.12, 0x14b8ac);
    G.lift = 0;
    // Az elrejtett előfizetői épület felirata sem látszik; az új településen
    // FPS-ben csak a kirajzolt, LABEL_FPS-en belüli csomópontnak van felirata.
    const labelH = onLot
      ? ground + buildingHeight(n) + 0.1
      : ground +
        {
          K: 1,
          H: apartmentCount(n) > 1 ? houseFloors(n) * 0.36 + 0.14 : 0.86,
          O: 1.12,
          A: 0.27,
        }[t];
    // a minden lakásában jelet kapó ház fölött forgó „one” jelvény
    if (show && hasBadge(n)) badges.push({ x, y, h: labelH });
    // kábelhúzás közben a lehetséges célok felirata a távolságot is mutatja,
    // a légkábellel el nem érhetőké szürke
    const reach = cableReach(n);
    if (
      newTown && G.mode != 2
        ? show && hypot(x - G.me.x, y - G.me.y) <= LABEL_FPS
        : !onLot || show
    )
      tag(
        n,
        labelH,
        houseLabel(n) + (reach ? " · " + metresUp(reach.distance) + " m" : ""),
        n.id == G.tutorAt ? TARGET : reach && !reach.ok ? FAR_AWAY : color(n),
        t == "H" && apartmentCount(n) > 1,
      );
    G.fading = false;
  }
  // a főtéri karácsonyfa csúcsán is ott forog a „one” érme (télen)
  const top = treeTopBadge();
  if (top && near(top.x, top.y, 1.5)) badges.push(top);
  drawBadges(badges, G.last / 1000);
  function model(p, a) {
    return (x, y, h, w, b, l, k) =>
      cube(
        p.x + x * cos(a) - y * sin(a),
        p.y + x * sin(a) + y * cos(a),
        h,
        w,
        b,
        l,
        k,
        a,
      );
  }
  updateVehicle(!G.ride && blocks(G.van.x, G.van.y, ...VAN.occlude));
  if (!G.ride)
    tag(
      G.van,
      groundH(G.van.x, G.van.y) + VAN.label,
      G.heist ? "Glincs-autó" : COMPANY,
      G.heist ? "#b3202c" : "#123450",
    );
  updateCars();
  // a dudáló sofőr szövege a kocsi fölött
  for (const car of G.traffic)
    if (car.sayT > 0 && near(car.x, car.y, 0.5))
      tag(car, groundH(car.x, car.y) + 0.42, car.say, "#b23a2a", true);
  G.fading = false;
  drawHeist(G.last / 1000);
  if (!G.ride && G.mode != 1 && G.figuresFailed && !G.heist) {
    G.lift = groundH(G.me.x, G.me.y);
    let m = model(G.me, G.facing ?? G.angle);
    for (let i of [-1, 1]) {
      m(i * sin(G.phase) * 0.034, i * 0.033, 0, 0.029, 0.026, 0.13, 0x203654);
      m(
        -i * sin(G.phase) * 0.035,
        i * 0.081,
        0.135,
        0.026,
        0.022,
        0.1,
        0xf49b36,
      );
    }
    m(0, 0, 0.12, 0.045, 0.065, 0.13, 0xff8126);
    m(0, 0, 0.18, 0.048, 0.068, 0.025, 0xf4ffbf);
    m(0, 0, 0.25, 0.041, 0.045, 0.064, 0xe5ab82);
    m(0.01, 0, 0.305, 0.059, 0.055, 0.035, 0xffcc34);
    G.lift = 0;
  }
  // a húzott kábel narancs, a légkábel korlátján túl piros
  const reel = cableRun()?.over ? 0xff2929 : 0xffbc28;
  for (let e of [
    ...G.g.edges,
    ...(G.start ? [{ a: G.start, temp: true }] : []),
  ]) {
    let A = node(e.a),
      B = e.temp ? G.me : node(e.b);
    if (newTown && !e.temp && !cableNear(A, B)) continue;
    const color = e.temp ? reel : badShown(e) ? 0xff2929 : 0x142334;
    drawCable(A, B, color, !!e.temp);
    // amit a játékos még nem vizsgált meg, arról a füzér sem árulkodik
    const lit = !e.temp && ["live", "unknown"].includes(cableLook(e)),
      bulbs = !e.temp && bulbsFor(A, B, lit);
    if (bulbs) drawBulbs(A, B, bulbs == 2);
  }
  mask.count = ghost.count = G.ghostCount;
  if (G.ghostCount) {
    ghost.instanceMatrix.needsUpdate = true;
    ghost.instanceColor.needsUpdate = true;
  }
  mesh.count = G.cursor;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  caster.count = G.casters;
  caster.instanceMatrix.needsUpdate = true;
  updateSky(G.last, { x: driverX, y: driverY }, iso, G.scale);
  endGlow();
  updateStars(cam, !iso, G.daylight ?? 1);
  renderer.render(world3, cam);
}
// Kezdőképernyő háttere: település nélkül, felfelé néző kamerával az éjszakai
// égbolt (a mai nap 23 órakor), csillagokkal és halvány felhőkkel.
export function skyScene(now = performance.now()) {
  const night = new Date();
  night.setHours(23, 0, 0, 0);
  const a = now / 90000,
    tilt = -0.7;
  fps.aspect = G.W / G.H;
  fps.up.set(0, 0, 1);
  fps.position.set(0, 0, 2);
  fps.lookAt(
    Math.cos(a) * Math.cos(tilt),
    -Math.sin(a) * Math.cos(tilt),
    2 - Math.sin(tilt),
  );
  fps.updateProjectionMatrix();
  fps.updateMatrixWorld();
  const light = updateSky(now, { x: 0, y: 0 }, false, G.scale, night);
  updateStars(fps, true, light?.daylight ?? 0, night);
  renderer.render(world3, fps);
}
