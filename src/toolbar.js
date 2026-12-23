// Jobb felső ikonsor (nézetváltás, hang, útmutató, súgó, térkép, teljes képernyő) és az üzenetsáv,
// amely a korábbi jobb felső infópanel üzeneteit (say) mutatja.
import { G } from "./state.js";
import { btn, say } from "./runtime.js";
import { toggleMute } from "./audio.js";
import { toggleHelp } from "./help.js";
import { touchWords, withoutKey } from "./touchmode.js";
import { resume } from "./pointer.js";
import { fullscreenSupported } from "./fullscreen.js";

const icon = (body) =>
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  body +
  "</svg>";
const ICON = {
  menu: icon('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  // izometrikus kocka (ide vált FPS-ből), illetve szem (FPS-be vált)
  iso: icon(
    '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  ),
  fps: icon(
    '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  ),
  sound: icon(
    '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  ),
  muted: icon(
    '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  ),
  help: icon(
    '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9.3a2.8 2.8 0 1 1 3.7 2.6c-.6.3-1 .9-1 1.6v.6"/><circle cx="12" cy="17.3" r=".6" fill="currentColor"/>',
  ),
  // útmutató: nyitott könyv
  guide: icon(
    '<path d="M12 6.5C10 5 7 4.5 3 5v13c4-.5 7 0 9 1.5 2-1.5 5-2 9-1.5V5c-4-.5-7 0-9 1.5z"/><path d="M12 6.5v13"/>',
  ),
  // teljes képernyő: négy kifelé, illetve befelé néző sarok
  full: icon('<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>'),
  unfull: icon('<path d="M9 4v5H4M15 4v5h5M20 15h-5v5M4 15h5v5"/>'),
  map: icon(
    '<path d="M3 6l6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5z"/><path d="M9 3.5V18M15 6v14.5"/>',
  ),
};

// Az ikonok leírása az állapotból (mellékhatás nélkül, tesztelhető).
export function toolbarButtons(s) {
  const toIso = s.mode == 1;
  return [
    {
      action: "switchView",
      key: "V",
      icon: toIso ? ICON.iso : ICON.fps,
      label: (toIso ? "Izometrikus nézet" : "Belső nézet (FPS)") + " · V",
      pressed: null,
      disabled: s.view != "play",
    },
    {
      action: "toggleSound",
      key: "N",
      icon: s.muted ? ICON.muted : ICON.sound,
      label: (s.muted ? "Hang bekapcsolása" : "Hang némítása") + " · N",
      pressed: !!s.muted,
      disabled: false,
    },
    {
      action: "guide",
      key: "U",
      icon: ICON.guide,
      label: "Útmutató · U",
      pressed: s.view == "guide",
      disabled: s.view != "play" && s.view != "guide",
    },
    {
      action: "toggleHelpButton",
      key: "H",
      icon: ICON.help,
      label: (s.helpOn ? "Súgó elrejtése" : "Súgó megjelenítése") + " · H",
      pressed: !!s.helpOn,
      disabled: false,
    },
    {
      action: "toggleMap",
      key: "M",
      icon: ICON.map,
      label: (s.view == "map" ? "Térkép bezárása" : "Térkép") + " · M",
      pressed: s.view == "map",
      disabled: s.view != "play" && s.view != "map",
    },
    // billentyűzet nélkül a menünek is kell gomb
    ...(s.touch
      ? [
          {
            action: "menu",
            key: "O",
            icon: ICON.menu,
            label: "Menü · O",
            pressed: s.view == "menu",
            disabled: s.view != "play" && s.view != "menu",
          },
        ]
      : []),
    // csak ahol a böngésző enged teljes képernyőt (fullscreen.js)
    ...(s.fsSupported
      ? [
          {
            action: "toggleFullscreen",
            key: "K",
            icon: s.fullscreen ? ICON.unfull : ICON.full,
            label:
              (s.fullscreen
                ? "Kilépés a teljes képernyőből"
                : "Teljes képernyő") + " · K",
            pressed: !!s.fullscreen,
            disabled: false,
          },
        ]
      : []),
  ];
}
// A billentyűkkel közös műveletek.
export function switchView() {
  if (G.view != "play") return;
  G.mode = G.mode == 1 ? 2 : 1;
}
export function toggleMap() {
  if (G.view != "play" && G.view != "map") return;
  G.view = G.view == "map" ? "play" : "map";
  // a tervező mód a térképpel együtt ér véget
  G.draftOn = false;
  G.draftFrom = null;
  G.keys = {};
  if (G.view == "play") resume();
}
export function toggleSound() {
  say(toggleMute() ? "Hang némítva" : "Hang bekapcsolva");
}
export const toggleHelpButton = () => toggleHelp();
export const noticeShown = (s, time) => (time < s.until ? s.notice || "" : "");

let bar = null,
  toast = null,
  shownBar = "",
  shownToast = null;
export function setupToolbar(setupActions) {
  bar = document.createElement("nav");
  bar.id = "tools";
  bar.setAttribute("aria-label", "Gyorsgombok");
  toast = document.createElement("div");
  toast.id = "toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.hidden = true;
  document.body.append(bar, toast);
  setupActions(bar);
  // a gomb ne tartsa meg a fókuszt (a Szóköz/Enter ne kattintsa újra)
  bar.addEventListener("click", (e) => e.target.closest?.("button")?.blur());
}
// Képkockánként: csak változáskor építi újra.
export function renderToolbar(time) {
  if (!bar) return;
  const list = toolbarButtons({
      touch: G.touch,
      mode: G.mode,
      view: G.view,
      muted: G.sound?.muted,
      helpOn: G.helpOn,
      ride: G.ride,
      fsSupported: fullscreenSupported(),
      fullscreen: G.fullscreen,
    }),
    html = list
      .map((b) =>
        btn(
          b.icon + (G.touch ? "" : "<kbd>" + b.key + "</kbd>"),
          b.action,
        ).replace(
          "<button",
          '<button class="tool" title="' +
            withoutKey(b.label) +
            '" aria-label="' +
            withoutKey(b.label) +
            '"' +
            (b.pressed == null ? "" : ' aria-pressed="' + b.pressed + '"') +
            (b.disabled ? " disabled" : ""),
        ),
      )
      .join("");
  if (html != shownBar) bar.innerHTML = shownBar = html;
  const text = touchWords(noticeShown(G, time));
  if (text != shownToast) {
    shownToast = text;
    toast.textContent = text;
    toast.hidden = !text;
  }
}
