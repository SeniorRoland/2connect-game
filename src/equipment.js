import { G } from "./state.js";
import { HUB } from "./ids.js";
import { rearZone } from "./van.js";
import { aimGap } from "./aim.js";
import { boxTypes, sizes, types, ui } from "./state.js";
import {
  apartmentCount,
  cableReach,
  fib,
  incoming,
  litApartments,
  node,
  out,
  receivedFibers,
  signalPath,
  trace,
} from "./network.js";
import { dropBuilt } from "./draft.js";
import { metres, metresUp } from "./span.js";
export { CABLE_PAIRS, cableReach } from "./network.js";
import { attrJson, btn, closePanelView, hide, save, say } from "./runtime.js";
import { touchWords } from "./touchmode.js";
import { itemIcon, slotGroups, slotLabel, slotOfHand } from "./slots.js";
import { cargoLabels, cargoTarget } from "./vehicle.js";
import { detachSplitter } from "./tray.js";
import { markWork } from "./characters.js";
import { markSeen, measured, ticketPath } from "./ticket.js";

export function panel(title, body, head = "") {
  closePanelView();
  G.keys = {};
  ui.hidden = false;
  // a szélesebb (szálkötés), a raktér (stock) és a kompakt (inventori) panelt a hívó kéri
  ui.classList?.remove("wide", "compact", "stock", "confirm", "guide");
  // Ragadós fejléc: görgetéskor is látszik a cím és a bezárógomb.
  ui.innerHTML =
    '<div class="panel-head"><h2>' +
    title +
    "</h2>" +
    head +
    btn(
      '<span aria-hidden="true">×</span><span class="sr">Bezárás · Esc</span>',
      "hide",
    ) +
    "</div>" +
    touchWords(body);
}
// A korábbi mentésekben kétféle (PLC, FBT) osztó volt: a két készlet darabjai
// összeadódnak, a beépített osztók típusa elmarad.
export function mergeSplitters(g) {
  const add = (to, from) => to.map((n, i) => n + (from?.[i] || 0));
  if (g.splitFBT) g.split = add(g.split, g.splitFBT);
  delete g.splitFBT;
  if (Array.isArray(g.carried?.splitters[0]))
    g.carried.splitters = add(...g.carried.splitters);
  for (const n of g.nodes || [])
    for (const s of n.splitters || []) delete s?.tech;
}
export function ensureInventory() {
  mergeSplitters(G.g);
  if (!G.g.carried) {
    G.g.carried = {
      cables: types.map(() => 0),
      boxes: boxTypes.map(() => 0),
      splitters: sizes.map((s, i) => G.g.bag?.[i] || 0),
    };
    if (G.hand == "Doboz") G.g.carried.boxes[0]++;
    else if (G.hand && types[G.g.tool]) G.g.carried.cables[G.g.tool]++;
  }
}
const REAR_AIM = 0.8; // rad, kb. 45°: a raktér tárolói is ebbe esnek
export function nearRear() {
  let dx = G.me.x - G.van.x,
    dy = G.me.y - G.van.y,
    forward = dx * Math.cos(G.van.a) + dy * Math.sin(G.van.a),
    sideways = -dx * Math.sin(G.van.a) + dy * Math.cos(G.van.a);
  // FPS-ben csak az autó felé fordulva (a hátsó ajtóra nézve) érhető el
  return (
    rearZone(forward, sideways) &&
    (G.mode != 1 || aimGap(G.me, G.angle, G.van) < REAR_AIM)
  );
}
G.cargoSection = null;
export function openCargo() {
  if (G.ride || G.start || !nearRear())
    return say("Állj az autó hátsó ajtajához gyalog.");
  G.doorOpen = !G.doorOpen;
  G.cargoSection = null;
  // mindkét nézetben az egyetlen raktárképernyő nyílik
  if (G.doorOpen) inventory();
  else say("A hátsó ajtó bezárva.");
}
// A tárolók az irány szerint: [honnan, hová] tömbök és az index; a kötődoboz a
// raktérben egyetlen szám (g.boxes), ezért azt a moveItem külön kezeli.
function moveItem(kind, i, direction, all) {
  const g = G.g,
    take = (have) => (all ? have : Math.min(1, have));
  if (kind == "box") {
    const n = take(direction == 1 ? g.boxes : g.carried.boxes[0]);
    g.boxes -= n * direction;
    g.carried.boxes[0] += n * direction;
    return n;
  }
  const stock = kind == "cable" ? g.stock : g.split,
    carried = kind == "cable" ? g.carried.cables : g.carried.splitters,
    n = take((direction == 1 ? stock : carried)[i] || 0);
  stock[i] -= n * direction;
  carried[i] += n * direction;
  return n;
}
// Pakolhat-e most a szerelő; ha nem, megmondja, miért.
function canPack() {
  if (G.start) say("Előbb fejezd be vagy vond vissza a kábelt.");
  else if (G.ride || !G.doorOpen || !nearRear())
    say("A pakoláshoz nyisd ki a hátsó ajtót, és állj mögé.");
  else return true;
  return false;
}
// Pakolás után: ami elfogyott az inventoriból, az a kézből is kikerül.
function packed() {
  const c = G.g.carried;
  if (G.hand && !(G.hand == "Doboz" ? c.boxes[0] : c.cables[G.g.tool]))
    G.hand = "";
  save();
  inventory();
}
// Egy darab áthelyezése (direction: 1 felvesz, −1 visszatesz); Shifttel
// kattintva (`e` a kattintás eseménye) az adott elem teljes készlete.
export function transfer(kind, i, direction, e) {
  if (!canPack()) return;
  ensureInventory();
  const known =
    (kind == "cable" && types[i]) ||
    (kind == "box" && i == 0) ||
    (kind == "splitter" && sizes[i]);
  if (!known) return say("Ismeretlen felszerelés.");
  if (!moveItem(kind, i, direction, !!e?.shiftKey))
    return say("Nincs áthelyezhető felszerelés.");
  packed();
}
// A teljes készlet egyszerre: mindent felvesz (1) vagy visszatesz (−1).
export function transferAll(direction) {
  if (!canPack()) return;
  ensureInventory();
  let moved = 0;
  for (const s of slotGroups(G.g, "stock").flatMap((group) => group.slots))
    moved += moveItem(s.kind, s.i, direction, true);
  if (!moved) return say("Nincs áthelyezhető felszerelés.");
  packed();
}
// Egy kompakt slot: rajz (a típust az ikon, a szín és a jelölés – szálszám,
// osztásarány – mondja meg, névfelirat nincs; a kábelnél alatta a típus, pászma × szálszám),
// darabszám-jelvény. A raktérpanelen húzható (data-move, data-from).
// `click`: a kattintás művelete, [név, ...argumentumok]; `extra`: a slot gombja
// (billentyűzetes tartalék).
function slotHtml(
  s,
  from,
  { extra = "", selected = false, click = null, inHand = false } = {},
) {
  return (
    '<div class="slot' +
    (s.count ? "" : " empty") +
    (selected ? " selected" : "") +
    (inHand ? " in-hand" : "") +
    '" data-code="' +
    s.code +
    "\" data-move='" +
    attrJson([s.kind, s.i]) +
    "' data-from=\"" +
    from +
    '"' +
    (s.count ? ' draggable="true"' : "") +
    (click
      ? ' data-action="' +
        click[0] +
        "\" data-args='" +
        attrJson(click.slice(1)) +
        "'"
      : "") +
    ' title="' +
    s.type +
    " " +
    s.code +
    " · " +
    s.count +
    ' db">' +
    itemIcon(s) +
    (slotLabel(s) ? '<span class="code">' + slotLabel(s) + "</span>" : "") +
    '<span class="count" aria-label="' +
    s.count +
    ' db">' +
    s.count +
    "</span>" +
    (inHand ? '<span class="hand-tag">kézben</span>' : "") +
    extra +
    "</div>"
  );
}
// Csoportok (kábelek, osztók, kötésszerelvények) egy oldalon; `render` a
// slot HTML-je, `focus` a kiemelt csoport (FPS-ben a célzott tároló).
function groupsHtml(side, render, focus = null) {
  return slotGroups(G.g, side)
    .map(
      (group) =>
        '<div class="group' +
        (group.key == focus ? " focus" : "") +
        '" data-group="' +
        group.key +
        '"><h4>' +
        group.title +
        '</h4><div class="slots">' +
        group.slots.map(render).join("") +
        "</div></div>",
    )
    .join("");
}
// Az egyetlen raktárképernyő: balra az autó raktere, jobbra az inventori,
// mindkét oldalon csoportosítva; a slotok húzással (vagy a slot gombjával)
// pakolhatók. `section`: a kiemelt csoport (FPS-ben a célzott tároló).
export function inventory(section = G.cargoSection) {
  if (G.ride || !G.doorOpen || !nearRear())
    return say("A raktérhez nyisd ki a hátsó ajtót, és állj mögé.");
  G.cargoSection = section;
  ensureInventory();
  G.view = "bag";
  const column = (side, title, label, all, direction) =>
    '<section class="store" data-store="' +
    side +
    '" aria-label="' +
    title +
    '"><h3>' +
    title +
    "</h3>" +
    groupsHtml(
      side,
      (s) =>
        slotHtml(s, side, {
          click: s.count ? ["transfer", s.kind, s.i, direction] : null,
          extra: s.count
            ? btn(
                '<span aria-hidden="true">' +
                  (direction == 1 ? "→" : "←") +
                  '</span><span class="sr">' +
                  label +
                  "</span>",
                "transfer",
                s.kind,
                s.i,
                direction,
              )
            : "",
        }),
      section,
    ) +
    btn(all, "transferAll", direction) +
    "</section>";
  panel(
    "Autó raktere és inventori",
    "<p>Kattintás: egy darab a másik oldalra · Shift + kattintás: az összes abból a fajtából · húzni is lehet.</p>" +
      '<div class="stores">' +
      column("stock", "Autó raktere", "Felvesz", "Mindent felvesz", 1) +
      column("carried", "Inventori", "Visszatesz", "Mindent visszatesz", -1) +
      "</div>" +
      btn("Inventori megtekintése · I", "showCarried"),
  );
  ui.classList?.add("stock");
}
// Inventori (I): kattintásra kézbe veszi a kábelt vagy a kötődobozt, és
// bezárul. Az osztót a kötéstálcán használod, arra a kattintás csak leírást ad.
export function showCarried() {
  ensureInventory();
  G.view = "inventory";
  const inHand = slotOfHand(G.hand, G.g.tool),
    slots = slotGroups(G.g, "carried").flatMap((group) => group.slots),
    handSlot = slots.find((s) => s.code == inHand);
  panel(
    "Inventori",
    '<div class="hand-now">' +
      (handSlot
        ? itemIcon(handSlot) + "<span>Kézben: <b>" + G.hand + "</b></span>"
        : "<span>Üres a kezed</span>") +
      "</div>" +
      '<p class="inv-info">Kattintás: kézbe veszed és bezárul</p>' +
      (G.start
        ? btn("Kábel lehelyezésének megszakítása · X", "cancelCable")
        : "") +
      groupsHtml("carried", (s) =>
        slotHtml(s, "carried", {
          inHand: s.code == inHand,
          extra: keyOf(s) ? '<kbd class="slot-key">' + keyOf(s) + "</kbd>" : "",
          click:
            s.count && s.kind != "splitter"
              ? ["equipSlot", s.kind, s.i]
              : ["selectSlot", s.code],
        }),
      ) +
      btn("Kéz kiürítése · 0", "equip", "none", 0),
  );
  ui.classList?.add("compact");
}
// Kézbe nem vehető slot (osztó, elfogyott elem): kijelölés és egysoros leírás.
export function selectSlot(code, e, element) {
  const s = slotGroups(G.g, "carried")
      .flatMap((group) => group.slots)
      .find((x) => x.code == code),
    info = ui.querySelector(".inv-info");
  if (!s || !element || !info) return;
  ui.querySelectorAll(".slot.selected").forEach((el) =>
    el.classList.remove("selected"),
  );
  element.classList.add("selected");
  info.textContent =
    (s.kind == "cable" ? "Kábel " + s.code : s.type + " " + s.code) +
    " · " +
    s.count +
    " db · " +
    (s.kind == "splitter" ? "a kötéstálcán használod" : "elfogyott");
}
// Kattintás az inventori slotján. A panel azonnal bezárul, ezért egy
// megszokásból duplán kattintó második kattintása a játékot érné: rövid ideig
// (CLICK_GUARD) a játék nem veszi alapakciónak (pointer.js).
export const CLICK_GUARD = 350;
const guardClick = () => (G.clickGuard = performance.now() + CLICK_GUARD);
export function equipSlot(kind, i) {
  guardClick();
  equip(kind, i);
}
// Húzás a raktérpanelen: a slot a másik oszlopba ejtve átkerül.
export function dropSlot(move, from, to) {
  if (!move || from == to) return;
  const [kind, i] = move;
  transfer(kind, i, to == "carried" ? 1 : -1);
}
export function cancelCable() {
  if (!G.start) return;
  G.start = null;
  save();
  hide();
  say("Kábellehelyezés megszakítva; a kábel az inventoriban maradt.");
}
// Számbillentyűk: mit vesznek kézbe (keyboard.js); az inventori slotja is
// mutatja a számát.
export const HAND_KEYS = {
  1: ["cable", 0],
  2: ["cable", 1],
  3: ["cable", 2],
  4: ["cable", 3],
  5: ["box", 0],
  0: ["none", 0],
};
const keyOf = (s) =>
  Object.keys(HAND_KEYS).find(
    (k) => HAND_KEYS[k][0] == s.kind && HAND_KEYS[k][1] == s.i,
  );
export function equip(kind, i) {
  if (G.start) return say("Előbb fejezd be vagy vond vissza a kábelt.");
  ensureInventory();
  if (kind == "cable" && G.g.carried.cables[i] > 0 && types[i]) {
    G.g.tool = i;
    G.hand = "Kábel " + types[i].join("×");
  } else if (kind == "box" && i == 0 && G.g.carried.boxes[i] > 0)
    G.hand = "Doboz";
  else if (kind == "none") G.hand = "";
  else return say("Ez a felszerelés nincs az inventoriban.");
  save();
  hide();
}
export function take(i) {
  if (i == -1) return equip("none", 0);
  let kind = i == 4 ? "box" : "cable",
    index = i == 4 ? 0 : i;
  transfer(kind, index, 1);
  equip(kind, index);
}
export function act() {
  if (G.ride || !G.near) return;
  ensureInventory();
  let n = G.near;
  if (G.hand == "Doboz") {
    if (!"OA".includes(n.t) || n.box)
      return say("Szabad oszlop vagy akna kell.");
    if (!G.g.carried.boxes[0]) return say("Nincs kötődoboz az inventoriban.");
    n.box = true;
    n.boxType = "Kötődoboz";
    n.boxId = "P" + (G.g.boxSerial = (G.g.boxSerial || 0) + 1);
    G.g.carried.boxes[0]--;
    // utántöltés: a következő kötődoboz kerül kézbe, amíg van
    G.hand = G.g.carried.boxes[0] ? "Doboz" : "";
    say("Kötődoboz felszerelve");
  } else if (G.hand) {
    if (!G.start) {
      if (n.t == "H" || (n.t != "K" && !incoming(n).length))
        return say("A központból vagy betáplált pontból indulj.");
      G.start = n.id;
      say("Első vég rögzítve. X: lehelyezés megszakítása.");
    } else {
      const reach = cableReach(n);
      if (!reach) return say("Másik, szabad végpontot válassz.");
      if (!reach.ok)
        return say(
          "Túl messze van: a légkábel legfeljebb " +
            metres(G.g.span) +
            " m, ez " +
            metresUp(reach.distance) +
            " m. Föld alatt, aknán át bármilyen hosszú lehet.",
        );
      if (!G.g.carried.cables[G.g.tool])
        return say("Nincs kiválasztott kábel az inventoriban.");
      if (
        n.t == "H" &&
        types[G.g.tool][0] * types[G.g.tool][1] < apartmentCount(n)
      )
        return say(
          "Ehhez a házhoz legalább " +
            apartmentCount(n) +
            " szálas bekötőkábel szükséges.",
        );
      G.g.edges.push({ a: G.start, b: n.id, id: ++G.g.serial, k: G.g.tool });
      dropBuilt();
      G.g.carried.cables[G.g.tool]--;
      // a ház bekötésekor automatikusan lakáselosztó doboz kerül a házra,
      // ebbe fut be a kábel; az 1–N. szál az 1–N. lakásé
      if (n.t == "H" && !n.box) {
        n.box = true;
        n.boxType = "Lakáselosztó";
        n.boxId = "P" + (G.g.boxSerial = (G.g.boxSerial || 0) + 1);
      }
      // utántöltés: azonos kábel kerül kézbe, amíg van az inventoriban
      if (!G.g.carried.cables[G.g.tool]) G.hand = "";
      G.start = null;
      say("Kábel rögzítve");
    }
  } else {
    // Üres kéz: a pont egyetlen panelje, benne az itt használható elemekkel
    inspect(n);
  }
  trace();
  save();
}
export function inspectNear() {
  if (G.near) inspect(G.near);
}
// Mit tenne az act a ponton (az alsó sáv felirata), mellékhatás nélkül.
export function actLabel(n) {
  ensureInventory();
  if (G.hand == "Doboz")
    return "OA".includes(n.t) && !n.box && G.g.carried.boxes[0]
      ? "Kötődoboz felszerelése"
      : "Itt nem használható";
  if (G.hand) {
    if (!G.start)
      return n.t == "H" || (n.t != "K" && !incoming(n).length)
        ? "Itt nem használható"
        : "Kábel indítása";
    const reach = cableReach(n);
    if (reach && !reach.ok)
      return (
        "Túl messze (" +
        metresUp(reach.distance) +
        " / " +
        metres(G.g.span) +
        " m)"
      );
    return reach ? "Kábel rögzítése" : "Itt nem használható";
  }
  return n.t == "H" ? "Vizsgálat" : n.id + " kezelése";
}
const cargoHere = () =>
  G.mode == 1 && G.doorOpen && nearRear() && !G.start ? cargoTarget() : null;
// Az autó hátuljánál, pont nélkül: ajtónyitás vagy a raktárképernyő.
function rearLabel() {
  return !G.start && nearRear()
    ? G.doorOpen
      ? "Raktér"
      : "Hátsó ajtó nyitása"
    : null;
}
// A bal kattintás (alapakció) felirata: a kézben levő eszköz használata.
export function clickLabel() {
  if (G.ride || G.heist) return null;
  let cargo = cargoHere();
  if (cargo) return cargoLabels[cargo];
  if (G.near) return actLabel(G.near);
  return rearLabel();
}
// Az E felirata: kézben levő eszköznél a pont kezelése (vizsgálat, bontás,
// javítás, kötéstálca), egyébként azonos a kattintással.
export function eLabel() {
  if (G.ride) return null;
  if (!cargoHere() && G.near && G.hand && !G.start)
    return G.near.id + " kezelése";
  return clickLabel();
}
// Bal kattintás: a célzott raktári tároló (FPS), a közeli pont (a kézben
// levő eszköz használata), végül az autó hátulja.
export function primaryAction() {
  if (G.heist) return say("Tartsd nyomva az E-t a munkához.");
  if (G.ride) return;
  let cargo = cargoHere();
  if (cargo) return inventory(cargo);
  if (G.near) return markWork(act);
  if (!G.start && nearRear()) {
    if (!G.doorOpen) return openCargo();
    return inventory(null);
  }
}
// E: mint a kattintás, de kézben levő eszköznél (kábel indítása előtt) a
// pont kezelése nyílik, így a bontás és a javítás eszközzel is elérhető.
export function useKey() {
  if (G.ride) return;
  if (!cargoHere() && G.near && G.hand && !G.start) return inspect(G.near);
  return primaryAction();
}
export function inspect(n) {
  G.sel = n.id;
  G.view = "node";
  markSeen(n.id); // nyitott hibajegynél innentől ismert a jele
  const lit = G.active.has(G.sel),
    trayIcon =
      n.box && n.t != "H"
        ? withAttrs(
            btn(TRAY_ICON, "tray"),
            'class="icon-btn" title="Kötéstálca · T" aria-label="Kötéstálca · T"',
          )
        : "",
    // a kötődoboz leszerelése (a ház lakáselosztója nem szerelhető le)
    unboxIcon =
      n.box && n.t != "H"
        ? withAttrs(
            btn(UNBOX_ICON, "askUnbox"),
            'class="icon-btn danger" title="Kötődoboz leszerelése" aria-label="Kötődoboz leszerelése"',
          )
        : "";
  panel(
    "Hálózati pont · " + G.sel,
    (n.t == "H" && n.box
      ? "<p>" +
        (n.boxType || "Lakáselosztó") +
        (n.boxId ? " · " + n.boxId : "") +
        " · " +
        litApartments(n).length +
        " / " +
        apartmentCount(n) +
        " lakás kap jelet (a kábel 1–" +
        apartmentCount(n) +
        ". szála)</p>"
      : n.t == "H" && apartmentCount(n) > 1
        ? "<p>" +
          apartmentCount(n) +
          " lakás · " +
          receivedFibers(n).length +
          " / " +
          apartmentCount(n) +
          " szükséges szálon van jel</p>"
        : "") +
      (n.t == "H" && incoming(n).length ? signalPathHtml(n) : "") +
      (n.box && n.t != "H"
        ? "<p>" +
          (n.boxType || "Kötődoboz") +
          (n.boxId ? " · " + n.boxId : "") +
          "</p>"
        : "OA".includes(n.t) && !G.g.carried?.boxes[0]
          ? "<p>Hozz kötődobozt az autóból.</p>"
          : "") +
      usageHtml(n) +
      cableListHtml(n),
    '<span class="node-head"><span class="signal ' +
      (lit ? "on" : "off") +
      '" role="status">' +
      (lit ? "● Van jel" : "○ Nincs jel") +
      "</span>" +
      trayIcon +
      unboxIcon +
      "</span>",
  );
}
// A ponton indítható kábelek (központ vagy betáplált pont) és a felszerelhető
// doboz: ikonos slotok, mint az inventoriban. Kattintásra kézbe veszi (a kézben
// levőt lecseréli) és használja.
function useSlot(item, count, label, action, ...args) {
  return withAttrs(
    btn(
      itemIcon(item) +
        (slotLabel(item)
          ? '<span class="code">' + slotLabel(item) + "</span>"
          : "") +
        '<span class="count">' +
        count +
        "</span>",
      action,
      ...args,
    ),
    'class="slot use-slot" title="' +
      label +
      " · " +
      count +
      ' db" aria-label="' +
      label +
      " · " +
      count +
      ' db"',
  );
}
function usageHtml(n) {
  if (G.start || n.t == "H") return "";
  ensureInventory();
  const fed = n.t == "K" || incoming(n).length > 0;
  const slots =
    types
      .map((t, i) =>
        fed && G.g.carried.cables[i]
          ? useSlot(
              { kind: "cable", i, code: t.join("×") },
              G.g.carried.cables[i],
              "Kábel " + t.join(" × ") + " indítása",
              "equipAndAct",
              "cable",
              i,
            )
          : "",
      )
      .join("") +
    (!n.box && "OA".includes(n.t) && G.g.carried.boxes[0]
      ? useSlot(
          { kind: "box", i: 0 },
          G.g.carried.boxes[0],
          "Kötődoboz felszerelése",
          "equipAndAct",
          "box",
          0,
        )
      : "");
  return slots
    ? '<h3>Használat az inventoriból</h3><div class="slots use-slots">' +
        slots +
        "</div>"
    : "";
}
// Kötéstálca és törlés ikon (stroke: a gomb szövegszíne; állandó jelölés).
const lineIcon = (body) =>
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
  body +
  "</svg>";
const TRAY_ICON = lineIcon(
    '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h10M7 14h10" opacity=".6"/>',
  ),
  TRASH_ICON = lineIcon(
    '<path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  ),
  // doboz, fölötte felfelé mutató nyíl: leszerelés
  UNBOX_ICON = lineIcon(
    '<rect x="4" y="12" width="16" height="9" rx="2"/><path d="M12 9V2M8.5 5.5 12 2l3.5 3.5"/>',
  );
const withAttrs = (html, attrs) => html.replace("<button", "<button " + attrs);
// A kábel végpontjának neve: a központ szóval, egyébként a pont azonosítója.
const endName = (id) => (id == HUB ? "központ" : id);
export const cableDirection = (e) => endName(e.a) + " → " + endName(e.b);
// Nyitott hibajegynél a kábelen mért jel, eltérésnél a hiba előtti is.
function measureText(e, n) {
  if (!G.g.ticket || e.bad) return ""; // a szakadt kábelt a sor már jelzi
  const { now, before } = measured(e, n.id);
  return (
    "<br>" +
    now +
    " szálon jel" +
    (now == before
      ? ""
      : '<span class="drop">, a hiba előtt ' + before + " szálon</span>")
  );
}
// A ponton levő kábelek: típusikon, név, irány, javítás és törlés ikon.
// (Csak a játék által adott azonosítók és számok; felhasználói adat nincs.)
function cableListHtml(n) {
  const edges = [...incoming(n), ...out(n)];
  if (!edges.length) return "<p>Nincs kábel a ponton.</p>";
  return (
    '<h3>Kábelek</h3><ul class="cable-list">' +
    edges
      .map(
        (e) =>
          '<li class="cable-row' +
          (e.bad ? " bad" : "") +
          '" data-cable="' +
          e.id +
          '">' +
          itemIcon({ kind: "cable", i: e.k }) +
          '<span class="cable-name"><b>K' +
          e.id +
          "</b> " +
          types[e.k].join("×") +
          '</span><span class="cable-dir">' +
          cableDirection(e) +
          " <small>" +
          (e.b == n.id ? "bejövő" : "kimenő") +
          (e.bad ? " · szakadt" : "") +
          measureText(e, n) +
          "</small></span>" +
          (e.bad ? btn("Szakadás javítása", "repair", e.id) : "") +
          withAttrs(
            btn(TRASH_ICON, "askCut", e.id),
            'class="icon-btn danger" title="K' +
              e.id +
              ' törlése" aria-label="K' +
              e.id +
              ' törlése"',
          ) +
          "</li>",
      )
      .join("") +
    "</ul>"
  );
}
// A kötődoboz leszerelése előtti megerősítés a játék saját paneljén.
export function askUnbox() {
  const n = node(G.sel);
  if (!n || !n.box || n.t == "H") return;
  G.view = "node";
  panel(
    "Kötődoboz leszerelése · " + n.id,
    "<p>Biztosan leszereled a(z) " +
      (n.boxType || "Kötődoboz") +
      (n.boxId ? " " + n.boxId : "") +
      " dobozt a(z) " +
      n.id +
      " pontról?</p><p>A dobozban levő szálkötések megszűnnek, az osztók és a doboz visszakerülnek az inventoriba. A kábelek a ponton maradnak.</p>" +
      withAttrs(btn("Leszerelés", "unbox"), 'class="danger"') +
      btn("Mégse", "inspectSel"),
  );
  ui.classList?.add("confirm");
}
export function unbox() {
  const n = node(G.sel);
  if (!n || !n.box || n.t == "H") return;
  (n.sp || []).forEach((size, i) => {
    if (size) detachSplitter(n, "S" + (i + 1));
  });
  n.links = [];
  n.history = [];
  n.box = false;
  const name = n.boxId || "Kötődoboz";
  delete n.boxType;
  delete n.boxId;
  G.g.carried.boxes[0]++;
  trace();
  save();
  say(name + " leszerelve: " + n.id);
  inspectSel();
}
// Törlés előtti megerősítés a játék saját paneljén.
export function askCut(id) {
  const e = G.g.edges.find((e) => e.id == id);
  if (!e) return;
  G.view = "node";
  panel(
    "Kábel törlése · K" + e.id,
    '<p class="cable-row">' +
      itemIcon({ kind: "cable", i: e.k }) +
      "<span>Biztosan törlöd a <b>K" +
      e.id +
      "</b> (" +
      types[e.k].join("×") +
      ") kábelt? " +
      cableDirection(e) +
      "</span></p><p>A kábel mindkét végén (" +
      e.a +
      ", " +
      e.b +
      ") megszűnnek a szálkötései, a ráépülő osztók visszakerülnek az inventoriba. A kábeldob is az inventoriba kerül.</p>" +
      withAttrs(btn("Törlés", "cut", e.id), 'class="danger"') +
      btn("Mégse", "inspectSel"),
  );
  ui.classList?.add("confirm");
}
export function inspectSel() {
  const n = node(G.sel);
  if (n) inspect(n);
  else hide();
}
// Nyitott hibajegynél a jelút csak azt mutatja, amit a játékos már tudhat.
function ticketPathHtml(n) {
  const { hops, text } = ticketPath(n);
  return (
    '<div class="signal-path"><h3>Jelút a központtól</h3><ol>' +
    hops
      .map(
        (h) =>
          "<li" +
          (h.bad ? ' class="bad"' : "") +
          ">K" +
          h.e.id +
          " · " +
          h.e.a +
          " → " +
          h.e.b +
          " · " +
          (h.bad
            ? "szakadt"
            : h.live == null
              ? "?"
              : h.live + " / " + h.total + " szálon jel") +
          "</li>",
      )
      .join("") +
    "</ol>" +
    (text ? '<p class="stop">' + text + "</p>" : "") +
    "</div>"
  );
}
// A ház jelútja: szakaszonként az élő szálak, és ahol a jel megakad.
// (Csak a játék által adott azonosítók és számok; felhasználói adat nincs.)
function signalPathHtml(n) {
  if (G.g.ticket) return ticketPathHtml(n);
  const { hops, stop } = signalPath(n);
  return (
    '<div class="signal-path"><h3>Jelút a központtól</h3><ol>' +
    hops
      .map(
        (h) =>
          "<li" +
          (stop?.at == h.e.a && !h.e.bad && h.live < h.total
            ? ' class="short"'
            : "") +
          (h.e.bad ? ' class="bad"' : "") +
          ">K" +
          h.e.id +
          " · " +
          h.e.a +
          " → " +
          h.e.b +
          " · " +
          (h.e.bad ? "szakadt" : h.live + " / " + h.total + " szálon jel") +
          "</li>",
      )
      .join("") +
    "</ol>" +
    (stop ? '<p class="stop">' + stop.text + "</p>" : "") +
    "</div>"
  );
}
export function equipAndAct(kind, i) {
  guardClick();
  equip(kind, i);
  if (G.hand) markWork(act);
}
export function repair(id) {
  G.g.edges.find((e) => e.id == id).bad = false;
  G.g.repairs++;
  trace();
  save();
  inspect(node(G.sel));
}
export function cut(id) {
  let e = G.g.edges.find((e) => e.id == id);
  if (!e) return;
  let fibers = fib(e);
  // a leszerelt kábeldob az inventoriba kerül, nem a raktárba
  ensureInventory();
  G.g.carried.cables[e.k]++;
  G.g.edges = G.g.edges.filter((a) => a != e);
  // A kábel szálai csak a két végén szerepelhetnek kötésben.
  for (let n of [node(e.a), node(e.b)]) {
    if (!n) continue;
    let roots = n.links
      .filter((l) => fibers.includes(l[0]) && /^S\d+$/.test(l[1]))
      .map((l) => l[1]);
    for (let root of roots) detachSplitter(n, root);
    if (
      n.links.some((l) => l.some((f) => fibers.includes(f))) ||
      roots.length
    ) {
      n.links = n.links.filter((l) => !l.some((f) => fibers.includes(f)));
      n.history = [];
    }
  }
  trace();
  save();
  say("K" + e.id + " törölve: " + cableDirection(e));
  inspectSel();
}
