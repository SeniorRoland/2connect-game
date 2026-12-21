// Teljes képernyő mód (ikonsor, K). Két dolgot ad:
// 1. Esc-elfogás: teljes képernyőn a Keyboard Lock API-val
//    (navigator.keyboard.lock(["Escape"]), csak Chromium) a rövid Esc a játéké:
//    nyitott panelt bezár, az egér rögzítve marad. Az egeret és a teljes
//    képernyőt a nyomva tartott Esc engedi el, ezt a böngésző maga kezeli.
//    Firefoxban és Safariban nincs billentyűzár: ott az Esc a megszokott módon
//    kilép, a mód csak teljes képernyőt ad.
// 2. Nyers egérmozgás: a módban a rögzítés unadjustedMovement-tel történik
//    (pointer.js, lockPointer).
// A segédek mellékhatás nélküliek; a figyelő a setupFullscreen-ben jön létre.
import { G } from "./state.js";
import { cv } from "./state.js";
import { say } from "./runtime.js";
import { lockPointer } from "./pointer.js";

G.fullscreen = false;
G.escLocked = false;

export function fullscreenSupported(doc = globalThis.document) {
  return (
    !!doc?.fullscreenEnabled &&
    typeof doc.documentElement?.requestFullscreen == "function"
  );
}
export const escCaptured = (s) => !!(s.fullscreen && s.escLocked);
// Az Esc jelentése: "hide" panelt vagy térképet zár, "tip" elfogott módban
// csak tippet ad (az egér rögzítve marad), "release" elengedi az egeret.
export function escAction(s) {
  if (s.panel || !s.play) return "hide";
  return escCaptured(s) ? "tip" : "release";
}
// Belépés a teljes oldallal (a HUD és a panelek is látszanak), utána az Esc
// zárolása. Minden hibát tűr; az eredmény a tényleges állapot.
export async function enterFullscreen(doc, nav) {
  if (!fullscreenSupported(doc)) return { fullscreen: false, escLocked: false };
  try {
    await doc.documentElement.requestFullscreen();
  } catch {
    return { fullscreen: false, escLocked: false };
  }
  let escLocked = false;
  try {
    if (typeof nav?.keyboard?.lock == "function") {
      await nav.keyboard.lock(["Escape"]);
      escLocked = true;
    }
  } catch {}
  return { fullscreen: !!doc.fullscreenElement, escLocked };
}
export const ESC_TIP = "Az egér elengedéséhez tartsd nyomva az Esc-et.";
export async function toggleFullscreen() {
  if (!fullscreenSupported()) return;
  if (document.fullscreenElement) {
    try {
      await document.exitFullscreen();
    } catch {}
    return;
  }
  const r = await enterFullscreen(document, navigator);
  G.fullscreen = r.fullscreen;
  G.escLocked = r.fullscreen && r.escLocked;
  if (!r.fullscreen) say("A böngésző most nem engedte a teljes képernyőt.");
  else if (!G.escLocked)
    say("Teljes képernyő. Ebben a böngészőben az Esc kilép belőle.");
}
export function setupFullscreen() {
  document.addEventListener("fullscreenchange", () => {
    G.fullscreen = !!document.fullscreenElement;
    if (!G.fullscreen) {
      G.escLocked = false;
      try {
        navigator.keyboard?.unlock?.();
      } catch {}
    } else if (document.pointerLockElement === cv)
      // már rögzített egérnél is azonnal nyers mozgásra vált
      lockPointer(cv, true, () => {});
  });
}
