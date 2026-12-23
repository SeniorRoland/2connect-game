import { zoomStep } from "./camera.js";
// GTMR – belépési pont: modulok betöltése, mentés visszaállítása, indítás.
import "@fontsource/patrick-hand/latin.css";
import "@fontsource/patrick-hand/latin-ext.css";
import "./style.css";
import * as THREE from "three";
import { G } from "./state.js";
import { cv, ui } from "./state.js";
import { save, world3 } from "./runtime.js";
import { loadSaved, recordWin, setupStart, startScreen } from "./start.js";
import * as startModule from "./start.js";
import * as nameModule from "./name.js";
import * as radialModule from "./radial.js";
import { setupRadial } from "./radial.js";

import * as stateModule from "./state.js";
import * as townModule from "./town.js";
import * as plannerModule from "./planner.js";
import { ticketDonePanel, winPanel } from "./menu.js";
import * as ticketModule from "./ticket.js";
import * as draftModule from "./draft.js";
import * as draftuiModule from "./draftui.js";
import * as tutorModule from "./tutor.js";
import * as savefileModule from "./savefile.js";
import * as networkModule from "./network.js";
import * as runtimeModule from "./runtime.js";
import * as scene3dModule from "./scene3d.js";
import * as sceneryModule from "./scenery.js";
import * as sleighModule from "./sleigh.js";
import * as winterwearModule from "./winterwear.js";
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
import * as guideModule from "./guide.js";
import * as keyboardModule from "./keyboard.js";
import * as pointerModule from "./pointer.js";
import * as fullscreenModule from "./fullscreen.js";
import * as loopModule from "./loop.js";
import { startRenderer } from "./scene3d.js";
import { setupKeyboard } from "./keyboard.js";
import { setupPointer } from "./pointer.js";
import { setupFullscreen } from "./fullscreen.js";
import { setupLoop } from "./loop.js";
import { setupActions } from "./actions.js";
import * as actionsModule from "./actions.js";
import * as cameraModule from "./camera.js";
import * as charactersModule from "./characters.js";
import { setupCharacters } from "./characters.js";
import * as rigModule from "./rig.js";
import * as layoutModule from "./layout.js";
import * as terrainModule from "./terrain.js";
import * as spanModule from "./span.js";
import * as propsModule from "./props.js";
import * as playgroundModule from "./playground.js";
import * as kidsModule from "./kids.js";
import * as skyModule from "./sky.js";
import * as qualityModule from "./quality.js";
import * as helpModule from "./help.js";
import { setupHelp } from "./help.js";
import { setupLegend } from "./map.js";
import * as toolbarModule from "./toolbar.js";
import { setupSky } from "./sky.js";
import * as occlusionModule from "./occlusion.js";
import * as idsModule from "./ids.js";
import * as vanModule from "./van.js";
import * as vanPoseModule from "./vanpose.js";
import * as windowsModule from "./windows.js";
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
import * as winterModule from "./winter.js";
import * as printsModule from "./prints.js";
import * as snowfallModule from "./snowfall.js";
import { setupAudio } from "./audio.js";
import * as carlightsModule from "./carlights.js";
import * as cheatModule from "./cheat.js";
import * as introModule from "./intro.js";
import * as touchmodeModule from "./touchmode.js";
import * as touchModule from "./touch.js";
import * as installModule from "./install.js";
import * as dezsoModule from "./dezso.js";
import { setupIntro } from "./intro.js";
import { setupDezso } from "./dezso.js";
import * as aimModule from "./aim.js";
import * as dismantleModule from "./dismantle.js";
import * as mutterModule from "./mutter.js";
import * as disguiseModule from "./disguise.js";
import * as wantedModule from "./wanted.js";
import * as navModule from "./nav.js";
import * as policeModule from "./police.js";
import * as glincsModule from "./glincs.js";
import * as glincsuiModule from "./glincsui.js";
import * as glincslookModule from "./glincslook.js";

startRenderer();
setupStreetLights(world3);
setupStars(world3);
setupSky(scene3dModule.renderer);
// Mentés nélkül (vagy olvashatatlan mentésnél) a kezdőképernyő nyílik, és a
// település csak a szint választása után készül. Félbehagyott mentésnél a
// kezdőképernyő a folytatást ajánlja; kész játék azonnal betölt.
let savedJson = null;
try {
  savedJson = localStorage.field3;
} catch {}
const loaded = savedJson != null && loadSaved(savedJson);
// győzelmi panel: a betöltés utáni első trace() után, így régi, kész
// mentésnél nem ugrik fel utólag
// A panelt a hívó művelet (például a kötéstálca újrarajzolása) után, a
// következő eseményciklusban mutatja, így az nem írja felül.
G.onWin = () => {
  recordWin();
  save();
  setTimeout(winPanel, 0);
};
G.onTicketDone = (t) => {
  save();
  setTimeout(() => ticketDonePanel(t), 0);
};
G.onHeist = (kind, result) =>
  setTimeout(() => glincsuiModule.heistEvent(kind, result), 0);
touchModule.setupTouch(); // a kezdőképernyő előtt: a body osztálya
installModule.setupInstall();
G.mode = 1; // a játék FPS nézetben indul (V: izometrikus)
winterModule.setupWinter();
setupStart(setupActions);
setupIntro();
setupDezso();
if (!loaded || !G.g.won) startScreen();
cv.onwheel = (e) => {
  if (G.mode == 2) zoomStep(Math.sign(e.deltaY));
};
setInterval(save, 2000);
setupActions(ui);
setupHelp();
setupLegend();
tutorModule.setupTutor();
draftuiModule.setupDraft(setupActions);
toolbarModule.setupToolbar(setupActions);
setupAudio();
setupKeyboard();
cheatModule.setupCheat(); // a setupKeyboard után: a gyorsbillentyű fut előbb
setupPointer();
setupFullscreen();
setupLoop();
setupCharacters();
setupRadial();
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
  sleighModule,
  winterwearModule,
  populationModule,
  movementModule,
  vehiclePhysicsModule,
  vehicleModule,
  carlightsModule,
  rendererModule,
  mapModule,
  equipmentModule,
  trayModule,
  tray3dModule,
  tray3dLayoutModule,
  menuModule,
  guideModule,
  keyboardModule,
  pointerModule,
  fullscreenModule,
  idsModule,
  vanModule,
  vanPoseModule,
  windowsModule,
  collideModule,
  badgeModule,
  signalsModule,
  streetlightsModule,
  daytimeModule,
  starsModule,
  ambientModule,
  winterModule,
  printsModule,
  snowfallModule,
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
  kidsModule,
  startModule,
  nameModule,
  radialModule,
  cheatModule,
  introModule,
  dezsoModule,
  ticketModule,
  savefileModule,
  tutorModule,
  draftModule,
  draftuiModule,
  spanModule,
  touchmodeModule,
  touchModule,
  installModule,
  aimModule,
  dismantleModule,
  mutterModule,
  disguiseModule,
  wantedModule,
  navModule,
  policeModule,
  glincsModule,
  glincsuiModule,
  glincslookModule,
  { layoutModule, terrainModule, propsModule },
);
// A town.js geometriamértékei élő kötések: a fogantyú mindig a mostanit adja.
for (const k of ["roadHalf", "shoulderHalf", "mapHalf"])
  Object.defineProperty(window.__game, k, { get: () => townModule[k] });
