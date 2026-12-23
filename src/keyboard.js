import { turnBy, zoomReset, zoomStep } from "./camera.js";
import { VAN } from "./van.js";
import { introKey } from "./intro.js";
import { G } from "./state.js";
import { ui } from "./state.js";
import { node } from "./network.js";
import { dist, hide, save, say } from "./runtime.js";
import { sameGround } from "./terrain.js";
import {
  cancelCable,
  equip,
  HAND_KEYS,
  openCargo,
  showCarried,
  useKey,
} from "./equipment.js";
import { tray, trayUndo } from "./tray.js";
import { draftKey } from "./draftui.js";
import { hintPanel, menu, ticketTip } from "./menu.js";
import { guide } from "./guide.js";
import { toggleHelp } from "./help.js";
import { release } from "./pointer.js";
import { ESC_TIP, escAction, toggleFullscreen } from "./fullscreen.js";
import { switchView, toggleMap, toggleSound } from "./toolbar.js";
import {
  cancelE,
  closeRadial,
  pressE,
  radialKey,
  releaseE,
  releaseRadial,
} from "./radial.js";
import { heistRide, toggleCrouch, toggleTree } from "./glincs.js";
import { exitPoint } from "./exit.js";
export { exitPoint } from "./exit.js";

export function setupKeyboard() {
  window.onkeydown = onKeyDown;
  window.onkeyup = (e) => {
    const k = e.key.toLowerCase();
    delete G.keys[k];
    // a gyűrűt nyitó E felengedése a kijelölt elemet választja; rövid E (a
    // gyűrű küszöbe előtt felengedve): a szokásos E művelet
    const how = k == "e" && !G.heist ? releaseE(performance.now()) : null;
    if (how == "ring") releaseRadial();
    if (how == "short" && G.view == "play" && ui.hidden) {
      useKey();
      save();
    }
  };
  window.onblur = () => {
    G.keys = {};
    cancelE();
    closeRadial();
  };
}
// Beszállás és kiszállás (F, illetve az érintőgomb).
export function boardVan() {
  if (G.start || !(G.ride || dist(G.me, G.van) < VAN.board)) return;
  if (G.ride && Math.abs(G.vehicleSpeed) > 0.15) {
    say("Kiszállás előtt állj meg.");
    return;
  }
  // Az új település terepén a kocsiba csak azonos szintről (rámpán a kocsi
  // mellől) lehet beszállni, kiszállni pedig a kormány oldalán, a túloldalon, hátul
  // vagy elöl, ahol a hely ugyanazon a szinten szabad (épületen kívül, a
  // pályán belül).
  let exit;
  if (G.ride) {
    exit = exitPoint();
    if (!exit) {
      say("Itt nem lehet kiszállni: nincs szabad hely a kocsi mellett.");
      return;
    }
  } else if (!sameGround(G.me, G.van)) {
    say("A kocsi másik szinten áll, onnan nem lehet beszállni.");
    return;
  }
  G.ride = !G.ride;
  heistRide();
  G.vehicleSpeed = 0;
  G.wheelTurn = 0;
  if (G.ride) {
    G.doorOpen = false;
    G.angle = G.van.a;
    G.me = { x: G.van.x, y: G.van.y };
  } else G.me = exit;
  save();
}
// Tipp (J): hibajegynél a hiba helye, egyébként a hiányzó anyag.
export function showTip() {
  if (G.g.ticket) ticketTip();
  else if (G.shortage) hintPanel();
  else say("Most elég az anyag a befejezéshez.");
}
function onKeyDown(e) {
  let k = e.key.toLowerCase();
  if (G.view == "start") return; // kezdőképernyő: csak a gombok működnek
  if (G.view == "intro") return introKey(e); // bevezető: csak a kihagyás
  // nyitott gyorsmenü: A/D körbe, W kifelé, S befelé, E választ, Esc bezár
  if (G.radial) {
    if (!e.repeat) radialKey(k);
    e.preventDefault();
    return;
  }
  if (e.ctrlKey && k == "z" && G.view == "tray") {
    e.preventDefault();
    trayUndo(node(G.sel));
    return;
  }
  // Esc: nyitott panelt vagy térképet bezár (FPS-ben a rögzítés magától
  // visszaáll, mint a kattintásos bezárásnál); játék közben elengedi az egeret.
  // Teljes képernyőn, elfogott Escnél (fullscreen.js) játék közben csak tippet
  // ad: az egeret a nyomva tartott Esc engedi el (a böngésző kezeli). A
  // preventDefault miatt a rövid Esc nem lép ki a teljes képernyőből.
  if (k == "escape") {
    const what = escAction({
      panel: !ui.hidden,
      play: G.view == "play",
      fullscreen: G.fullscreen,
      escLocked: G.escLocked,
    });
    if (G.fullscreen) e.preventDefault();
    if (what == "release") release();
    else if (what == "tip") {
      if (!e.repeat) say(ESC_TIP);
    } else hide();
    return;
  }
  if (e.repeat) return;
  // I: az inventorit be is zárja, a raktárképernyőről pedig oda vált
  if (k == "i" && G.view == "inventory") return hide();
  if (k == "i" && G.view == "bag") return showCarried();
  if (!ui.hidden) return;
  if (k == "m") {
    toggleMap();
    return;
  }
  if (G.view == "map" && !G.heist && !e.ctrlKey && draftKey(k)) return;
  // győzelem után a térképen az R a referenciaterv-réteget kapcsolja
  if (k == "r" && G.view == "map" && G.g.won && !G.draftOn && !G.heist) {
    G.planLayer = !G.planLayer;
    return;
  }
  if (G.view != "play") return;
  G.keys[k] = true;
  if (k == "v") switchView();

  if (k.startsWith("arrow")) e.preventDefault();
  if (G.mode == 2 && k == "arrowright") turnBy(1);
  if (G.mode == 2 && k == "arrowleft") turnBy(-1);
  if (G.mode == 2 && k == "+") zoomStep(-1);
  if (G.mode == 2 && k == "-") zoomStep(1);
  if (G.mode == 2 && k == "z" && !e.ctrlKey) zoomReset();
  // Glincs Titkos Akciója: az E nyomva tartva dolgozik (glincs.js), az építés billentyűi alszanak
  if (G.heist) {
    if (k == "c") toggleCrouch();
    if (k == "g") toggleTree();
    if (k == "f") boardVan();
    if (k == "h") toggleHelp();
    if (k == "k") toggleFullscreen();
    if (k == "o") menu();
    if (k == "u") guide();
    if (k == "n") toggleSound();
    return;
  }
  // 1–4: kábeltípus, 5: kötődoboz, 0: üres kéz (autóban nem)
  if (HAND_KEYS[k] && !G.ride && !e.ctrlKey) equip(...HAND_KEYS[k]);
  if (k == "h") toggleHelp();
  if (k == "k") toggleFullscreen();
  if (k == "o") menu();
  if (k == "u") guide();
  if (k == "j") showTip();
  if (k == "n") toggleSound();
  if (k == "i" && !G.ride) showCarried();
  if (k == "x") cancelCable();
  // E: nyomva tartva gyorsmenü (radial.js), röviden a felengedéskor a
  // szokásos művelet (onkeyup)
  if (k == "e") pressE(performance.now());
  if (k == "t" && !G.ride && G.near?.box && G.near.t != "H") {
    G.sel = G.near.id;
    G.chosen = "";
    tray();
  }
  if (k == "b" && !G.ride && !G.start) openCargo();
  if (k == "f") boardVan();
  save();
}
