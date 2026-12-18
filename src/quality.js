// Grafikai minőség a petike-a-parkban mintájára.
// Szintek: 2 = teljes (2048-as árnyéktérkép) · 1 = mobil (1024-es árnyéktérkép)
// · 0 = minimális (napárnyék nélkül). Asztali gépen 2-ről, érintőképernyős
// telefonon 1-ről indul; ha a játék tartósan 25 kép/mp alatt fut, egy szinttel
// lejjebb vált (watchFrame). A cím felülírhatja: ?quality=high|mobile|low –
// ilyenkor nincs automatikus visszaváltás.
// Betöltéskor csak a böngésző globálisait olvassa, így Node-tesztből is
// importálható.
import { G } from "./state.js";

const browser =
  typeof location !== "undefined" && typeof screen !== "undefined";
export const FORCED = { high: 2, mobile: 1, low: 0 };
export function initialLevel(search, mobile) {
  const forced = FORCED[new URLSearchParams(search).get("quality")];
  return { level: forced ?? (mobile ? 1 : 2), forced: forced !== undefined };
}
const mobile =
  browser &&
  typeof matchMedia == "function" &&
  matchMedia("(pointer: coarse)").matches &&
  Math.min(screen.width, screen.height) < 820;
G.quality = initialLevel(browser ? location.search : "", mobile);
export const shadowSize = (level) =>
  level >= 2 ? 2048 : level === 1 ? 1024 : 0;

let applyFn = null;
// a sky.js jelenti be, hogyan alkalmazza a szintet (napárnyék, térképméret)
export function onQualityChange(fn) {
  applyFn = fn;
  fn(G.quality.level);
}

// Képkockaidő-őr: lassú mozgóátlag; tartós lassúság → egy szinttel lejjebb.
// Igazat ad, ha szintet váltott.
let avg = 1 / 60,
  slowT = 0,
  graceT = 4;
export function watchFrame(dtReal, active) {
  const q = G.quality;
  if (q.forced || q.level === 0 || !active) {
    slowT = 0;
    return false;
  }
  if ((graceT -= dtReal) > 0) return false; // betöltés / szintváltás után
  avg += (dtReal - avg) * 0.05;
  slowT = avg > 1 / 25 ? slowT + dtReal : Math.max(0, slowT - dtReal);
  if (slowT <= 4) return false;
  q.level--;
  slowT = 0;
  graceT = 5;
  avg = 1 / 40;
  if (applyFn) applyFn(q.level);
  return true;
}
// tesztekhez: az őr belső állapotának visszaállítása
export function resetWatch() {
  avg = 1 / 60;
  slowT = 0;
  graceT = 4;
}
