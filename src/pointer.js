let soft = false,
  pending = false,
  edge = 0,
  vertical = 0,
  ox = 0,
  oy = 0;
function centerLook(e) {
  ox = e.clientX;
  oy = e.clientY;
  edge = vertical = 0;
}
function axis(v) {
  return Math.sign(v) * Math.min(1, Math.max(0, Math.abs(v) - 9) / 48);
}
function guide() {
  if (!playingFPS() || (!soft && document.pointerLockElement !== cv)) return;
  c.save();
  c.fillStyle = "white";
  c.strokeStyle = "#15394b";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(W / 2, H / 2, 3, 0, 7);
  c.fill();
  c.stroke();
  if (soft) {
    c.beginPath();
    c.arc(ox, oy, 57, 0, 7);
    c.fillStyle = "#13273855";
    c.fill();
    c.strokeStyle = "#ffffffaa";
    c.stroke();
    c.beginPath();
    c.arc(ox, oy, 9, 0, 7);
    c.stroke();
    let d = Math.max(1, hypot(edge, vertical));
    c.beginPath();
    c.arc(ox + (edge * 51) / d, oy + (vertical * 51) / d, 5, 0, 7);
    c.fillStyle = "#61ffce";
    c.fill();
  }
  c.restore();
}
const playingFPS = () => mode == 1 && !ride && view == "play" && ui.hidden;
function release() {
  pending = soft = false;
  edge = 0;
  cv.style.cursor = "default";
  if (document.pointerLockElement === cv) document.exitPointerLock();
}
function fallback() {
  if (!pending || !playingFPS() || document.pointerLockElement === cv) return;
  pending = false;
  soft = true;
  cv.style.cursor = "crosshair";
  say(
    "A böngésző nem engedte az egérrögzítést. A körön belül mozdítsd el az egeret. Kattintásra megáll a forgás. Esc • kurzor",
  );
}
document.addEventListener("pointerlockerror", fallback);
document.addEventListener("pointerlockchange", () => {
  keys = {};
  soft = pending = false;
  edge = 0;
  cv.style.cursor = document.pointerLockElement === cv ? "none" : "default";
});
cv.tabIndex = 0;
cv.style.outline = "none";
function capture(e) {
  if (
    e.button !== 0 ||
    !playingFPS() ||
    pending ||
    document.pointerLockElement === cv
  )
    return;
  centerLook(e);
  if (soft) return;
  cv.focus({ preventScroll: true });
  pending = true;
  try {
    let result = cv.requestPointerLock();
    result?.catch(fallback);
    setTimeout(fallback, 900);
  } catch {
    fallback();
  }
}
cv.addEventListener("pointerdown", capture);
cv.addEventListener("click", (e) => {
  if (!soft) capture(e);
});
cv.onmousemove = (e) => {
  if (view != "play" || ride) return;
  if (mode == 2) {
    if (e.buttons) angle += e.movementX * 0.003;
    return;
  }
  if (soft) {
    edge = axis(e.clientX - ox);
    vertical = axis(e.clientY - oy);
    return;
  }
  if (document.pointerLockElement !== cv) return;
  angle += e.movementX * 0.003;
  pitch = Math.max(-1.35, Math.min(1.35, pitch + e.movementY * 0.003));
};
cv.onmouseleave = () => {
  edge = vertical = 0;
};
window.addEventListener("blur", release);
