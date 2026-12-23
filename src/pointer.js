import { panBy, rotateBy } from "./camera.js";
import { G } from "./state.js";
import { c, cv, ui } from "./state.js";
import { say } from "./runtime.js";
import { primaryAction } from "./equipment.js";

G.pending = false;
// A rögzítés utolsó megszűnésének ideje (performance.now). A Chrome ezután kb.
// 1 másodpercig elutasítja az újrarögzítést; ilyenkor a kérés a várakozás
// végén megismétlődik. Körös (soft) tartalék vezérlés nincs: tartós tiltásnál
// (például beágyazott oldalon) a nyilakkal lehet nézelődni.
G.lockExit = null;
export const LOCK_COOLDOWN = 1100;
export function lockRetryDelay(now, lastExit) {
  if (lastExit == null) return 0;
  return Math.max(0, LOCK_COOLDOWN - (now - lastExit));
}
// Célkereszt rögzített egérnél.
export function guide() {
  if (!playingFPS() || document.pointerLockElement !== cv) return;
  c.save();
  c.fillStyle = "white";
  c.strokeStyle = "#15394b";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(G.W / 2, G.H / 2, 3, 0, 7);
  c.fill();
  c.stroke();
  c.restore();
}
// A bal kattintás jelentése (mellékhatás nélkül): "act" az alapakció (mint
// az E), "lock" az egér rögzítése, null semmi. Izometrikusan a kattintás
// akció, a húzás (moved: elmozdulás képpontban) körülnézés marad. FPS-ben
// rögzített egérnél akció, rögzítés nélkül a kattintás rögzít.
export const CLICK_SLOP = 5;
export function clickIntent({ mode, playing, ride, locked, moved = 0 }) {
  if (!playing || ride) return null;
  if (mode == 2) return moved < CLICK_SLOP ? "act" : null;
  return locked ? "act" : "lock";
}
// Az inventoriból kézbe vétel utáni pillanatban (equipment.js: CLICK_GUARD) a
// kattintás még a bezárt panelnek szólt, nem alapakció.
export function clickAction() {
  if (performance.now() < (G.clickGuard || 0)) return;
  primaryAction();
}
export const playingFPS = () =>
  G.mode == 1 && !G.ride && G.view == "play" && ui.hidden;
// Panel vagy térkép miatt elengedett rögzítés (FPS-ben gyalog): bezáráskor a
// játék magától visszakéri, kattintásos és Esc-es bezárás után is. Az Esc nem
// aktiváló mozdulat, de a böngésző aktiválás nélkül is engedi az
// újrarögzítést, ha a legutóbbi feloldást maga az oldal végezte
// (exitPointerLock); ezt jegyzi a G.scriptExit. Ha a felhasználó oldotta fel
// (Esc rögzített egérnél), a visszakéréshez felhasználói mozdulat kell.
G.relock = false;
G.scriptExit = false;
let exiting = false;
export function release(resume = false) {
  G.relock = resume && (G.pending || document.pointerLockElement === cv);
  G.pending = false;
  cv.style.cursor = "default";
  if (document.pointerLockElement === cv) {
    exiting = true;
    document.exitPointerLock();
  }
}
// A rögzítés változása (pointerlockchange): feloldáskor megjegyzi, ki oldotta fel.
export function lockChanged(locked) {
  if (!locked) G.scriptExit = exiting;
  exiting = false;
}
// Rögzítéskérés. raw (teljes képernyős mód): nyers egérmozgás
// (unadjustedMovement, az operációs rendszer gyorsítása nélkül). Ha a böngésző
// ezt nem tudja (NotSupportedError szinkron hibaként vagy elutasított
// ígéretként), sima rögzítést kér. A Firefox és a Safari az opciót figyelmen
// kívül hagyja. Más hiba (például a várakozási idő) az onFail-re jut.
export function lockPointer(el, raw, onFail) {
  const plain = () => {
    try {
      el.requestPointerLock()?.catch?.(onFail);
    } catch {
      onFail();
    }
  };
  if (!raw) return plain();
  const unsupported = (e) => e?.name == "NotSupportedError";
  try {
    el.requestPointerLock({ unadjustedMovement: true })?.catch?.((e) =>
      unsupported(e) ? plain() : onFail(),
    );
  } catch (e) {
    if (unsupported(e)) plain();
    else onFail();
  }
}
let retried = false;
function request() {
  if (!playingFPS() || G.touch || document.pointerLockElement === cv) {
    G.pending = false;
    return;
  }
  cv.focus({ preventScroll: true });
  G.pending = true;
  lockPointer(cv, G.fullscreen, refused);
  // ha a böngésző nem válaszol, a következő kattintás újra próbálhatja
  setTimeout(() => (G.pending = false), 2500);
}
// Elutasított rögzítés: ha a várakozási időbe esett, egyszer újrapróbálja,
// különben csak jelzi (körös vezérlés nincs).
function refused() {
  if (!G.pending) return;
  G.pending = false;
  const wait = lockRetryDelay(performance.now(), G.lockExit);
  if (!retried && wait > 0) {
    retried = true;
    G.pending = true;
    setTimeout(request, wait);
    return;
  }
  if (playingFPS())
    say(
      "A böngésző most nem engedte az egérrögzítést. Kattints újra, vagy nézelődj a nyilakkal.",
    );
}
export function shouldResume({ relock, playing, locked, active, scriptExit }) {
  return !!relock && playing && !locked && (active !== false || !!scriptExit);
}
export function resume() {
  const ok = shouldResume({
    relock: G.relock,
    playing: playingFPS(),
    locked: document.pointerLockElement === cv,
    active: navigator.userActivation?.isActive,
    scriptExit: G.scriptExit,
  });
  if (!ok || G.pending) return;
  G.relock = false;
  lockSoon();
}
export function capture(e) {
  if (
    G.touch || // érintéssel a kar forgat, nincs egérrögzítés
    e.button !== 0 ||
    !playingFPS() ||
    G.pending ||
    document.pointerLockElement === cv
  )
    return;
  lockSoon();
}
function lockSoon() {
  retried = false;
  const wait = lockRetryDelay(performance.now(), G.lockExit);
  if (wait > 0) {
    // még tart a böngésző várakozási ideje: a kérés a végén indul
    G.pending = true;
    retried = true;
    setTimeout(request, wait);
    return;
  }
  request();
}
export function setupPointer() {
  G.onResume = resume;
  document.addEventListener("pointerlockerror", refused);
  document.addEventListener("pointerlockchange", () => {
    G.keys = {};
    G.pending = false;
    const locked = document.pointerLockElement === cv;
    lockChanged(locked);
    if (!locked) G.lockExit = performance.now();
    cv.style.cursor = locked ? "none" : "default";
  });
  cv.tabIndex = 0;
  cv.style.outline = "none";
  // FPS: rögzített egérnél a bal kattintás az alapakció; rögzítés nélkül a
  // capture rögzít.
  cv.addEventListener("pointerdown", (e) => {
    if (
      e.button === 0 &&
      !G.touch &&
      playingFPS() &&
      clickIntent({
        mode: 1,
        playing: true,
        ride: G.ride,
        locked: document.pointerLockElement === cv,
      }) == "act"
    )
      return clickAction();
    capture(e);
  });
  cv.addEventListener("click", capture);
  cv.onmousemove = (e) => {
    if (G.view != "play" || G.ride || G.mode == 2 || G.radial) return;
    if (document.pointerLockElement !== cv) return;
    G.angle += e.movementX * 0.003;
    G.pitch = Math.max(-1.35, Math.min(1.35, G.pitch + e.movementY * 0.003));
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
    if (G.mode == 2 && intent == "act") clickAction();
  });
  window.addEventListener("blur", () => (drag = null));
}
