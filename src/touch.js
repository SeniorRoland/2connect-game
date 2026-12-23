// Érintéses vezérlés: mozgáskar (bal), FPS-ben nézőkar (jobb), helyzethez illő
// gombok, izometrikusan húzásos körülnézés és kétujjas nagyítás, a raktérben
// hosszú nyomás. A számoló függvények mellékhatás nélküliek; a DOM és a
// figyelők a setupTouch-ban jönnek létre.
import { G, cv, ui } from "./state.js";
import { btn, dist } from "./runtime.js";
import { VAN } from "./van.js";
import { panBy, zoomBy } from "./camera.js";
import { actions, argsOf } from "./actions.js";
import { clickLabel, eLabel, nearRear } from "./equipment.js";
import { release } from "./pointer.js";
import { heistTask } from "./glincs.js";
import { TOUCH_ICON } from "./touchmode.js";

export const STICK = { DEAD: 0.14, RUN: 1, LOOK_X: 2.9, LOOK_Y: 1.8 };
const still = () => ({ x: 0, y: 0, run: false });
G.stick = still(); // mozgáskar: x jobbra, y lefelé, −1…1
G.lookStick = still(); // nézőkar

// Az ujj elmozdulása a kar közepétől (képpont) → irány és erő. A holttér után
// folyamatosan nő; a kar peremén és azon túl run igaz.
export function stickVector(dx, dy, radius) {
  const len = Math.hypot(dx, dy) / radius;
  if (len < STICK.DEAD) return still();
  const k = (Math.min(1, len) - STICK.DEAD) / (1 - STICK.DEAD) / len / radius;
  return { x: dx * k, y: dy * k, run: len >= STICK.RUN };
}
// Billentyűk és kar együtt: előre, oldalra (−1…1) és futás. Autóban a
// kormányzás közbeni kis függőleges elmozdulás nem ad gázt.
export function moveInput(keys, stick = still(), ride = false) {
  const one = (v) => Math.max(-1, Math.min(1, v)),
    y = ride && Math.abs(stick.y) < 0.25 ? 0 : stick.y;
  return {
    forward: one(+!!keys.w - +!!keys.s - y),
    side: one(+!!keys.d - +!!keys.a + stick.x),
    run: !!keys.shift || (!ride && stick.run),
  };
}
// A nézőkar elfordulása egy képkocka alatt; középen finomabb.
export function lookStep(stick, dt) {
  const f = 0.35 + 0.65 * Math.hypot(stick.x, stick.y);
  return {
    turn: stick.x * f * STICK.LOOK_X * dt,
    pitch: stick.y * f * STICK.LOOK_Y * dt,
  };
}

// A látható gombok: az éppen végrehajtható műveletek és az állandók.
// s: { view, panel, mode, ride, start, click, e, tray, rear, doorOpen, van,
//      tip, won, planning, heist: { work, crouch, tree } }
export function touchButtons(s) {
  const out = [],
    add = (id, icon, label, action, ...args) =>
      out.push({ id, icon, label, action, args });
  if (s.panel) return out;
  if (s.view == "map") {
    if (s.won && !s.planning && !s.heist)
      add("plan", "plan", "Referenciaterv", "togglePlanLayer");
    return out;
  }
  if (s.view != "play") return out;
  if (s.ride) add("board", "car", "Kiszállás", "boardVan");
  else if (s.heist) {
    if (s.heist.work) add("work", "use", s.heist.work, "holdWork");
    if (!s.heist.tree)
      add(
        "crouch",
        "crouch",
        s.heist.crouch ? "Felállás" : "Guggolás",
        "toggleCrouch",
      );
    // alatta az erő sávja (style.css, --tree)
    add("tree", "tree", s.heist.tree ? "Vissza" : "Fa alak", "toggleTree");
    if (s.van) add("board", "car", "Beszállás", "boardVan");
  } else {
    if (s.click) add("act", "act", s.click, "clickAction");
    if (s.e && s.e != s.click) add("use", "use", s.e, "useNear");
    if (s.start) add("cancel", "cut", "Kábel megszakítása", "cancelCable");
    if (s.tray) add("tray", "tray", "Kötéstálca", "openTray");
    const door = "Hátsó ajtó " + (s.doorOpen ? "bezárása" : "nyitása");
    if (s.rear && !s.start && s.click != door)
      add("door", "door", door, "openCargo");
    if (s.van && !s.start) add("board", "car", "Beszállás", "boardVan");
    add("ring", "ring", "Gyorsmenü", "openRadial");
    add("bag", "bag", "Inventori", "showCarried");
  }
  if (s.tip && !s.heist) add("tip", "tip", "Tipp", "showTip");
  if (s.mode == 2) {
    // a sor jobbról balra épül: így a Balra kerül balra
    add("right", "right", "Jobbra", "turnView", 1);
    add("left", "left", "Balra", "turnView", -1);
  }
  return out;
}

let root = null,
  acts = null,
  shown = "";
const sticks = {};
function setupStick(id, key, label) {
  const el = document.createElement("div");
  el.id = id;
  el.className = "stick";
  el.setAttribute("aria-label", label);
  el.innerHTML = "<div><i></i></div>";
  const base = el.firstChild,
    knob = base.firstChild;
  let pointer = null;
  const set = (v) => {
      G[key] = v;
      base.classList.toggle("run", v.run && key == "stick" && !G.ride);
    },
    move = (e) => {
      if (e.pointerId !== pointer) return;
      const r = base.getBoundingClientRect(),
        R = r.width / 2,
        dx = e.clientX - r.left - R,
        dy = e.clientY - r.top - R,
        k = Math.min(1, R / (Math.hypot(dx, dy) || 1));
      knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
      set(stickVector(dx, dy, R));
    },
    stop = () => {
      if (pointer == null) return;
      pointer = null;
      knob.style.transform = "";
      set(still());
    },
    end = (e) => e.pointerId === pointer && stop();
  el.addEventListener("pointerdown", (e) => {
    if (pointer != null) return;
    pointer = e.pointerId;
    try {
      el.setPointerCapture(e.pointerId);
    } catch {}
    move(e);
  });
  el.addEventListener("pointermove", move);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    el.addEventListener(type, end);
  root.append(el);
  sticks[key] = { el, stop };
}
const stopSticks = () => Object.values(sticks).forEach((s) => s.stop());

// Izometrikus nézet: egy ujj húzása körülnézés, két ujjé nagyítás.
function setupGestures() {
  const fingers = new Map(),
    active = () => G.touch && G.mode == 2 && G.view == "play" && ui.hidden,
    gap = () => {
      const [a, b] = [...fingers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y) || 1;
    };
  cv.addEventListener("pointerdown", (e) => {
    if (!G.touch || e.pointerType != "touch") return;
    // az utánzott egéresemények (húzás, alapakció) elmaradnak
    e.preventDefault();
    if (active()) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  cv.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (!active()) return fingers.clear();
    const before = fingers.size == 2 ? gap() : 0,
      dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (before) zoomBy(before / gap());
    else if (fingers.size == 1) panBy(dx, dy);
  });
  for (const type of ["pointerup", "pointercancel"])
    window.addEventListener(type, (e) => fingers.delete(e.pointerId));
}
// Raktér: hosszú nyomás a slot teljes készletét viszi át (mint a Shift).
export const HOLD_ALL = 450;
function setupHold() {
  let timer = 0,
    from = null,
    held = false,
    swallow = 0;
  const clear = () => {
    clearTimeout(timer);
    from = null;
  };
  ui.addEventListener("pointerdown", (e) => {
    clear();
    held = false;
    const slot = G.touch && e.target.closest('.slot[data-action="transfer"]');
    if (!slot) return;
    from = { x: e.clientX, y: e.clientY };
    timer = setTimeout(() => {
      clear();
      held = true;
      actions.transfer(...argsOf(slot), { shiftKey: true });
    }, HOLD_ALL);
  });
  window.addEventListener("pointermove", (e) => {
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 10)
      clear();
  });
  window.addEventListener("pointercancel", clear);
  window.addEventListener("pointerup", () => {
    clear();
    if (held) swallow = performance.now() + 400;
    held = false;
  });
  // a hosszú nyomás utáni kattintás ne vigyen át még egyet
  window.addEventListener(
    "click",
    (e) => {
      if (performance.now() > swallow) return;
      swallow = 0;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
}

export function applyTouch() {
  document.body.classList.toggle("touch", G.touch);
  stopSticks();
  if (G.touch) release();
}
export function setupTouch() {
  root = document.createElement("div");
  root.id = "touch";
  acts = document.createElement("div");
  acts.id = "touch-acts";
  root.append(acts);
  setupStick("stick-move", "stick", "Mozgás");
  setupStick("stick-look", "lookStick", "Nézelődés");
  document.body.append(root);
  // A gomb lenyomásra működik: így akkor is, ha közben a másik kéz egy kart
  // tart (a böngésző a második ujjból nem mindig csinál kattintást). A
  // touchstart elnyelése miatt nem jön utólag kattintás a megnyíló panelre.
  root.addEventListener("touchstart", (e) => e.preventDefault(), {
    passive: false,
  });
  const run = (e) => {
    const button = e.target.closest("[data-action]");
    if (button) actions[button.dataset.action](...argsOf(button), e, button);
  };
  acts.addEventListener("pointerdown", (e) => e.button === 0 && run(e));
  acts.addEventListener("click", (e) => e.detail === 0 && run(e)); // billentyűzet
  // Glincs Titkos Akciója: a munka a gomb elengedéséig tart
  for (const type of ["pointerup", "pointercancel", "blur"])
    window.addEventListener(type, () => G.heist && (G.heist.held = false));
  // hosszú nyomásra ne nyíljon helyi menü, és ne induljon natív húzás
  for (const type of ["contextmenu", "dragstart"])
    document.addEventListener(
      type,
      (e) => {
        if (!G.touch) return;
        e.preventDefault();
        e.stopPropagation();
      },
      true,
    );
  window.addEventListener("blur", stopSticks);
  setupGestures();
  setupHold();
  applyTouch();
}
// Képkockánként; a gombsor csak változáskor épül újra.
export function renderTouch() {
  if (!root) return;
  const free = G.touch && ui.hidden && !G.radial && !G.rotateAsk,
    play = free && G.view == "play";
  root.hidden = !free || !["play", "map"].includes(G.view);
  sticks.stick.el.hidden = !play;
  sticks.lookStick.el.hidden = !play || G.mode != 1 || !!G.ride;
  for (const s of Object.values(sticks)) if (s.el.hidden) s.stop();
  if (root.hidden) return;
  root.classList.toggle("two", !sticks.lookStick.el.hidden);
  const rear = !G.ride && nearRear(),
    list = touchButtons({
      view: G.view,
      panel: !ui.hidden,
      mode: G.mode,
      ride: G.ride,
      start: G.start,
      click: clickLabel(),
      e: eLabel(),
      tray: G.near?.box && G.near.t != "H",
      rear,
      doorOpen: G.doorOpen,
      van: dist(G.me, G.van) < VAN.board,
      tip: !!G.g.ticket || !!G.shortage,
      won: !!G.g.won,
      planning: !!G.draftOn,
      heist: G.heist && {
        work: heistTask()?.time ? heistTask().label : null,
        crouch: G.heist.crouch,
        tree: G.heist.tree.on,
      },
    }),
    html = list
      .map((b) =>
        btn(
          TOUCH_ICON[b.icon] + "<span>" + b.label + "</span>",
          b.action,
          ...b.args,
        ).replace("<button", '<button data-id="' + b.id + '"'),
      )
      .join("");
  if (html != shown) acts.innerHTML = shown = html;
  if (G.heist) acts.style.setProperty("--tree", G.heist.tree.left.toFixed(2));
}
