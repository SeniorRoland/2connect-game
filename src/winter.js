// Karácsonyi téma: decemberben (a játék órája, clockNow szerint) vagy a
// Menüben bekapcsolva havas a település. Itt dől el, hogy tél van-e, és itt
// van a színleképezés (hó a füvön és a tetőkön). Mellékhatás nélküli; a
// beállítás beolvasása a setupWinter-ben. A beállítás a field3 mentéstől
// külön kulcsban él.
import { G } from "./state.js";
import { clockNow } from "./daytime.js";

export const THEME_KEY = "2connect.tema",
  THEMES = ["auto", "on", "off"],
  // hó: kékes fehér; a pályán túli vidék kicsit sötétebb
  SNOW = 0xeef2f6,
  SNOW_FAR = 0xdde4ec,
  ROOF_SNOW = [0xf4f6f9, 0xe4e9ef];
const TINT = new Map([
  [0x91c972, SNOW],
  [0x86bd66, SNOW_FAR],
  [0x699653, SNOW],
  // a telkek kertjének gyepe
  [0x86c26a, SNOW],
]);

G.theme = "auto";
export const isChristmas = (date, mode = "auto") =>
  mode == "on" || (mode == "auto" && date.getMonth() == 11);
// Képkockánként sokszor hívódik (talajkockák, ütközés), ezért olcsó: a
// rögzített mód dátum nélkül dönt, az automatikus a valós időből legfeljebb
// másodpercenként egyszer számol (a G.clockOverride változása azonnal hat).
let memo = { override: undefined, at: -Infinity, value: false };
export function winterOn() {
  if (G.theme == "on") return true;
  if (G.theme == "off") return false;
  const now = Date.now();
  if (memo.override !== G.clockOverride || now - memo.at > 1000)
    memo = {
      override: G.clockOverride,
      at: now,
      value: isChristmas(clockNow(), "auto"),
    };
  return memo.value;
}

// Beágyazott (sandbox) oldalon a tár elérése is kivételt dobhat.
export function readTheme(store) {
  try {
    store ??= globalThis.localStorage;
    const v = store?.getItem(THEME_KEY);
    return THEMES.includes(v) ? v : "auto";
  } catch {
    return "auto";
  }
}
export function writeTheme(mode, store) {
  try {
    store ??= globalThis.localStorage;
    store.setItem(THEME_KEY, mode);
  } catch {}
}

// A talaj színe télen: a fű és a peremvidék hóvá válik, minden más marad.
export const snowTint = (col) => (winterOn() && TINT.get(col)) || col;
// A tető színe télen: havas cserép, a sávos váltakozás (odd) halványan marad.
export const roofTint = (col, odd = 0) =>
  winterOn() ? ROOF_SNOW[odd ? 1 : 0] : col;

// Menü: a választó értéke; ismeretlen érték automatikus.
export function setTheme(mode) {
  G.theme = THEMES.includes(mode) ? mode : "auto";
  writeTheme(G.theme);
}
export function setupWinter() {
  G.theme = readTheme();
}
