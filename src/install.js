// Telepítés alkalmazásként, az elforgatás kérése és a szolgáltatásfolyamat
// (service worker) bejegyzése. A döntések mellékhatás nélküliek; a DOM és a
// figyelők a setupInstall-ban jönnek létre.
import { G } from "./state.js";
import { say } from "./runtime.js";
import { enterFullscreen, fullscreenSupported } from "./fullscreen.js";

const STORE = "2connect-install";
export const SNOOZE = 7 * 24 * 3600 * 1000; // „Most nem” után ennyi ideig nem kérdez

export const isIos = (nav) =>
  /iPhone|iPad|iPod/.test(nav?.userAgent || "") ||
  (nav?.platform == "MacIntel" && nav.maxTouchPoints > 1);
// Mit ajánljon: "prompt" a böngésző telepítőablaka, "ios" a kézi lépések,
// null semmi (már telepítve fut, vagy a böngésző nem tudja).
export const installWay = ({ standalone, prompt, ios }) =>
  standalone ? null : prompt ? "prompt" : ios ? "ios" : null;
export const offerDue = ({ way, touch, view, now, later }) =>
  !!way && !!touch && view == "start" && !(now < later);
// Játék közben, álló képernyőn kéri az elforgatást, amíg el nem hárítják.
export const rotateDue = ({ touch, view, width, height, upright }) =>
  !!touch && !upright && height > width && view != "start";

let prompt = null,
  card = null,
  rotate = null,
  later = 0,
  upright = false;
const standalone = () =>
  navigator.standalone === true ||
  (typeof matchMedia == "function" &&
    ["standalone", "fullscreen"].some(
      (m) => matchMedia(`(display-mode: ${m})`).matches,
    ));
export const canInstall = () =>
  installWay({
    standalone: standalone(),
    prompt,
    ios: isIos(navigator),
  });
export const IOS_STEPS =
  "Koppints a böngésző Megosztás gombjára, majd a Főképernyőhöz adás pontra.";

function snooze() {
  later = Date.now() + SNOOZE;
  try {
    localStorage.setItem(STORE, later);
  } catch {}
}
export async function installApp() {
  const way = canInstall();
  if (way == "ios") return say(IOS_STEPS);
  if (way != "prompt") return;
  const p = prompt;
  prompt = null; // egy esemény egyszer használható
  snooze();
  try {
    await p.prompt();
  } catch {}
}
// Teljes képernyő és fekvő zárolás; igaz, ha a zárolás sikerült. A manifestben
// szándékosan nincs orientation: Androidon azzal a telepített alkalmazás
// ablaka meg sem nyílt.
async function lockLandscape() {
  await enterFullscreen(document, navigator);
  try {
    await screen.orientation.lock("landscape");
    return true;
  } catch {
    return false;
  }
}
export const landscapeDue = ({ touch, standalone }) => !!touch && !!standalone;
// A telepített játék az indítógomb koppintására vált (a böngésző csak
// felhasználói mozdulatra engedi); ha nem lehet, marad az elforgatás kérése.
export function startLandscape() {
  if (landscapeDue({ touch: G.touch, standalone: standalone() }))
    lockLandscape();
}
async function turnScreen() {
  if (!(await lockLandscape()))
    say("Itt a játék nem tudja elforgatni: fordítsd el a telefont.");
}
const button = (label, run) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", run);
  return b;
};
function box(id, title, text, ...buttons) {
  const el = document.createElement("div"),
    h = document.createElement("h2"),
    p = document.createElement("p"),
    row = document.createElement("div");
  el.id = id;
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", title);
  h.textContent = title;
  p.textContent = text;
  row.className = "row";
  row.append(...buttons);
  el.append(h, p, row);
  document.body.append(el);
  return el;
}
export function setupInstall() {
  try {
    later = +localStorage.getItem(STORE) || 0;
  } catch {}
  const ios = isIos(navigator);
  card = box(
    "install",
    "Telepítsd a játékot!",
    ios
      ? IOS_STEPS + " Így teljes képernyőn, saját ikonnal indul."
      : "Teljes képernyőn, saját ikonnal indul, és internet nélkül is játszható.",
    ...(ios ? [] : [button("Telepítés", installApp)]),
    button(ios ? "Értem" : "Most nem", snooze),
  );
  rotate = box(
    "rotate",
    "Forgasd el a telefont!",
    "A játék fekvő képernyőn kényelmes. Addig megáll.",
    ...(fullscreenSupported() && screen.orientation?.lock
      ? [button("Elforgatás most", turnScreen)]
      : []),
    button("Folytatom állva", () => (upright = true)),
  );
  const phone = document.createElement("div");
  phone.className = "phone";
  phone.setAttribute("aria-hidden", "true");
  rotate.prepend(phone);
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    prompt = e;
  });
  window.addEventListener("appinstalled", () => {
    prompt = null;
    snooze();
  });
  // csak a kiadott változatban: a fejlesztői szerver fájljait nem tárolja;
  // beágyazott (sandbox) oldalon már a navigator.serviceWorker elérése is hibát dob
  try {
    if (import.meta.env?.PROD)
      navigator.serviceWorker
        ?.register("./sw.js", { updateViaCache: "none" })
        .catch(() => {});
  } catch {}
}
// Képkockánként (a kezdőképernyőn is); G.rotateAsk alatt a játék áll.
export function renderInstall() {
  if (!card) return;
  card.hidden = !(
    G.view == "start" &&
    offerDue({
      way: canInstall(),
      touch: G.touch,
      view: G.view,
      now: Date.now(),
      later,
    })
  );
  G.rotateAsk = rotateDue({
    touch: G.touch,
    view: G.view,
    width: innerWidth,
    height: innerHeight,
    upright,
  });
  rotate.hidden = !G.rotateAsk;
}
