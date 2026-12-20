import { zoomStep } from "./camera.js";
import { VAN } from "./van.js";
// 2Connect – belépési pont: modulok betöltése, mentés visszaállítása, indítás.
import "./style.css";
import * as THREE from "three";
import { G } from "./state.js";
import { cv, ui } from "./state.js";
import {
  applyGeometry,
  cleanTrees,
  freshLevel,
  mapHalf,
  plantTrees,
  upgradeTown,
} from "./town.js";
import { trace } from "./network.js";
import { hide, save, world3 } from "./runtime.js";
import { ensureInventory } from "./equipment.js";

import * as stateModule from "./state.js";
import * as townModule from "./town.js";
import * as plannerModule from "./planner.js";
import { ensurePlan } from "./planner.js";
import { winPanel } from "./menu.js";
import * as networkModule from "./network.js";
import * as runtimeModule from "./runtime.js";
import * as scene3dModule from "./scene3d.js";
import * as sceneryModule from "./scenery.js";
import * as populationModule from "./population.js";
import * as movementModule from "./movement.js";
import * as vehiclePhysicsModule from "./vehicle-physics.js";
import * as vehicleModule from "./vehicle.js";
import * as rendererModule from "./renderer.js";
import * as mapModule from "./map.js";
import * as equipmentModule from "./equipment.js";
import * as trayModule from "./tray.js";
import * as tray3dModule from "./tray3d.js";
import * as tray3dLayoutModule from "./tray3dlayout.js";
import * as menuModule from "./menu.js";
import * as keyboardModule from "./keyboard.js";
import * as pointerModule from "./pointer.js";
import * as loopModule from "./loop.js";
import { startRenderer } from "./scene3d.js";
import { setupKeyboard } from "./keyboard.js";
import { setupPointer } from "./pointer.js";
import { setupLoop } from "./loop.js";
import { setupActions } from "./actions.js";
import * as actionsModule from "./actions.js";
import * as cameraModule from "./camera.js";
import * as charactersModule from "./characters.js";
import { setupCharacters } from "./characters.js";
import * as rigModule from "./rig.js";
import * as layoutModule from "./layout.js";
import * as terrainModule from "./terrain.js";
import * as propsModule from "./props.js";
import * as playgroundModule from "./playground.js";
import * as skyModule from "./sky.js";
import * as qualityModule from "./quality.js";
import * as helpModule from "./help.js";
import { setupHelp } from "./help.js";
import * as toolbarModule from "./toolbar.js";
import { setupSky } from "./sky.js";
import * as occlusionModule from "./occlusion.js";
import * as idsModule from "./ids.js";
import * as vanModule from "./van.js";
import * as collideModule from "./collide.js";
import * as badgeModule from "./badge.js";
import * as signalsModule from "./signals.js";
import * as streetlightsModule from "./streetlights.js";
import * as daytimeModule from "./daytime.js";
import { setupStreetLights } from "./streetlights.js";
import * as starsModule from "./stars.js";
import { setupStars } from "./stars.js";
import * as ambientModule from "./ambient.js";
import * as audioModule from "./audio.js";
import * as carsModule from "./cars.js";
import { setupAudio } from "./audio.js";
import { migrateIds } from "./ids.js";

startRenderer();
setupStreetLights(world3);
setupStars(world3);
setupSky(scene3dModule.renderer);
try {
  ({
    g: G.g,
    me: G.me,
    van: G.van,
    angle: G.angle,
    hand: G.hand,
    start: G.start,
    mode: G.mode,
  } = migrateIds(JSON.parse(localStorage.field3)));
  // régi mentés: a referenciaterv pótlása (a készlet változatlan)
  ensurePlan(G.g);
  // Csak az 1-es (jelzés nélküli) mentés régi geometriájú; a 2-es és a 3-as nem.
  let oldGeometry = (G.g.townGeometry || 1) < 2;
  upgradeTown();
  applyGeometry();
  if (G.g.treeLayout != 1) plantTrees();
  else cleanTrees();
  for (let [p, radius] of oldGeometry
    ? [
        [G.me, 0.41],
        [G.van, VAN.relocate],
      ]
    : []) {
    let blocked = (point) =>
      G.g.nodes.some(
        (n) =>
          "HK".includes(n.t) &&
          Math.hypot(n.x - point.x, n.y - point.y) < radius,
      );
    if (blocked(p)) {
      let original = { x: p.x, y: p.y },
        found = false;
      for (let r = 0.1; r <= 2 && !found; r += 0.1)
        for (let i = 0; i < 32; i++) {
          let candidate = {
            x: original.x + r * Math.cos((i * Math.PI) / 16),
            y: original.y + r * Math.sin((i * Math.PI) / 16),
          };
          if (
            Math.abs(candidate.x) < mapHalf &&
            Math.abs(candidate.y) < mapHalf &&
            !blocked(candidate)
          ) {
            Object.assign(p, candidate);
            found = true;
            break;
          }
        }
    }
  }
  ensureInventory();
  for (let n of G.g.nodes || []) {
    n.links ||= [];
    n.sp ||= [];
    n.splitters ||= [];
    n.tray ||= {
      left: null,
      right: null,
      filter: "all",
      collapsed: [],
      tableFilter: false,
    };
    n.history ||= [];
  }
  trace();
  hide();
} catch {
  freshLevel("normal");
  save();
}
// győzelmi panel: a betöltés utáni első trace() után, így régi, kész
// mentésnél nem ugrik fel utólag
// A panelt a hívó művelet (például a kötéstálca újrarajzolása) után, a
// következő eseményciklusban mutatja, így az nem írja felül.
G.onWin = () => {
  save();
  setTimeout(winPanel, 0);
};
G.mode = 1; // a játék FPS nézetben indul (V: izometrikus)
cv.onwheel = (e) => {
  if (G.mode == 2) zoomStep(Math.sign(e.deltaY));
};
setInterval(save, 2000);
setupActions(ui);
setupHelp();
toolbarModule.setupToolbar(setupActions);
setupAudio();
setupKeyboard();
setupPointer();
setupLoop();
setupCharacters();
// Hibakereséshez és a böngészőteszthez (a petikében is így: window.__game).
window.__game = Object.assign(
  { G, THREE },
  stateModule,
  townModule,
  plannerModule,
  networkModule,
  runtimeModule,
  scene3dModule,
  sceneryModule,
  populationModule,
  movementModule,
  vehiclePhysicsModule,
  vehicleModule,
  rendererModule,
  mapModule,
  equipmentModule,
  trayModule,
  tray3dModule,
  tray3dLayoutModule,
  menuModule,
  keyboardModule,
  pointerModule,
  idsModule,
  vanModule,
  collideModule,
  badgeModule,
  signalsModule,
  streetlightsModule,
  daytimeModule,
  starsModule,
  ambientModule,
  audioModule,
  carsModule,
  occlusionModule,
  skyModule,
  qualityModule,
  helpModule,
  toolbarModule,
  loopModule,
  actionsModule,
  cameraModule,
  charactersModule,
  rigModule,
  layoutModule,
  terrainModule,
  propsModule,
  playgroundModule,
  { layoutModule, terrainModule, propsModule },
);
// A town.js geometriamértékei élő kötések: a fogantyú mindig a mostanit adja.
for (const k of ["roadHalf", "shoulderHalf", "mapHalf"])
  Object.defineProperty(window.__game, k, { get: () => townModule[k] });
