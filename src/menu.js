import { G } from "./state.js";
import { btn, save, say } from "./runtime.js";
import { panel } from "./equipment.js";
import { LEVELS } from "./town.js";
import { hintText, planCost, usedTotals } from "./planner.js";
import { sizes } from "./state.js";
import { winterOn } from "./winter.js";
import { canTutor } from "./tutor.js";
import {
  canOpenTicket,
  openTicket,
  signalHidden,
  ticketHint,
  ticketText,
} from "./ticket.js";
import { formatTime } from "./start.js";
import { canInstall } from "./install.js";
import { heistMenu, heistRow, HEIST_FULL } from "./gta7ui.js";
import { canHeist } from "./gta7.js";

const THEMES = [
  ["auto", "Automatikus"],
  ["on", "Mindig karácsony"],
  ["off", "Soha"],
];
const TOUCH = [
  ["auto", "Automatikus"],
  ["on", "Be"],
  ["off", "Ki"],
];
// O menü: csak a beállítások (hangerő, téma), az új játék és a bezárás; a
// játék leírása az Útmutatóban (guide.js, U) van.
export function menu() {
  if (G.heist) return heistMenu();
  G.view = "menu";
  const themes = THEMES.map(([v, t]) =>
    btn(t, "setTheme", v).replace(
      "<button",
      '<button class="opt" aria-pressed="' + (G.theme == v) + '"',
    ),
  ).join("");
  panel(
    "Menü",
    '<div class="menu">' +
      `<label class="row"><span>Hangerő</span><input type=range min=0 max=100 step=5 value=${Math.round(G.sound.vol * 100)} data-change=setVolume aria-label="Hangerő"> <small>${G.sound.muted ? "némítva (N)" : "N némít"}</small></label>` +
      '<div class="row"><span>Téma</span><div class="opts" role="group" aria-label="Téma">' +
      themes +
      "</div></div>" +
      `<p class="note">${G.theme == "auto" ? "Decemberben karácsonyi a település." : G.theme == "on" ? "Mindig karácsonyi a település." : "Nincs karácsonyi díszítés."}${winterOn() ? " Most havas." : ""}</p>` +
      (G.g?.tutor || canTutor()
        ? '<div class="row"><span>Vezetés</span>' +
          btn(
            G.g.tutor ? "Első lépések kikapcsolása" : "Vezess egy házhoz",
            "toggleTutor",
          ) +
          "</div>"
        : "") +
      '<div class="row"><span>Érintős vezérlés</span><div class="opts" role="group" aria-label="Érintős vezérlés">' +
      TOUCH.map(([v, t]) =>
        btn(t, "setTouch", v).replace(
          "<button",
          '<button class="opt" aria-pressed="' + (G.touchChoice == v) + '"',
        ),
      ).join("") +
      "</div></div>" +
      (canInstall()
        ? '<div class="row"><span>Alkalmazás</span>' +
          btn("Telepítés", "installApp") +
          "</div>"
        : "") +
      ticketRow() +
      heistRow() +
      '<div class="row"><span>Mentés</span><div class="opts">' +
      btn("Fájlba", "downloadSave") +
      btn("Betöltés fájlból…", "pickSave") +
      "</div></div>" +
      '<div class="menu-actions">' +
      btn("Új játék…", "toStart") +
      btn("Bezárás", "hide") +
      "</div></div>",
  );
}

const escapeHtml = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const CABLES = ["1×1", "1×4", "2×6", "4×6"];
// Anyagmérleg-táblázat: tétel, referenciaterv, beépítve.
function balance() {
  const plan = G.g.plan.totals,
    used = usedTotals(G.g),
    rows = [
      ...CABLES.map((name, k) => [
        name + " kábel",
        plan.cables[k],
        used.cables[k],
      ]),
      ["Kötődoboz", plan.boxes, used.boxes],
      ...sizes.map((s, i) => [
        "1:" + s + " osztó",
        plan.split[i],
        used.split[i],
      ]),
    ].filter(([, p, u]) => p || u);
  return (
    "<table><tr><th>Tétel</th><th>Terv</th><th>Saját</th></tr>" +
    rows
      .map(
        ([name, p, u]) => `<tr><td>${name}</td><td>${p}</td><td>${u}</td></tr>`,
      )
      .join("") +
    "</table>"
  );
}
// A játékos hálózatának költsége a terv költségképletével.
function ownCost() {
  const sp = {};
  for (const n of G.g.nodes)
    if (n.sp?.length) sp[n.id] = n.sp.map((size) => ({ size, level: 1 }));
  return planCost(G.g, {
    edges: G.g.edges,
    boxes: G.g.nodes
      .filter((n) => "OA".includes(n.t) && n.box)
      .map((n) => n.id),
    splitters: sp,
  });
}
// A játékos költsége a referenciaterv %-ában (egészre kerekítve).
export const costPercent = () =>
  Math.round((100 * ownCost()) / (G.g.plan?.cost || 1));
export function winPanel() {
  const level = LEVELS[G.g.difficulty]?.name || "Szabad játék",
    percent = costPercent();
  panel(
    "Minden ház bekötve!",
    `<p>${escapeHtml(G.g.town)} · ${level} · ${G.g.progress?.xp || 0} XP</p>` +
      `<p>Költséged a referenciaterv ${percent}%-a.</p>` +
      balance() +
      ticketStats() +
      (canOpenTicket() ? btn("Hibajegyet kérek", "requestTicket") : "") +
      (canHeist() ? btn("GTA 7: " + HEIST_FULL, "heistOffer") : "") +
      btn("Referenciaterv a térképen", "showPlanMap") +
      btn("Új játék", "toStart") +
      btn("Tovább építek", "keepBuilding"),
  );
}
// Hibajegyek (ticket.js): kész pályán kérhetők a győzelmi panelről és az O menüből.
function ticketStats() {
  const s = G.g.tickets;
  return s?.done
    ? `<p class="note">Megoldott hibajegyek: ${s.done} · legjobb idő: ${formatTime(s.best)}</p>`
    : "";
}
function ticketRow() {
  if (!G.g?.won) return "";
  const t = G.g.ticket;
  return (
    '<div class="row"><span>Hibajegy</span>' +
    (t
      ? `<span>${t.no}. jegy · ${ticketText(t)}</span>`
      : canOpenTicket()
        ? btn("Hibajegyet kérek", "requestTicket")
        : "<small>Akkor kérhető, ha minden ház kap jelet.</small>") +
    "</div>" +
    ticketStats()
  );
}
export function requestTicket() {
  const t = openTicket();
  if (!t) return say("Most nem kérhető hibajegy.");
  save();
  G.view = "menu";
  panel(
    t.no + ". hibajegy",
    `<p><b>${ticketText(t)}</b></p>` +
      "<p>Keresd meg, hol akad el a jel: a pontokon (E) látszik, melyik kábelen hány szál él, és mennyi élt a hiba előtt. Szakadt kábel vagy a dobozból kiesett szálkötés lehet; a javításhoz nem kell anyag.</p>" +
      (signalHidden()
        ? "<p>A térkép csak a már megvizsgált pontok jelét mutatja.</p>"
        : "") +
      btn("Indulok", "hide"),
  );
}
export function ticketDonePanel(t) {
  G.view = "menu";
  panel(
    t.no + ". hibajegy megoldva!",
    `<p>${t.house}: újra van net. Idő: ${formatTime(t.ms)}</p>` +
      ticketStats() +
      (canOpenTicket() ? btn("Következő hibajegy", "requestTicket") : "") +
      btn("Bezárás", "hide"),
  );
}
export function ticketTip() {
  panel("Tipp", "<p>" + escapeHtml(ticketHint()) + "</p>");
}
export function hintPanel() {
  panel(
    "Tipp",
    hintText(G.g)
      .map((line) => "<p>" + escapeHtml(line) + "</p>")
      .join(""),
  );
}
