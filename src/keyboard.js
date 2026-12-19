import { turnBy, zoomReset, zoomStep } from "./camera.js";
import { G } from "./state.js";
import { ui } from "./state.js";
import { node } from "./network.js";
import { cos, dist, hide, save, say, sin } from "./runtime.js";
import { cargoTarget } from "./vehicle.js";
import { canMove, isNewTown, sameGround } from "./terrain.js";
import { mapHalf, solidDistance } from "./town.js";
import {
  act,
  cancelCable,
  inventory,
  nearRear,
  openCargo,
  showCarried,
} from "./equipment.js";
import { tray, trayUndo } from "./tray.js";
import { menu } from "./menu.js";
import { toggleHelp } from "./help.js";
import { release } from "./pointer.js";
import { markWork } from "./characters.js";

// A kiszállás helye: a kocsi bal oldala (mint ma), ha az nem jó, a jobb
// oldala, a hátulja vagy az eleje; null, ha egyik sem szabad.
export function exitPoint() {
  const a = G.angle,
    from = { x: G.me.x, y: G.me.y };
  return (
    [
      [-sin(a) * 0.42, cos(a) * 0.42],
      [sin(a) * 0.42, -cos(a) * 0.42],
      [-cos(a) * 0.68, -sin(a) * 0.68],
      [cos(a) * 0.68, sin(a) * 0.68],
    ]
      .map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))
      .find(
        (p) =>
          (!isNewTown() ||
            (Math.abs(p.x) < mapHalf && Math.abs(p.y) < mapHalf)) &&
          canMove(from, p) &&
          solidDistance(p.x, p.y) > 0.1,
      ) ?? null
  );
}
export function setupKeyboard() {
  window.onkeydown = onKeyDown;
  window.onkeyup = (e) => delete G.keys[e.key.toLowerCase()];
  window.onblur = () => (G.keys = {});
}
function onKeyDown(e) {
  let k = e.key.toLowerCase();
  if (e.ctrlKey && k == "z" && G.view == "tray") {
    e.preventDefault();
    trayUndo(node(G.sel));
    return;
  }
  if (k == "escape") {
    release();
    hide();
    return;
  }
  if (e.repeat || !ui.hidden) return;
  if (k == "m") {
    G.view = G.view == "map" ? "play" : "map";
    G.keys = {};
    return;
  }
  if (G.view != "play") return;
  G.keys[k] = true;
  if (k == "v") G.mode = G.mode == 1 ? 2 : 1;

  if (k.startsWith("arrow")) e.preventDefault();
  if (G.mode == 2 && k == "arrowright") turnBy(1);
  if (G.mode == 2 && k == "arrowleft") turnBy(-1);
  if (G.mode == 2 && k == "+") zoomStep(-1);
  if (G.mode == 2 && k == "-") zoomStep(1);
  if (G.mode == 2 && k == "0") zoomReset();
  if (k == "h") toggleHelp();
  if (k == "o") menu();
  if (k == "i" && !G.ride) showCarried();
  if (k == "x") cancelCable();
  if (k == "e") {
    let cargo =
      G.mode == 1 && !G.ride && G.doorOpen && nearRear() && !G.start
        ? cargoTarget()
        : null;
    if (cargo) inventory(cargo);
    else markWork(act);
  }
  if (k == "t" && !G.ride && G.near?.box) {
    G.sel = G.near.id;
    G.chosen = "";
    tray();
  }
  if (k == "b" && !G.ride && !G.start) openCargo();
  if (k == "f" && !G.start && (G.ride || dist(G.me, G.van) < 0.88)) {
    if (G.ride && Math.abs(G.vehicleSpeed) > 0.15) {
      say("Kiszállás előtt állj meg.");
      return;
    }
    // Az új település terepén a kocsiba csak azonos szintről (rámpán a kocsi
    // mellől) lehet beszállni, kiszállni pedig a bal, a jobb oldalon, hátul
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
    G.vehicleSpeed = 0;
    G.wheelTurn = 0;
    if (G.ride) {
      G.doorOpen = false;
      G.angle = G.van.a;
      G.me = { x: G.van.x, y: G.van.y };
    } else G.me = exit;
  }
  save();
}
