import { G } from "./state.js";
import { boxTypes, sizes, splitterTypes, types, ui } from "./state.js";
import {
  apartmentCount,
  fib,
  incoming,
  node,
  out,
  receivedFibers,
  trace,
} from "./network.js";
import { btn, hide, save, say } from "./runtime.js";
import { cargoLabel } from "./vehicle.js";
import { detachSplitter } from "./tray.js";
import { markWork } from "./characters.js";

export function panel(title, body) {
  G.keys = {};
  ui.hidden = false;
  // Ragadós fejléc: görgetéskor is látszik a cím és a bezárógomb.
  ui.innerHTML =
    '<div class="panel-head"><h2>' +
    title +
    "</h2>" +
    btn(
      '<span aria-hidden="true">×</span><span class="sr">Bezárás · Esc</span>',
      "hide",
    ) +
    "</div>" +
    body;
}
export function ensureInventory() {
  if (!G.g.carried) {
    G.g.carried = {
      cables: types.map(() => 0),
      boxes: boxTypes.map(() => 0),
      splitters: splitterTypes.map(() => sizes.map(() => 0)),
    };
    if (G.hand == "Doboz") G.g.carried.boxes[0]++;
    else if (G.hand && types[G.g.tool]) G.g.carried.cables[G.g.tool]++;
    sizes.forEach((s, i) => (G.g.carried.splitters[0][i] = G.g.bag?.[i] || 0));
  }
  if (!G.g.splitFBT) G.g.splitFBT = [14, 10, 6];
}
export function nearRear() {
  let dx = G.me.x - G.van.x,
    dy = G.me.y - G.van.y,
    forward = dx * Math.cos(G.van.a) + dy * Math.sin(G.van.a),
    sideways = -dx * Math.sin(G.van.a) + dy * Math.cos(G.van.a);
  return forward < -0.32 && forward > -1.05 && Math.abs(sideways) < 0.55;
}
G.cargoSection = null;
export function openCargo() {
  if (G.ride || G.start || !nearRear())
    return say("Állj az autó hátsó ajtajához gyalog.");
  G.doorOpen = !G.doorOpen;
  G.cargoSection = null;
  if (G.doorOpen && G.mode == 2) inventory();
  else if (G.doorOpen) say("Nézz egy feliratozott tárolóra, majd nyomj E-t.");
  else say("A hátsó ajtó bezárva.");
}
export function transfer(kind, i, tech, direction) {
  if (G.start) return say("Előbb fejezd be vagy vond vissza a kábelt.");
  if (G.ride || !G.doorOpen || !nearRear())
    return say("A pakoláshoz nyisd ki a hátsó ajtót, és állj mögé.");
  ensureInventory();
  let stock, carried;
  if (kind == "cable" && types[i]) {
    stock = G.g.stock;
    carried = G.g.carried.cables;
  } else if (kind == "box" && i == 0) {
    if (direction == 1 && G.g.boxes > 0) {
      G.g.boxes--;
      G.g.carried.boxes[0]++;
    } else if (direction == -1 && G.g.carried.boxes[0] > 0) {
      G.g.boxes++;
      G.g.carried.boxes[0]--;
      if (!G.g.carried.boxes[0] && G.hand == "Doboz") G.hand = "";
    } else return say("Nincs áthelyezhető kötődoboz.");
    save();
    return inventory();
  } else if (kind == "splitter" && sizes[i] && splitterTypes[tech]) {
    stock = tech == 0 ? G.g.split : G.g.splitFBT;
    carried = G.g.carried.splitters[tech];
  } else return say("Ismeretlen felszerelés.");
  let source = direction == 1 ? stock : carried,
    destination = direction == 1 ? carried : stock;
  if (!source[i]) return say("Nincs áthelyezhető felszerelés.");
  source[i]--;
  destination[i]++;
  if (
    kind == "cable" &&
    !carried[i] &&
    G.hand &&
    G.hand != "Doboz" &&
    G.g.tool == i
  )
    G.hand = "";
  save();
  inventory();
}
export function inventory(section = G.cargoSection) {
  if (G.ride || !G.doorOpen || !nearRear())
    return say("A raktérhez nyisd ki a hátsó ajtót, és állj mögé.");
  G.cargoSection = section;
  ensureInventory();
  G.view = "bag";
  let row = (name, stock, carried, kind, i, tech = 0) =>
    "<p>" +
    name +
    " · autó: " +
    stock +
    " · inventori: " +
    carried +
    btn("Felvesz", "transfer", kind, i, tech, 1) +
    btn("Visszatesz", "transfer", kind, i, tech, -1) +
    "</p>";
  panel(
    section
      ? cargoLabel(section) + " · raktér és inventori"
      : "Nyitott hátsó raktér és inventori",
    '<div class="cargo-display" aria-label="A raktér tartalma">' +
      '<div><span class="cargo-icon">◉</span><b>Kábeldobok</b><br>' +
      G.g.stock.reduce((a, b) => a + b, 0) +
      ' db</div><div><span class="cargo-icon">▣</span><b>Kötődobozok</b><br>' +
      G.g.boxes +
      ' db</div><div><span class="cargo-icon">⑂</span><b>Osztók</b><br>' +
      [...G.g.split, ...G.g.splitFBT].reduce((a, b) => a + b, 0) +
      " db</div></div>" +
      "<p>Több felszerelést is felvehetsz. Kiválasztás: I.</p>" +
      (!section || section == "cable"
        ? "<h3>Kábelek</h3>" +
          types
            .map((t, i) =>
              row(
                t.join(" × "),
                G.g.stock[i],
                G.g.carried.cables[i],
                "cable",
                i,
              ),
            )
            .join("")
        : "") +
      (!section || section == "box"
        ? "<h3>Passzív berendezések</h3>" +
          row(boxTypes[0], G.g.boxes, G.g.carried.boxes[0], "box", 0)
        : "") +
      (!section || section == "splitter"
        ? "<h3>Osztók</h3>" +
          splitterTypes
            .map((tech, t) =>
              sizes
                .map((s, i) =>
                  row(
                    tech + " 1:" + s,
                    (t == 0 ? G.g.split : G.g.splitFBT)[i],
                    G.g.carried.splitters[t][i],
                    "splitter",
                    i,
                    t,
                  ),
                )
                .join(""),
            )
            .join("")
        : "") +
      btn("Inventori megtekintése · I", "showCarried"),
  );
}
export function showCarried() {
  ensureInventory();
  G.view = "inventory";
  let cableButtons = types
    .map((t, i) =>
      G.g.carried.cables[i]
        ? btn(
            "Kábel " + t.join(" × ") + " · " + G.g.carried.cables[i] + " db",
            "equip",
            "cable",
            i,
          )
        : "",
    )
    .join("");
  let boxButtons = boxTypes
    .map((name, i) =>
      G.g.carried.boxes[i]
        ? btn(name + " · " + G.g.carried.boxes[i] + " db", "equip", "box", i)
        : "",
    )
    .join("");
  let splitters = splitterTypes
    .map((tech, t) =>
      sizes
        .map(
          (size, i) =>
            "<p>" +
            tech +
            " 1:" +
            size +
            " · " +
            G.g.carried.splitters[t][i] +
            " db</p>",
        )
        .join(""),
    )
    .join("");
  panel(
    "Inventori",
    "<p>Kiválasztva: " +
      (G.hand || "semmi") +
      "</p>" +
      (G.start
        ? btn("Kábel lehelyezésének megszakítása · X", "cancelCable")
        : "") +
      "<h3>Kábelek</h3>" +
      (cableButtons || "<p>Nincs kábel.</p>") +
      "<h3>Passzív berendezések</h3>" +
      (boxButtons || "<p>Nincs passzív berendezés.</p>") +
      "<h3>Osztók</h3>" +
      splitters +
      btn("Kiválasztás megszüntetése", "equip", "none", 0),
  );
}
export function cancelCable() {
  if (!G.start) return;
  G.start = null;
  save();
  hide();
  say("Kábellehelyezés megszakítva; a kábel az inventoriban maradt.");
}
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
  transfer(kind, index, 0, 1);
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
    G.g.carried.boxes[0]--;
    G.hand = "";
    say("Kötődoboz felszerelve");
  } else if (G.hand) {
    if (!G.start) {
      if (n.t == "H" || (n.t != "K" && !incoming(n).length))
        return say("A központból vagy betáplált pontból indulj.");
      G.start = n.id;
      say("Első vég rögzítve. X: lehelyezés megszakítása.");
    } else {
      if (
        !["KO", "OO", "OA", "AO", "AA", "OH", "AH"].includes(
          node(G.start).t + n.t,
        ) ||
        incoming(n).length
      )
        return say("Másik, szabad végpontot válassz.");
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
      G.g.carried.cables[G.g.tool]--;
      G.hand = "";
      G.start = null;
      say("Kábel rögzítve");
    }
  } else inspect(n);
  trace();
  save();
}
export function inspect(n) {
  G.sel = n.id;
  G.view = "node";
  panel(
    "Hálózati pont · " + G.sel,
    (G.active.has(G.sel) ? "● Van jel" : "Nincs jel") +
      (n.t == "H" && apartmentCount(n) > 1
        ? "<p>" +
          apartmentCount(n) +
          " lakás · " +
          receivedFibers(n).length +
          " / " +
          apartmentCount(n) +
          " szükséges szálon van jel</p>"
        : "") +
      (n.box
        ? "<p>" +
          (n.boxType || "Kötődoboz") +
          "</p>" +
          btn("Kötéstálca · T", "tray")
        : "OA".includes(n.t)
          ? "<p>Hozz kötődobozt az autóból.</p>"
          : "") +
      btn("Felszerelés kiválasztása · I", "showCarried") +
      (!G.start && !G.hand
        ? "<h3>Használat az inventoriból</h3>" +
          types
            .map((t, i) =>
              G.g.carried.cables[i]
                ? btn(
                    "Kábel " +
                      t.join(" × ") +
                      " indítása (" +
                      G.g.carried.cables[i] +
                      ")",
                    "equipAndAct",
                    "cable",
                    i,
                  )
                : "",
            )
            .join("") +
          (!n.box && "OA".includes(n.t) && G.g.carried.boxes[0]
            ? btn(
                "Kötődoboz felszerelése (" + G.g.carried.boxes[0] + ")",
                "equipAndAct",
                "box",
                0,
              )
            : "")
        : "") +
      [...incoming(n), ...out(n)]
        .map(
          (e) =>
            "<p>C" +
            e.id +
            "　" +
            e.a +
            " → " +
            e.b +
            "　" +
            types[e.k].join("×") +
            (e.bad ? btn("Szakadás javítása", "repair", e.id) : "") +
            (!out(node(e.b)).length ? btn("Bontás", "cut", e.id) : "") +
            "</p>",
        )
        .join(""),
  );
}
export function equipAndAct(kind, i) {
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
  let fibers = fib(e);
  G.g.stock[e.k]++;
  G.g.edges = G.g.edges.filter((a) => a != e);
  for (let n of G.g.nodes) {
    let roots = n.links
      .filter((l) => fibers.includes(l[0]) && /^D\d+$/.test(l[1]))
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
  inspect(node(G.sel));
}
