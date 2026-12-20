import { panBy, rotateBy } from "./camera.js";
import { G } from "./state.js";
import { c, cv, ui } from "./state.js";
import { hypot, say } from "./runtime.js";
import { useKey } from "./equipment.js";

G.soft = false;
G.pending = false;
G.edge = 0;
G.vertical = 0;
G.ox = 0;
G.oy = 0;
export function centerLook(e) {
  G.ox = e.clientX;
  G.oy = e.clientY;
  G.edge = G.vertical = 0;
}
export function axis(v) {
  return Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - 9) / 48);
}
export function guide() {
  if (!playingFPS() || (!G.soft && document.pointerLockElement !== cv)) return;
  c.save();
  c.fillStyle = "white";
  c.strokeStyle = "#15394b";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(G.W / 2, G.H / 2, 3, 0, 7);
  c.fill();
  c.stroke();
  if (G.soft) {
    c.beginPath();
    c.arc(G.ox, G.oy, 57, 0, 7);
    c.fillStyle = "#13273855";
    c.fill();
    c.strokeStyle = "#ffffffaa";
    c.stroke();
    c.beginPath();
    c.arc(G.ox, G.oy, 9, 0, 7);
    c.stroke();
    let d = Math.max(1, hypot(G.edge, G.vertical));
    c.beginPath();
    c.arc(G.ox + (G.edge * 51) / d, G.oy + (G.vertical * 51) / d, 5, 0, 7);
    c.fillStyle = "#61ffce";
    c.fill();
  }
  c.restore();
}
// A bal kattintás jelentése (mellékhatás nélkül): "act" az alapakció (mint
// az E), "lock" az egér rögzítése, null semmi. Izometrikusan a kattintás
// akció, a húzás (moved: elmozdulás képpontban) körülnézés marad. FPS-ben
// rögzített egérnél (vagy a tiltott Pointer Lock kis körös vezérlésében)
// akció, rögzítés nélkül az első kattintás rögzít.
export const CLICK_SLOP = 5;
export function clickIntent({ mode, playing, ride, locked, soft, moved = 0 }) {
  if (!playing || ride) return null;
  if (mode == 2) return moved < CLICK_SLOP ? "act" : null;
  return locked || soft ? "act" : "lock";
}
export const playingFPS = () =>
  G.mode == 1 && !G.ride && G.view == "play" && ui.hidden;
export function release() {
  G.pending = G.soft = false;
  G.edge = 0;
  cv.style.cursor = "default";
  if (document.pointerLockElement === cv) document.exitPointerLock();
}
export function fallback() {
  if (!G.pending || !playingFPS() || document.pointerLockElement === cv) return;
  G.pending = false;
  G.soft = true;
  cv.style.cursor = "crosshair";
  say(
    "A böngésző nem engedte az egérrögzítést. A körön belül mozdítsd el az egeret. Kattintásra megáll a forgás. Esc • kurzor",
  );
}
export function capture(e) {
  if (
    e.button !== 0 ||
    !playingFPS() ||
    G.pending ||
    document.pointerLockElement === cv
  )
    return;
  centerLook(e);
  if (G.soft) return;
  cv.focus({ preventScroll: true });
  G.pending = true;
  try {
    let result = cv.requestPointerLock();
    result?.catch(fallback);
    setTimeout(fallback, 900);
  } catch {
    fallback();
  }
}
export function setupPointer() {
  document.addEventListener("pointerlockerror", fallback);
  document.addEventListener("pointerlockchange", () => {
    G.keys = {};
    G.soft = G.pending = false;
    G.edge = 0;
    cv.style.cursor = document.pointerLockElement === cv ? "none" : "default";
  });
  cv.tabIndex = 0;
  cv.style.outline = "none";
  // FPS: rögzített egérnél (vagy kis körös vezérlésnél) a bal kattintás az
  // alapakció; rögzítés nélkül a capture rögzít.
  cv.addEventListener("pointerdown", (e) => {
    if (e.button === 0 && playingFPS()) {
      const intent = clickIntent({
        mode: 1,
        playing: true,
        ride: G.ride,
        locked: document.pointerLockElement === cv,
        soft: G.soft,
      });
      if (intent == "act") {
        if (G.soft) centerLook(e);
        return useKey();
      }
    }
    capture(e);
  });
  cv.addEventListener("click", (e) => {
    if (!G.soft) capture(e);
  });
  cv.onmousemove = (e) => {
    if (G.view != "play" || G.ride) return;
    if (G.mode == 2) return;
    if (G.soft) {
      G.edge = axis(e.clientX - G.ox);
      G.vertical = axis(e.clientY - G.oy);
      return;
    }
    if (document.pointerLockElement !== cv) return;
    G.angle += e.movementX * 0.003;
    G.pitch = Math.max(-1.35, Math.min(1.35, G.pitch + e.movementY * 0.003));
  };
  cv.onmouseleave = () => {
    G.edge = G.vertical = 0;
  };
  window.addEventListener("blur", release);
  // Izometrikus nézetben: bal gombbal húzva körülnézés, középsővel szabad forgatás.
  let drag = null;
  cv.addEventListener("mousedown", (e) => {
    if (G.mode != 2 || G.view != "play" || !ui.hidden || e.button > 1) return;
    drag = { button: e.button, x: e.clientX, y: e.clientY, moved: 0 };
    if (e.button == 1) e.preventDefault();
  });
  window.addEventListener("mousemove", (e) => {
    if (!drag) return;
    const held = drag.button == 1 ? 4 : 1;
    if (G.mode != 2 || G.view != "play" || !(e.buttons & held)) {
      drag = null;
      return;
    }
    let dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.button == 1) rotateBy(dx);
    else panBy(dx, dy);
  });
  // húzás nélküli bal kattintás: alapakció (mint az E)
  window.addEventListener("mouseup", (e) => {
    const was = drag;
    drag = null;
    if (!was || was.button != 0 || e.button != 0) return;
    const intent = clickIntent({
      mode: G.mode,
      playing: G.view == "play" && ui.hidden,
      ride: G.ride,
      moved: was.moved,
    });
    if (G.mode == 2 && intent == "act") useKey();
  });
  window.addEventListener("blur", () => (drag = null));
}
