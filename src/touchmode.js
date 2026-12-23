// Érintéses mód: felismerés, a gombok ikonjai és a billentyűket említő
// szövegek érintéses változata. A kezelőfelület (karok, gombok) a touch.js-ben
// van. Betöltéskor csak a böngésző globálisait olvassa, így Node-tesztből is
// importálható.
import { G } from "./state.js";
import { keyIcon } from "./keyicons.js";

const STORE = "2connect-touch";
// "on" / "off": a menüben választott; egyébként az elsődleges mutató dönt
export const touchWanted = (choice, coarse) =>
  choice == "on" || (choice != "off" && !!coarse);
const coarse = () =>
  typeof matchMedia == "function" && matchMedia("(pointer: coarse)").matches;
const read = () => {
  try {
    return localStorage.getItem(STORE) || "auto";
  } catch {
    return "auto";
  }
};
G.touchChoice = read();
G.touch = touchWanted(G.touchChoice, coarse());
export function chooseTouch(choice) {
  G.touchChoice = choice;
  G.touch = touchWanted(choice, coarse());
  try {
    localStorage.setItem(STORE, choice);
  } catch {}
}

const svg = (body) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  body +
  "</svg>";
export const TOUCH_ICON = {
  act: svg(
    '<path d="M9 12V5a1.8 1.8 0 0 1 3.6 0v6l5 1.2a2 2 0 0 1 1.5 2.3L18 21H10l-4.6-6a1.7 1.7 0 0 1 2.6-2.2z"/>',
  ),
  use: svg(
    '<path d="M14.5 6.5a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 7a4 4 0 0 1-5.4 4.6L8 19.2a2 2 0 0 1-2.9-2.9l7.6-7.6a4 4 0 0 1 1.8-2.2z"/>',
  ),
  tray: svg(
    '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h5c4 0 4 6 8 6h5M3 15h5c4 0 4-6 8-6h5"/>',
  ),
  cut: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
  door: svg(
    '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M12 3v18M9.5 12v2M14.5 12v2"/>',
  ),
  car: svg(
    '<path d="M3 16V8h11l4 4h3v4z"/><circle cx="7.5" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
  ),
  ring: svg(
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.2"/><path d="M12 3v5.8M20.6 9l-5.5 2M17.3 19.3l-3.4-4.7M6.7 19.3l3.4-4.7M3.4 9l5.5 2"/>',
  ),
  bag: svg(
    '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M9 8V6a3 3 0 0 1 6 0v2M4 13h16"/>',
  ),
  tip: svg(
    '<path d="M9 18h6M10 21h4M8.5 15a6 6 0 1 1 7 0c-.5.4-.5 1-.5 1H9s0-.6-.5-1z"/>',
  ),
  crouch: svg(
    '<circle cx="14" cy="5" r="2.2"/><path d="M13 9l-4 4 5 2-1 5M9 13l-3 1M4 21h16"/>',
  ),
  tree: svg('<path d="M12 2l5 7h-3l4 5h-3l3 4H6l3-4H6l4-5H7zM12 18v4"/>'),
  left: svg('<path d="M4 12a8 8 0 1 0 3-6.2M4 4v5h5"/>'),
  right: svg('<path d="M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"/>'),
  plan: svg('<path d="M4 18l5-9 5 5 6-9" stroke-dasharray="3 3"/>'),
};
// Billentyűfelirat → a neki megfelelő érintőgomb ikonja.
const BY_KEY = {
  E: "act",
  Kattintás: "act",
  "E nyomva": "ring",
  T: "tray",
  X: "cut",
  B: "door",
  F: "car",
  I: "bag",
  J: "tip",
  C: "crouch",
  G: "tree",
};
export function controlIcon(label, touch = G.touch) {
  const icon = touch && (BY_KEY[label] || (/^\d$/.test(label) ? "ring" : null));
  return icon
    ? '<span class="keys"><i class="touch-key">' +
        TOUCH_ICON[icon] +
        "</i></span>"
    : keyIcon(label);
}

const WORDS = [
  [/kattintás vagy E az/g, "a nagy gombbal az"],
  [/Shift \+ kattintás/g, "hosszú nyomás"],
  [/ · húzni is lehet/g, ""],
  [/ \([EIJMOPRTU]\)/g, ""],
  [
    /Jobb gomb: forgatás, középső gomb: mozgatás, görgő: nagyítás/g,
    "Üres helyről húzva: mozgatás, két ujjal: nagyítás",
  ],
  [/P-vel/g, "a Tervezés gombbal"],
  [/\bAz O menü/g, "A menü"],
  [/\baz O menü/g, "a menü"],
  [/\bAz M térkép/g, "A térkép"],
  [/\b([Aa]) J (megmutatja|két)/g, "$1 Tipp $2"],
  [/némítva \(N\)|N némít/g, (t) => (t[0] == "N" ? "" : "némítva")],
  [/Húzz vagy kattints/g, "Koppints"],
  [/Kattint(s|ás|va)/g, "Koppint$1"],
  [/kattint(s|ás|va)/g, "koppint$1"],
];
// Billentyűt vagy egeret említő szöveg érintéses módban.
export const touchWords = (text, touch = G.touch) =>
  touch ? WORDS.reduce((t, [from, to]) => t.replace(from, to), text) : text;
// Gombfelirat végéről a billentyű („Térkép · M” → „Térkép”).
export const withoutKey = (label, touch = G.touch) =>
  touch ? label.replace(/ · [A-Z0](?=$| \()/, "") : label;
