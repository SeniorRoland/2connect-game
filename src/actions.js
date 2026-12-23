// A panelek gombjainak és mezőinek műveletei, delegált eseménykezeléssel.
// A HTML-ben: data-action="név" data-args='[…]' (kattintás), data-change="név" (változás),
// draggable + data-side + data-drop (kötéstálca húzás).
import { G } from "./state.js";
import { freshLevel } from "./town.js";
import { node } from "./network.js";
import { hide, save } from "./runtime.js";
import { resumeGame, startGame, toStart } from "./start.js";
import {
  askCut,
  askUnbox,
  cancelCable,
  cut,
  unbox,
  equip,
  equipAndAct,
  equipSlot,
  repair,
  showCarried,
  selectSlot,
  transfer,
  transferAll,
  dropSlot,
  inspectNear,
  inspectSel,
  openCargo,
  useKey,
} from "./equipment.js";
import {
  tray,
  trayCable,
  trayCut,
  trayCutPair,
  trayUncut,
  trayDragStart,
  trayDrop,
  trayExpandPaszmas,
  trayTogglePaszmas,
  trayInstall,
  trayFanout,
  trayOneToOne,
  trayPaszma,
  trayPort,
  trayRemoveLink,
  trayRemoveSplitter,
  trayReset,
  traySetFilter,
  traySwap,
  trayTableFilter,
  trayTogglePaszma,
  trayUndo,
  trayView,
} from "./tray.js";
import { hintPanel, menu, requestTicket } from "./menu.js";
import { boardVan, showTip } from "./keyboard.js";
import { clickAction } from "./pointer.js";
import { openRadial } from "./radial.js";
import { turnBy } from "./camera.js";
import { applyTouch } from "./touch.js";
import { chooseTouch } from "./touchmode.js";
import { installApp, startLandscape } from "./install.js";
import { guide } from "./guide.js";
import {
  clearDraft,
  planSplitter,
  setDraftType,
  toggleDraft,
} from "./draftui.js";
import { startTutor, stopTutor } from "./tutor.js";
import { setVolume } from "./audio.js";
import { setTheme } from "./winter.js";
import {
  switchView,
  toggleHelpButton,
  toggleMap,
  toggleSound,
} from "./toolbar.js";
import {
  cancelImport,
  confirmImport,
  downloadSave,
  pickSave,
} from "./savefile.js";
import { toggleFullscreen } from "./fullscreen.js";
import { toggleCrouch, toggleTree } from "./glincs.js";
import { beginHeist, heistOffer, quitHeist } from "./glincsui.js";

export const actions = {
  hide,
  transfer,
  transferAll,
  showCarried,
  selectSlot,
  cancelCable,
  equip,
  inspectNear,
  equipAndAct,
  equipSlot,
  tray,
  repair,
  askUnbox,
  askCut,
  unbox,
  cut,
  inspectSel,
  // azonnali új játék (hibakereséshez, tesztekhez); a felületen startGame
  newGame(level) {
    freshLevel(level);
    save();
  },
  startGame(...args) {
    startLandscape();
    startGame(...args);
  },
  resumeGame() {
    startLandscape();
    resumeGame();
  },
  toStart,
  // a gyorsmenü pontfunkciói (a közeli pontra)
  openTray() {
    if (!G.near) return;
    G.sel = G.near.id;
    G.chosen = "";
    tray();
  },
  askCutNear(id) {
    if (!G.near) return;
    G.sel = G.near.id;
    askCut(id);
  },
  askUnboxNear() {
    if (!G.near) return;
    G.sel = G.near.id;
    askUnbox();
  },
  menu,
  // az ikonsor gombja kapcsol: nyitott útmutatót bezár
  guide: () => (G.view == "guide" ? hide() : guide()),
  showHint: hintPanel,
  toggleTutor() {
    if (G.g.tutor) stopTutor();
    else startTutor();
    save();
    hide();
  },
  requestTicket,
  toggleDraft,
  setDraftType,
  planSplitter,
  clearDraft,
  downloadSave,
  pickSave,
  confirmImport,
  cancelImport,
  showPlanMap() {
    hide();
    G.planLayer = true;
    G.view = "map";
  },
  keepBuilding: hide,
  trayUndoSel: () => trayUndo(node(G.sel)),
  traySwap,
  trayFanout,
  trayOneToOne,
  trayCutPair,
  trayReset,
  traySetFilter,
  trayExpandPaszmas,
  trayTogglePaszmas,
  trayPort,
  trayCut,
  trayUncut,
  trayRemoveLink,
  trayRemoveSplitter,
  trayInstall,
  trayTogglePaszma,
  toggleSplitterChoices(e, element) {
    let choices = element.nextElementSibling;
    if (choices) choices.hidden = !choices.hidden;
  },
  trayCable,
  trayTableFilter,
  trayView,
  trayPaszma,
  setVolume,
  setTheme(mode) {
    setTheme(mode);
    if (G.view == "menu") menu();
  },
  switchView,
  toggleSound,
  toggleHelpButton,
  toggleMap,
  toggleFullscreen,
  // érintőgombok (touch.js)
  clickAction,
  useNear() {
    useKey();
    save();
  },
  boardVan,
  openCargo() {
    openCargo();
    save();
  },
  openRadial,
  showTip,
  turnView: turnBy,
  togglePlanLayer: () => (G.planLayer = !G.planLayer),
  setTouch(choice) {
    chooseTouch(choice);
    applyTouch();
    if (G.view == "menu") menu();
  },
  installApp,
  // Glincs Titkos Akciója (glincs.js, glincsui.js)
  heistOffer,
  startHeist: beginHeist,
  quitHeist,
  toggleCrouch,
  toggleTree,
  // nyomva tartott gomb: a felengedést a touch.js figyeli
  holdWork: () => G.heist && (G.heist.held = true),
};

export const argsOf = (element) =>
  element.dataset.args ? JSON.parse(element.dataset.args) : [];

export function setupActions(root) {
  root.addEventListener("click", (e) => {
    let element = e.target.closest("[data-action]");
    if (!element || !root.contains(element)) return;
    actions[element.dataset.action](...argsOf(element), e, element);
  });
  root.addEventListener("change", (e) => {
    let element = e.target.closest("[data-change]");
    if (!element) return;
    let value = element.type == "checkbox" ? element.checked : element.value;
    actions[element.dataset.change](value, ...argsOf(element));
  });
  root.addEventListener("dragstart", (e) => {
    let slot = e.target.closest("[draggable][data-move]");
    if (slot) {
      e.dataTransfer.setData(
        "text/plain",
        JSON.stringify({
          move: JSON.parse(slot.dataset.move),
          from: slot.dataset.from,
        }),
      );
      e.dataTransfer.effectAllowed = "move";
      return;
    }
    let element = e.target.closest("[draggable][data-side]");
    if (element) trayDragStart(e, element.id, +element.dataset.side);
  });
  root.addEventListener("dragover", (e) => {
    if (e.target.closest("[data-drop], [data-store]")) e.preventDefault();
  });
  root.addEventListener("drop", (e) => {
    let store = e.target.closest("[data-store]");
    if (store) {
      e.preventDefault();
      let data = {};
      try {
        data = JSON.parse(e.dataTransfer.getData("text/plain"));
      } catch {}
      dropSlot(data.move, data.from, store.dataset.store);
      return;
    }
    let element = e.target.closest("[data-drop]");
    if (element) trayDrop(e, element.id, +element.dataset.side);
  });
}
