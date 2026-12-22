import { dropSplitter } from "./draft.js";
import { G } from "./state.js";
import { isFiber, isSplitter } from "./ids.js";
import { $, sizes, splitterTypes, types, ui } from "./state.js";
import {
  apartmentCount,
  fib,
  incoming,
  linkType,
  node,
  out,
  splitterDepth,
  trace,
} from "./network.js";
import { attrJson, btn, onPanelClose, save, say } from "./runtime.js";
import { ensureInventory, panel } from "./equipment.js";
import { fiberColor, linkEnds, paszmaColor, splinePath } from "./traydraw.js";
import { mountTray3d, webglAvailable } from "./tray3d.js";

// A tálca nézete (2D lista vagy 3D jelenet); a böngésző megjegyzi, a field3
// mentéstől külön. Beágyazott (sandbox) oldalon a localStorage kivételt dobhat.
const VIEW_KEY = "2connect.talca";
// sikertelen 3D-indítás után (pl. tárolhatatlan választásnál is) 2D marad
let forced2d = false;
export function trayViewMode() {
  if (forced2d) return "2d";
  let v = null;
  try {
    v = globalThis.localStorage?.getItem(VIEW_KEY);
  } catch {
    v = null;
  }
  return v == "3d" && webglAvailable() ? "3d" : "2d";
}
export function trayView(mode) {
  if (mode == "3d" && !webglAvailable()) return;
  forced2d = false;
  try {
    localStorage.setItem(VIEW_KEY, mode == "3d" ? "3d" : "2d");
  } catch {
    /* nem tárolható */
  }
  tray();
}
// Az élő 3D nézet; a panel újrarajzolásakor átköltözik az új konténerbe,
// a panel zárásakor, másik panelnél és 2D-re váltáskor felszabadul.
let view3d = null;
export const tray3dHandle = () => view3d;
function dispose3d() {
  view3d?.dispose();
  view3d = null;
}
const on3dAction = (name, ...args) =>
  ({ trayPort, trayRemoveLink, trayPaszma, trayLink, trayPaszmaPair })[name]?.(
    ...args,
  );
// btn() kiegészítése attribútumokkal (osztály, stílus, letiltás)
const withAttrs = (html, attrs) => html.replace("<button", "<button " + attrs);

// Eszköztár-ikonok (stroke: a gomb szövegszíne)
const svgIcon = (body) =>
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' +
  body +
  "</svg>";
const ICON = {
  // kábellezáró: fektetett T (a szál a szára, a végén keresztléc)
  cut: svgIcon('<path d="M3 12h14"/><path d="M17 5v14" stroke-width="3"/>'),
  // osztó: egy bemenet, több kimenet
  splitter: svgIcon(
    '<path d="M2 12h5"/><rect x="7" y="7" width="5" height="10" rx="1"/><path d="M12 9l9-4M12 12h9M12 15l9 4"/>',
  ),
  // párhuzamos szálpárok 1:1-ben
  oneToOne: svgIcon(
    '<path d="M3 6h5M3 12h5M3 18h5M16 6h5M16 12h5M16 18h5" opacity=".45"/><path d="M8 6h8M8 12h8M8 18h8" stroke-dasharray="2 2"/>',
  ),
  // kötés bontása: olló a szálon
  cutPair: svgIcon(
    '<path d="M2 12h7M15 12h7"/><circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5l9 9M8 16.5l9-9"/>',
  ),
  // visszavonás: visszakanyarodó nyíl
  undo: svgIcon(
    '<path d="M9 5L4 10l5 5"/><path d="M4 10h10a5 5 0 0 1 0 10h-3"/>',
  ),
  // két szálköteg, köztük egy kötés: „csak a kötött szálak”
  bound: svgIcon(
    '<path d="M2 6h5M2 12h5M2 18h5M17 6h5M17 12h5M17 18h5" opacity=".45"/><path d="M7 12c4 0 6-6 10-6" stroke-width="2.6"/><circle cx="7" cy="12" r="1.6" fill="currentColor"/><circle cx="17" cy="6" r="1.6" fill="currentColor"/>',
  ),
  // nyilak szét: kinyitás
  expand: svgIcon(
    '<path d="M4 12h16"/><path d="M12 3v6M9 6l3 3 3-3M12 21v-6M9 18l3-3 3 3" />',
  ),
  // nyilak össze: becsukás
  collapse: svgIcon(
    '<path d="M4 12h16"/><path d="M12 3v6M9 6l3-3 3 3M12 21v-6M9 18l3 3 3-3" />',
  ),
};
export const trayCableName = (e) => "K" + e.id;
export const trayCableRoute = (e) => e.a + " → " + e.b;
// pászma × szál jelölés a kábeltípusból (pl. 2×6)
export const trayCableSize = (e) =>
  types[e.k] ? types[e.k][0] + "×" + types[e.k][1] : "";
export const trayFiberPosition = (f) => {
  let m = /^K[^·]+·P(\d+)·Sz(\d+)$/.exec(f);
  return m ? { p: +m[1], s: +m[2] } : null;
};
export function trayState(n) {
  if (!n.tray) n.tray = {};
  let left = n.tray.left;
  if (!left || !incoming(n).some((e) => e.id == left))
    left = incoming(n)[0]?.id || null;
  let right = n.tray.right;
  if (!right || !out(n).some((e) => e.id == right) || right == left)
    right = out(n).find((e) => e.id != left)?.id || null;
  n.tray.left = left;
  n.tray.right = right;
  n.tray.filter ||= "all";
  n.tray.collapsed ||= [];
  n.tray.tableFilter = !!n.tray.tableFilter;
  n.history ||= [];
  n.links ||= [];
  n.sp ||= [];
  n.splitters ||= [];
  n.links.forEach((l) => {
    if (l.length < 3) l.push(linkType(l[0], l[1]));
  });
  return n.tray;
}
export function trayUndo(n) {
  let snap = n.history?.[n.history.length - 1];
  if (!snap) return say("Nincs visszavonható művelet.");
  ensureInventory();
  let before = traySplitterCounts(n),
    after = traySplitterCounts(snap);
  for (let t = 0; t < splitterTypes.length; t++)
    for (let i = 0; i < sizes.length; i++)
      if (G.g.carried.splitters[t][i] + before[t][i] - after[t][i] < 0)
        return say("A visszavonáshoz szükséges osztó nincs az inventoriban.");
  for (let t = 0; t < splitterTypes.length; t++)
    for (let i = 0; i < sizes.length; i++)
      G.g.carried.splitters[t][i] += before[t][i] - after[t][i];
  n.history.pop();
  n.links = JSON.parse(JSON.stringify(snap.links));
  n.sp = JSON.parse(JSON.stringify(snap.sp));
  n.splitters = JSON.parse(JSON.stringify(snap.splitters || []));
  trace();
  save();
  tray();
}
export function traySplitterCounts(n) {
  let counts = splitterTypes.map(() => sizes.map(() => 0));
  (n.sp || []).forEach((size, i) => {
    let s = sizes.indexOf(size),
      t = splitterTypes.indexOf(n.splitters?.[i]?.tech);
    if (s >= 0) counts[t < 0 ? 0 : t][s]++;
  });
  return counts;
}
export function traySnapshot(n) {
  n.history ||= [];
  n.history.push({
    links: JSON.parse(JSON.stringify(n.links)),
    sp: JSON.parse(JSON.stringify(n.sp)),
    splitters: JSON.parse(JSON.stringify(n.splitters || [])),
  });
  if (n.history.length > 60) n.history.shift();
}
export function trayFiberStatus(n, f, otherCable) {
  let link = n.links.find((l) => l[0] == f || l[1] == f);
  if (!link) return { kind: "free", label: "Szabad" };
  if (link[1] == "CUT") return { kind: "cut", label: "Vágott · lezárva" };
  let seen = new Set(),
    pending = [f],
    cables = new Set(),
    fibers = new Set(),
    splitters = new Set();
  while (pending.length) {
    let port = pending.pop();
    if (seen.has(port)) continue;
    seen.add(port);
    let cable = /^(K\d+)·/.exec(port);
    if (cable && !f.startsWith(cable[1] + "·")) {
      cables.add(cable[1]);
      fibers.add(port);
    }
    let splitter = /^(S\d+)(?:·\d+)?$/.exec(port);
    if (splitter) {
      splitters.add(splitter[1]);
      let size = n.sp[+splitter[1].slice(1) - 1] || 0;
      pending.push(splitter[1]);
      for (let i = 1; i <= size; i++) pending.push(splitter[1] + "·" + i);
    }
    for (let [a, b] of n.links) {
      if (b == "CUT") continue;
      if (a == port) pending.push(b);
      if (b == port) pending.push(a);
    }
  }
  let names = [...cables].sort();
  let selected = otherCable && cables.has("K" + otherCable);
  // közvetlen szálkötésnél a túloldali szál teljes azonosítója; osztóhoz
  // kötve a közvetlen port: bemenetnél az osztó jele (S1), kimenetnél a
  // port száma is (S1·3)
  let peer = link[0] == f ? link[1] : link[0],
    shown = isSplitter(peer) ? peer : [...fibers].sort().join(", ");
  return {
    kind: names.length && !selected ? "other" : "bound",
    label: (names.length && !selected ? "Másik kábel · " : "Kötött · ") + shown,
  };
}
export function tray() {
  G.view = "tray";
  ensureInventory();
  let n = node(G.sel),
    st = trayState(n),
    leftEdge = G.g.edges.find((e) => e.id == st.left),
    rightEdge = G.g.edges.find((e) => e.id == st.right);
  let left = leftEdge ? fib(leftEdge) : [],
    right = rightEdge ? fib(rightEdge) : [];
  function cableOptions(edges, selected, side) {
    return (
      '<select data-change="trayCable" data-args="[' +
      side +
      ']">' +
      '<option value="">Kábel választása</option>' +
      edges
        .map(
          (e) =>
            '<option value="' +
            e.id +
            '"' +
            (e.id == selected ? " selected" : "") +
            ">K" +
            e.id +
            " · " +
            trayCableSize(e) +
            " · " +
            trayCableRoute(e) +
            "</option>",
        )
        .join("") +
      "</select>"
    );
  }
  function splitterChoices(source, level) {
    let options = splitterTypes
      .map((tech, t) =>
        sizes
          .map((s, i) =>
            G.g.carried.splitters[t][i]
              ? '<span class="splitter-add" data-action="trayInstall" data-args=\'' +
                attrJson([level, source, i, t]) +
                "' data-source=\"" +
                source +
                '">' +
                tech +
                " 1:" +
                s +
                "</span>"
              : "",
          )
          .join(""),
      )
      .join("");
    return options
      ? '<span class="splitter-toggle" data-action="toggleSplitterChoices" title="Osztó hozzáadása" aria-label="Osztó hozzáadása">' +
          ICON.splitter +
          '</span><span class="splitter-choices" hidden>' +
          options +
          "</span>"
      : "";
  }
  function groupFibers(arr, side) {
    let byP = new Map();
    arr.forEach((f) => {
      let pos = trayFiberPosition(f),
        p = pos?.p || 1;
      if (!byP.has(p)) byP.set(p, []);
      byP.get(p).push(f);
    });
    return [...byP]
      .map(([p, fibers]) => {
        let visible = fibers.filter((f) => {
          if (st.filter == "all") return true;
          return !!n.links.find((l) => l[0] == f || l[1] == f);
        });
        if (st.filter == "bound" && !visible.length) return "";
        let isCut = (f) => n.links.some((l) => l[0] == f && l[1] == "CUT");
        let boundCount = fibers.filter(
          (f) => n.links.some((l) => l[0] == f || l[1] == f) || isCut(f),
        ).length;
        let key = side + "-P" + p,
          open = !st.collapsed.includes(key);
        return (
          '<details data-paszma="' +
          key +
          '" style="--paszma-color:' +
          paszmaColor(p) +
          '"' +
          (open ? " open" : "") +
          '><summary data-action="trayTogglePaszma"><span class="paszma-tube"></span>' +
          "P" +
          p +
          " · " +
          boundCount +
          "/" +
          fibers.length +
          "</summary>" +
          visible
            .map((f) => {
              let pos = trayFiberPosition(f),
                status = trayFiberStatus(n, f, side == 0 ? st.right : st.left),
                used = status.kind != "free",
                cut = status.kind == "cut",
                cls = G.chosen == f ? "on " : "";
              cls += status.kind + " ";
              let splitAdd =
                side == 0 && !used && !cut ? splitterChoices(f, 1) : "";
              return (
                '<button id="' +
                f +
                '" class="fiber ' +
                cls +
                '" data-action="trayPort" data-args=\'' +
                attrJson([f, side]) +
                '\' draggable="true" data-side="' +
                side +
                '" data-drop>' +
                '<span class="fiber-line" style="--fiber-color:' +
                fiberColor(f) +
                '"></span><span>Sz' +
                pos.s +
                "</span>" +
                (cut
                  ? '<span class="cut-marker" title="Vágott (lezárt)" aria-label="Vágott">' +
                    ICON.cut +
                    "</span>"
                  : used
                    ? '<span class="bound-marker" title="' +
                      status.label +
                      '">' +
                      status.label +
                      "</span>"
                    : side == 0
                      ? '<span class="cut-action" data-action="trayCut" data-args=\'' +
                        attrJson([f]) +
                        '\' title="Vágottként jelölés" aria-label="Vágottként jelölés">' +
                        ICON.cut +
                        "</span>"
                      : '<span class="bound-marker">Szabad</span>') +
                splitAdd +
                "</button>"
              );
            })
            .join("") +
          "</details>"
        );
      })
      .join("");
  }
  // Kompakt osztó: fejléc, egy rövid bemeneti port balra, sorszámozott
  // kimeneti portok jobbra. A második szint külön oszlopba kerül (mint 3D-ben).
  function splitterCard(i) {
    let d = "S" + (i + 1),
      s = n.sp[i] || 0,
      depth = splitterDepth(n, d),
      inputLink = n.links.find((l) => l[1] == d),
      root = inputLink?.[0] || "";
    let outputHtml = Array.from({ length: s }, (_, j) => {
      let f = d + "·" + (j + 1),
        target = n.links.find((l) => l[0] == f || l[1] == f);
      target = target ? (target[0] == f ? target[1] : target[0]) : "";
      return (
        '<button id="' +
        f +
        '" class="split-output' +
        (G.chosen == f ? " on" : "") +
        (target ? " used" : "") +
        '" data-action="trayPort" data-args=\'' +
        attrJson([f, 2]) +
        '\' draggable="true" data-side="2" data-drop title="' +
        f +
        (target ? " → " + target : " · szabad") +
        '">' +
        (j + 1) +
        "</button>"
      );
    }).join("");
    let meta = n.splitters?.[i] || { id: d, tech: "OSZTÓ", size: s };
    return (
      '<section class="splitter level-' +
      depth +
      '" data-splitter="' +
      d +
      '" data-source="' +
      root +
      '"><h3><span class="level-badge">' +
      d +
      "</span>" +
      meta.tech +
      " 1:" +
      s +
      '<span class="unlink" data-action="trayRemoveSplitter" data-args="[' +
      i +
      ']" title="Osztó leválasztása">×</span></h3><div class="split-body"><button id="' +
      d +
      '" class="split-input' +
      (G.chosen == d ? " on" : "") +
      '" data-action="trayPort" data-args=\'' +
      attrJson([d, 2]) +
      "' title=\"" +
      d +
      " bemenet · " +
      (root || "szabad") +
      '">be</button><span class="split-shape" aria-hidden="true"></span><div class="split-outs">' +
      outputHtml +
      "</div></div></section>"
    );
  }
  let splitIdx = (lv) =>
    n.sp.map((_, i) => i).filter((i) => splitterDepth(n, "S" + (i + 1)) == lv);
  let lv2 = splitIdx(2);
  let splitCols =
    '<div class="split-cols"><div class="split-col" data-level="1">' +
    splitIdx(1)
      .map((i) => splitterCard(i))
      .join("") +
    "</div>" +
    (lv2.length
      ? '<div class="split-col" data-level="2">' +
        lv2.map((i) => splitterCard(i)).join("") +
        "</div>"
      : "") +
    "</div>";
  let pairCount = n.links.filter((l) => l[1] != "CUT").length;
  let leftName = leftEdge ? "K" + leftEdge.id : "nincs";
  let rightName = rightEdge ? "K" + rightEdge.id : "nincs";
  // összegzés a panel tetején; az eszköztár a panel fejlécébe kerül
  let summary =
    '<p class="tray-summary"><strong>' +
    leftName +
    " és " +
    rightName +
    " · " +
    pairCount +
    " kötés</strong></p>";
  let toolbar = [
    withAttrs(
      btn(ICON.oneToOne, "trayOneToOne"),
      'class="icon-btn" title="Szabad szálak 1:1" aria-label="Szabad szálak 1:1"',
    ),
    withAttrs(
      btn(ICON.cutPair, "trayCutPair"),
      'class="icon-btn" title="Kábelpár bontása" aria-label="Kábelpár bontása"',
    ),
    withAttrs(
      btn(ICON.undo, "trayUndoSel"),
      'class="icon-btn" title="Visszavonás" aria-label="Visszavonás"',
    ),
    '<span class="tool-sep" aria-hidden="true"></span>',
    withAttrs(
      btn(ICON.bound, "traySetFilter"),
      'class="icon-btn' +
        (st.filter == "bound" ? " on" : "") +
        '" aria-pressed="' +
        (st.filter == "bound") +
        '" title="' +
        (st.filter == "bound"
          ? "Csak a kötött szálak látszanak – kattints: minden szál"
          : "Minden szál látszik – kattints: csak a kötöttek") +
        '"',
    ),
    withAttrs(
      btn(
        st.collapsed.length ? ICON.expand : ICON.collapse,
        "trayTogglePaszmas",
      ),
      'class="icon-btn" title="' +
        (st.collapsed.length ? "Pászmák kinyitása" : "Pászmák becsukása") +
        '"',
    ),
  ].join("");
  let leftHeader =
    "<div class=tray-header>" +
    cableOptions(incoming(n), st.left, 0) +
    "</div>";
  let rightHeader =
    "<div class=tray-header>" +
    cableOptions(
      out(n).filter((e) => e.id != st.left),
      st.right,
      1,
    ) +
    "</div>";
  let table = trayTable(n);
  let mode = trayViewMode(),
    gl = webglAvailable();
  let viewToggle =
    '<span class="view-toggle">' +
    withAttrs(
      btn("2D", "trayView", "2d"),
      (mode == "2d" ? 'class="on" ' : "") + 'title="Lista nézet"',
    ) +
    withAttrs(
      btn("3D", "trayView", "3d"),
      (mode == "3d" ? 'class="on" ' : "") +
        (gl ? 'title="Térbeli nézet"' : 'disabled title="Nincs WebGL"'),
    ) +
    "</span>";
  // fejléc: cím | eszköztár … 2D/3D
  let head =
    '<span class="tool-sep" aria-hidden="true"></span><div class="tray-toolbar">' +
    toolbar +
    "</div>" +
    viewToggle;
  if (mode == "3d") {
    // a régi vászon ne szabaduljon fel a panel újrarajzolásakor
    onPanelClose(null);
    panel(
      "Szálkötés · " + G.sel + (n.boxId ? " · " + n.boxId : ""),
      summary +
        '<div class="tray3d-head">' +
        leftHeader +
        rightHeader +
        "</div>" +
        '<div class="tray3d">' +
        trayMenu(n) +
        "</div>" +
        "<p class=tray3d-hint>Kötés: kattints két szálvégre vagy portra, vagy húzd az egyiket a másikra; pászmát pászmára húzva a szabad szálak 1:1-ben kötődnek. Kötésre kattintva bontás, vágott jelölésre kattintva eltávolítás a menüben. Dupla kattintás a pászmán: nyitás/csukás, üres helyen: alaphelyzet. Jobb gomb: forgatás, középső gomb: mozgatás, görgő: nagyítás.</p>" +
        table,
      head,
    );
    let box = ui.querySelector(".tray3d"),
      state = tray3dState(n, st, leftEdge, left, rightEdge, right);
    // a menü ezeket a végpontokat próbálja szabadon hagyni
    menuTargets = [
      ...(state.left?.fibers || []),
      ...(state.right?.fibers || []),
      ...state.splitters.flatMap((s) => [
        s.id,
        ...Array.from({ length: s.size }, (_, j) => s.id + "·" + (j + 1)),
      ]),
    ];
    if (view3d) {
      view3d.moveTo(box);
      view3d.update(state);
    } else {
      try {
        view3d = mountTray3d(box, state, on3dAction, {
          // a panel újrarajzolásakor a vászon új dobozba költözik: mindig a mostanit
          onRender: () =>
            placeTrayMenu(
              ui.querySelector(".tray3d"),
              (id) => view3d?.screenPoint(id),
              true,
              menuTargets,
            ),
        });
      } catch {
        // a WebGL-környezet mégsem jött létre: vissza a 2D listára
        // (a jelző akkor is 2D-t ad, ha a választás nem tárolható)
        forced2d = true;
        try {
          localStorage.setItem(VIEW_KEY, "2d");
        } catch {
          /* nem tárolható */
        }
        tray();
        return say("A 3D nézet nem indítható, a 2D lista maradt.");
      }
    }
    ui.classList?.add("wide");
    onPanelClose(dispose3d);
    return;
  }
  panel(
    "Szálkötés · " + G.sel + (n.boxId ? " · " + n.boxId : ""),
    summary +
      "<p>Kötődoboz · Válassz bal és jobb oldali kábelt. Húzz vagy kattints végpontokra.</p>" +
      '<div class="tray"><svg></svg><div>' +
      leftHeader +
      (left.length ? groupFibers(left, 0) : "<p>Válassz kiinduló kábelt.</p>") +
      "</div><div><h3>Osztók</h3>" +
      splitCols +
      "</div><div>" +
      rightHeader +
      (right.length
        ? groupFibers(right, 1)
        : "<p>Válassz csatlakozó kábelt.</p>") +
      "</div></div>" +
      table,
    head,
  );
  ui.classList?.add("wide");
  // előbb a rajz: az osztók a vonalaikhoz igazodnak, a menü a végleges helyhez
  drawTrayLines(n);
  let tray2d = ui.querySelector(".tray");
  if (tray2d) {
    tray2d.insertAdjacentHTML("beforeend", trayMenu(n));
    placeTrayMenu(tray2d, (id) => {
      let r = $(id)?.getBoundingClientRect();
      return r && { x: r.right, y: r.top, left: r.left };
    });
  }
}
// A 3D kirendezés bemenete a tálca állapotából; a „Csak kötött” szűrő itt is
// csak a kötésben (vagy vágottként) szereplő szálakat mutatja.
let menuTargets = [];
function tray3dState(n, st, leftEdge, left, rightEdge, right) {
  let shown = (arr) =>
    st.filter == "all"
      ? arr
      : arr.filter((f) => n.links.some((l) => l[0] == f || l[1] == f));
  return {
    left: leftEdge ? { id: leftEdge.id, fibers: shown(left) } : null,
    right: rightEdge ? { id: rightEdge.id, fibers: shown(right) } : null,
    splitters: n.sp
      .map((size, i) => {
        let id = "S" + (i + 1);
        return {
          id,
          size,
          tech: n.splitters[i]?.tech || splitterTypes[0],
          level: splitterDepth(n, id),
        };
      })
      .filter((s) => s.level == 1 || s.level == 2),
    links: n.links,
    collapsed: st.collapsed,
    chosen: G.chosen,
  };
}
// Helyzetérzékeny menü a kijelölt végpont mellett: vágottként jelölés
// (szabad bal oldali szál), osztó hozzáadása (szál: 1. szint, 1. szintű
// osztókimenet: 2. szint) a táskában lévő osztókból.
const menuItem = (html, action, ...args) =>
  withAttrs(
    btn(html, action, ...args),
    'role="menuitem" class="tray-menu-item"',
  );
export function trayMenu(n) {
  let f = G.chosen;
  if (!f) return "";
  let cutMark = isCutMark(n, f),
    free = !n.links.some((l) => l[0] == f || l[1] == f),
    level = 0,
    items = "";
  if (cutMark)
    items += menuItem(ICON.cut + "Vágott jelölés eltávolítása", "trayUncut", f);
  else if (free && isFiber(f) && G.trayChosenSide == 0) {
    items += menuItem(ICON.cut + "Vágottként jelölés", "trayCut", f);
    level = 1;
  } else if (free && /^S\d+·/.test(f) && splitterDepth(n, f.split("·")[0]) == 1)
    level = 2;
  // osztókimenet: az osztó összes szabad kimenete egyszerre
  if (free && /^S\d+·/.test(f)) {
    const d = f.split("·")[0],
      count = fanoutPairs(n, d).length;
    if (count)
      items += menuItem(
        ICON.oneToOne +
          "Szabad kimenetek sorban → K" +
          trayState(n).right +
          " <small>" +
          count +
          " szál</small>",
        "trayFanout",
        d,
      );
  }
  let splits = level
    ? splitterTypes
        .flatMap((tech, t) =>
          sizes.map((size, i) =>
            G.g.carried.splitters[t][i]
              ? menuItem(
                  tech +
                    " 1:" +
                    size +
                    " <small>" +
                    G.g.carried.splitters[t][i] +
                    " db</small>",
                  "trayInstall",
                  level,
                  f,
                  i,
                  t,
                )
              : "",
          ),
        )
        .join("")
    : "";
  let pos = trayFiberPosition(f);
  return (
    '<div class="tray-menu" role="menu" aria-label="Műveletek: ' +
    f +
    '"><div class="tray-menu-head">' +
    (pos ? "Sz" + pos.s + " · P" + pos.p : f) +
    " kijelölve<small>" +
    (cutMark
      ? "vágottként jelölve; kattints újra rá az elengedéshez"
      : "kattints a párjára, vagy újra rá az elengedéshez") +
    "</small></div>" +
    items +
    (splits
      ? '<div class="tray-menu-sub">' +
        ICON.splitter +
        'Osztó hozzáadása</div><div class="tray-menu-chips">' +
        splits +
        "</div>"
      : level
        ? '<div class="tray-menu-sub">Nincs osztó a táskában</div>'
        : "") +
    "</div>"
  );
}
// A menüt a kijelölt végpont mellé teszi a konténerben (a konténer határain belül).
// outward: 3D-ben kifelé nyílik (bal szálnál balra, jobbnál jobbra, portnál
// lefelé), hogy ne takarja a pár másik végét a tálca közepén.
// targets: 3D-ben a jelenet kattintható végpontjai; a menü abba a jelölt
// helyzetbe kerül (kifelé, befelé, alá, fölé), amelyik a legkevesebbet takarja.
function placeTrayMenu(box, pointOf, outward = false, targets = []) {
  let menu = box?.querySelector(".tray-menu");
  if (!menu) return;
  let p = pointOf(G.chosen),
    b = box.getBoundingClientRect();
  if (!p) return (menu.hidden = true);
  let w = menu.offsetWidth,
    h = menu.offsetHeight,
    px = p.x - b.left,
    py = p.y - b.top,
    side = G.trayChosenSide;
  // a konténer alja a görgethető panelből kilóghat: csak a látható rész jó
  const seen = Math.min(
    b.height,
    ui.getBoundingClientRect().bottom - b.top - 4,
  );
  const clamp = ([x, y]) => [
    Math.max(4, Math.min(x, b.width - w - 4)),
    Math.max(4, Math.min(y, Math.max(4, seen - h - 4))),
  ];
  const right = [px + 14, py - 10],
    left = [(p.left ?? p.x) - b.left - w - 14, py - 10],
    below = [px - w / 2, py + 16],
    above = [px - w / 2, py - h - 16];
  let pos;
  if (!outward) {
    // 2D: a megszokott oldalon nyílik; ha ott a pár másik végét takarná, a
    // túloldalon vagy a tálca alatt, ha az a panelben még látszik
    const usual = side == 1 || right[0] + w > b.width ? left : right,
      under = [
        Math.max(4, Math.min(px - w / 2, b.width - w - 4)),
        b.height + 4,
      ],
      rects = [...box.querySelectorAll(".fiber, .split-output, .split-input")]
        .filter((el) => el.id != G.chosen)
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.width),
      covers = ([x, y]) =>
        rects.filter(
          (r) =>
            r.right - b.left > x &&
            r.left - b.left < x + w &&
            r.bottom - b.top > y &&
            r.top - b.top < y + h,
        ).length,
      list = [clamp(usual), clamp(usual == left ? right : left)];
    if (b.top + under[1] + h < ui.getBoundingClientRect().bottom)
      list.push(under);
    pos = list.reduce((best, c) => (covers(c) < covers(best) ? c : best));
    menu.style.left = pos[0] + "px";
    menu.style.top = pos[1] + "px";
    return;
  }
  // végül a vászon sarkai, ha a végpont mellett minden hely takarna
  const corners = [
    [b.width - w - 4, b.height - h - 4],
    [4, b.height - h - 4],
    [b.width - w - 4, 4],
    [4, 4],
  ];
  const order = (
    side == 0
      ? [left, below, above, right]
      : side == 1
        ? [right, below, above, left]
        : [below, above, left, right]
  ).concat(corners);
  const pts = targets
    .filter((id) => id != G.chosen)
    .map(pointOf)
    .filter(Boolean)
    .map((q) => [q.x - b.left, q.y - b.top]);
  const covers = ([x, y]) =>
    pts.filter(
      ([qx, qy]) =>
        qx > x - 8 && qx < x + w + 8 && qy > y - 8 && qy < y + h + 8,
    ).length;
  // a legkevesebbet takaró; egyenlőségnél a sorrendben korábbi
  pos = order
    .map(clamp)
    .reduce((best, c) => (covers(c) < covers(best) ? c : best));
  pos = clamp(pos);
  menu.style.left = pos[0] + "px";
  menu.style.top = pos[1] + "px";
}
export function trayPaszma(key) {
  let st = trayState(node(G.sel));
  st.collapsed = st.collapsed.includes(key)
    ? st.collapsed.filter((x) => x != key)
    : [...st.collapsed, key];
  tray();
}
// A kötések spline-ként, a két szál színe közötti átmenettel; összecsukott
// pászmánál a pászma fejlécéhez húzva. A vonalra kattintva a kötés bontható.
function trayAnchor(id) {
  const element = $(id);
  if (!element) return null;
  return (
    element.closest("details:not([open])")?.querySelector("summary") || element
  );
}
// A 2D osztókártyák függőleges helye: a bemenet a forrás (szál vagy
// osztókimenet) magasságában; ütközéskor az alsó lejjebb csúszik. Forrás
// nélkül a kártya az oszlop aljára kerül. Szintenként, sorban (a 2. szint az
// 1. szintű kimenetekhez igazodik).
function alignSplitters2d() {
  for (const col of ui.querySelectorAll(".tray .split-col")) {
    const cards = [...col.querySelectorAll(".splitter")];
    cards.forEach((c) => (c.style.top = "0px"));
    const top0 = col.getBoundingClientRect().top;
    const items = cards.map((c) => {
      const src = c.dataset.source && trayAnchor(c.dataset.source),
        inp = c.querySelector(".split-input").getBoundingClientRect(),
        off = (inp.top + inp.bottom) / 2 - c.getBoundingClientRect().top;
      let want = null;
      if (src) {
        const r = src.getBoundingClientRect();
        want = (r.top + r.bottom) / 2 - top0 - off;
      }
      return { c, want, h: c.offsetHeight };
    });
    items.sort((p, q) => (p.want ?? Infinity) - (q.want ?? Infinity));
    let floor = 0;
    for (const it of items) {
      const y = Math.max(it.want ?? floor, floor);
      it.c.style.top = y + "px";
      floor = y + it.h + 6;
    }
    col.style.minHeight = floor + "px";
  }
}
export function drawTrayLines(n) {
  let svg = ui.querySelector(".tray > svg");
  if (!svg) return;
  alignSplitters2d();
  let r = svg.getBoundingClientRect();
  let defs = "",
    paths = "";
  n.links.forEach((l, i) => {
    let [f, t, type] = l;
    if (t == "CUT") return;
    let p = trayAnchor(f),
      q = trayAnchor(t);
    if (!p || !q) return;
    let { x1, y1, x2, y2, flip } = linkEnds(
        p.getBoundingClientRect(),
        q.getBoundingClientRect(),
      ),
      [from, to] = flip
        ? [fiberColor(t), fiberColor(f)]
        : [fiberColor(f), fiberColor(t)],
      d = splinePath(x1 - r.left, y1 - r.top, x2 - r.left, y2 - r.top),
      folded = p.tagName == "SUMMARY" || q.tagName == "SUMMARY";
    defs +=
      '<linearGradient id="tray-g' +
      i +
      '" gradientUnits="userSpaceOnUse" x1="' +
      (x1 - r.left) +
      '" y1="0" x2="' +
      (x2 - r.left) +
      '" y2="0"><stop offset="0" stop-color="' +
      from +
      '"/><stop offset="1" stop-color="' +
      to +
      '"/></linearGradient>';
    paths +=
      '<path class="tray-link' +
      (folded ? " folded" : "") +
      (type == "Csatlakozó" ? " split" : "") +
      '" d="' +
      d +
      '" stroke="url(#tray-g' +
      i +
      ')"/>' +
      '<path class="link-hit" d="' +
      d +
      '" data-action="trayRemoveLink" data-args="[' +
      i +
      ']"><title>' +
      type +
      " · " +
      f +
      " – " +
      t +
      " · kattints a bontáshoz</title></path>";
  });
  svg.innerHTML = "<defs>" + defs + "</defs>" + paths;
}
export function trayTable(n) {
  let rows = n.links
    .map((l, i) => {
      let [a, b, type] = l;
      if (n.tray?.tableFilter) {
        let ac = a?.match(/^K(\d+)/)?.[1],
          bc = b?.match(/^K(\d+)/)?.[1];
        if (
          ac != n.tray.left &&
          ac != n.tray.right &&
          bc != n.tray.left &&
          bc != n.tray.right
        )
          return "";
      }
      let right = b == "CUT" ? "lezárva" : b;
      return (
        "<tr><td>" +
        (i + 1) +
        "</td><td>" +
        type +
        "</td><td>" +
        a +
        "</td><td>" +
        right +
        "</td><td>" +
        btn(b == "CUT" ? "Jelölés törlése" : "Bontás", "trayRemoveLink", i) +
        "</td></tr>"
      );
    })
    .join("");
  return (
    '<h3>Kötések</h3><label><input type="checkbox"' +
    (n.tray?.tableFilter ? " checked" : "") +
    ' data-change="trayTableFilter"> Csak a kiválasztott kábelpár</label>' +
    '<table class="tray-table"><thead><tr><th>#</th><th>Típus</th><th>Egyik oldal</th><th>Másik oldal</th><th>Művelet</th></tr></thead><tbody>' +
    (rows || "<tr><td colspan=5>Nincs kötés.</td></tr>") +
    "</tbody></table>"
  );
}
G.trayChosenSide = "";
export function trayCable(id, side) {
  let n = node(G.sel),
    st = trayState(n);
  if (!id) {
    st[side == 0 ? "left" : "right"] = null;
  } else {
    let value = +id;
    st[side == 0 ? "left" : "right"] = value;
  }
  G.trayChosenSide = "";
  G.chosen = "";
  save();
  tray();
}
export function traySetFilter() {
  let n = node(G.sel),
    st = trayState(n);
  st.filter = st.filter == "all" ? "bound" : "all";
  tray();
}
export function trayExpandPaszmas(open) {
  let n = node(G.sel),
    st = trayState(n);
  st.collapsed = open
    ? []
    : ["0-P1", "0-P2", "0-P3", "0-P4", "1-P1", "1-P2", "1-P3", "1-P4"];
  tray();
}
export function trayTogglePaszma(e, summary) {
  e.preventDefault();
  let details = summary.parentElement,
    key = details.dataset.paszma;
  let n = node(G.sel),
    st = trayState(n);
  let open = details.open;
  if (open) st.collapsed.push(key);
  else st.collapsed = st.collapsed.filter((x) => x != key);
  details.open = !open;
  setTimeout(() => drawTrayLines(n), 0);
}
// Egyetlen kétállapotú gomb: ha van becsukott pászma, mind kinyílik,
// különben mind becsukódik (mindkét oldalon).
export function trayTogglePaszmas() {
  let n = node(G.sel),
    st = trayState(n);
  if (st.collapsed.length) st.collapsed = [];
  else
    st.collapsed = [st.left, st.right].flatMap((id, side) => {
      let e = G.g.edges.find((x) => x.id == id);
      if (!e) return [];
      return [...new Set(fib(e).map((f) => trayFiberPosition(f)?.p))]
        .filter(Boolean)
        .map((p) => side + "-P" + p);
    });
  tray();
}
export function trayTableFilter(value) {
  let n = node(G.sel);
  trayState(n).tableFilter = !!value;
  tray();
}
export function trayDragStart(e, f, side) {
  G.chosen = f;
  G.trayChosenSide = side;
  e.dataTransfer?.setData("text/plain", f);
}
export function trayDrop(e, f, side) {
  e.preventDefault();
  if (!G.chosen) {
    G.chosen = f;
    G.trayChosenSide = side;
    return;
  }
  trayConnect(G.chosen, G.trayChosenSide, f, side);
  G.chosen = "";
  G.trayChosenSide = "";
  tray();
}
export function trayConnect(a, aSide, b, bSide) {
  let n = node(G.sel);
  if (aSide == bSide)
    return say("A két végpontnak különböző oldalról kell érkeznie.");
  if (bSide == 2 && /^S\d+$/.test(b)) {
    if (aSide != 0 && aSide != 2)
      return say(
        "Az osztóbemenetre bal oldali szál vagy elsőszintű kimenet köthető.",
      );
    if (n.links.some((l) => l[1] == b))
      return say("Az osztóbemenet már foglalt.");
    if (n.links.some((l) => l[0] == a || l[1] == a))
      return say("A forrás már foglalt.");
    let depth = isFiber(a) ? 1 : splitterDepth(n, a.split("·")[0]) + 1;
    if (depth > 2)
      return say("Legfeljebb két szintű osztóhierarchia építhető.");
    traySnapshot(n);
    n.links.push([a, b, "Csatlakozó"]);
    trace();
    save();
    tray();
    return;
  }
  if (aSide == 2 && /^S\d+$/.test(a)) {
    if (bSide != 0) return say("Az osztóbemenetre bal oldali szálat válassz.");
    if (n.links.some((l) => l[1] == a))
      return say("Az osztóbemenet már foglalt.");
    if (n.links.some((l) => l[0] == b || l[1] == b))
      return say("A forrás már foglalt.");
    let depth = isFiber(b) ? 1 : splitterDepth(n, b.split("·")[0]) + 1;
    if (depth > 2)
      return say("Legfeljebb két szintű osztóhierarchia építhető.");
    traySnapshot(n);
    n.links.push([b, a, "Csatlakozó"]);
    trace();
    save();
    tray();
    return;
  }
  if (aSide == 2 && bSide != 1)
    return say("Az osztókimenetet jobb oldali szálra kösd.");
  if (bSide == 2 && aSide != 0)
    return say("Az osztóbemenetet bal oldali szálra vagy osztókimenetre kösd.");
  let left = aSide == 0 ? a : bSide == 0 ? b : null,
    right = aSide == 1 ? a : bSide == 1 ? b : null,
    output = aSide == 2 ? a : bSide == 2 ? b : null;
  if (output) {
    let target = left && !isSplitter(left) ? left : right;
    if (!target) return say("Az osztókimenethez válassz kimenő szálat.");
    if (!/^S\d+·/.test(output)) return say("Csak osztókimenet köthető.");
    if (
      n.links.some(
        (l) =>
          l[0] == output || l[1] == output || l[0] == target || l[1] == target,
      )
    )
      return say("A foglalt osztókimenet vagy szál nem köthető újra.");
    traySnapshot(n);
    n.links.push([output, target, "Csatlakozó"]);
  } else if (left && right) {
    if (
      n.links.some(
        (l) => l[0] == left || l[1] == left || l[0] == right || l[1] == right,
      )
    )
      return say("A foglalt szál vagy vágott végpont nem köthető.");
    traySnapshot(n);
    n.links.push([left, right, "Átmenő"]);
  }
  trace();
  save();
  tray();
}
export function trayPort(f, side) {
  let n = node(G.sel);
  if (!G.chosen) {
    let occupied = n.links.find((l) => l[0] == f || l[1] == f);
    // a vágott jelölés kijelölhető: a menüben eltávolítható
    if (occupied && !isCutMark(n, f)) {
      say(
        "A végpont foglalt. A kötést a vonal vagy táblázat bontásával oldhatod.",
      );
      return;
    }
    G.chosen = f;
    G.trayChosenSide = side;
    return tray();
  }
  if (G.chosen == f) {
    G.chosen = "";
    G.trayChosenSide = "";
    return tray();
  }
  trayConnect(G.chosen, G.trayChosenSide, f, side);
  G.chosen = "";
  G.trayChosenSide = "";
  tray();
}
export function port(f, side) {
  trayPort(f, side);
}
export function trayCut(f) {
  let n = node(G.sel);
  if (n.links.some((l) => l[0] == f || l[1] == f))
    return say("Csak kötésmentes bal oldali szál vágottként jelölhető.");
  traySnapshot(n);
  n.links.push([f, "CUT", "Vágott"]);
  if (G.chosen == f) G.chosen = G.trayChosenSide = "";
  trace();
  save();
  tray();
}
// A szál vágott jelölése (bal oldali szál → CUT).
const isCutMark = (n, f) => n.links.some((l) => l[0] == f && l[1] == "CUT");
export function trayUncut(f) {
  let n = node(G.sel),
    i = n.links.findIndex((l) => l[0] == f && l[1] == "CUT");
  if (i < 0) return say("Ezen a szálon nincs vágott jelölés.");
  if (G.chosen == f) G.chosen = G.trayChosenSide = "";
  trayRemoveLink(i);
}
export function cutPort(f) {
  trayCut(f);
}
export function trayRemoveLink(i) {
  let n = node(G.sel);
  if (!n.links[i]) return;
  if (/^S\d+$/.test(n.links[i][1]))
    return trayRemoveSplitter(+n.links[i][1].slice(1) - 1);
  traySnapshot(n);
  n.links.splice(i, 1);
  trace();
  save();
  tray();
}
export function trayCutPair() {
  let n = node(G.sel),
    st = trayState(n);
  if (!st.left || !st.right) return say("Mindkét kábel szükséges.");
  let lc = String(st.left),
    rc = String(st.right),
    removed = n.links.filter((l) => {
      if (l[1] == "CUT") return false;
      let a = l[0].match(/^K(\d+)/)?.[1],
        b = l[1].match(/^K(\d+)/)?.[1];
      return (a == lc && b == rc) || (a == rc && b == lc);
    });
  if (!removed.length)
    return say("A kiválasztott kábelpárnak nincs vonalas kötése.");
  traySnapshot(n);
  n.links = n.links.filter((l) => !removed.includes(l));
  trace();
  save();
  tray();
}
export function traySwap() {
  let n = node(G.sel),
    st = trayState(n),
    old = st.left;
  if (!st.left || !st.right) return say("Mindkét oldalon válassz kábelt.");
  st.left = st.right;
  st.right = old;
  tray();
}
export function trayOneToOne() {
  let n = node(G.sel),
    st = trayState(n);
  if (!st.left || !st.right) return say("Mindkét oldalon válassz kábelt.");
  let le = G.g.edges.find((e) => e.id == st.left),
    re = G.g.edges.find((e) => e.id == st.right);
  if (!le || !re) return;
  let lf = fib(le),
    rf = fib(re),
    pairs = [];
  for (let i = 0; i < Math.min(lf.length, rf.length); i++) {
    if (
      !n.links.some(
        (l) => l[0] == lf[i] || l[1] == lf[i] || l[0] == rf[i] || l[1] == rf[i],
      )
    )
      pairs.push([lf[i], rf[i], "Átmenő"]);
  }
  if (!pairs.length) return say("Nincs szabad pár.");
  traySnapshot(n);
  n.links.push(...pairs);
  trace();
  save();
  tray();
}
// Az osztó (d: "S1") szabad kimenetei sorban a jobb oldali kábel szabad
// szálaival párba állítva; háznál csak a lakások szálai számítanak.
function fanoutPairs(n, d) {
  const e = G.g.edges.find((x) => x.id == trayState(n).right),
    size = n.sp[+d.slice(1) - 1];
  if (!e || !size) return [];
  const to = node(e.b),
    busy = new Set(n.links.flatMap((l) => [l[0], l[1]])),
    outputs = Array.from({ length: size }, (_, i) => d + "·" + (i + 1)).filter(
      (o) => !busy.has(o),
    );
  return fib(e)
    .slice(0, to.t == "H" ? apartmentCount(to) : undefined)
    .filter((f) => !busy.has(f))
    .slice(0, outputs.length)
    .map((f, i) => [outputs[i], f, "Csatlakozó"]);
}
export function trayFanout(d) {
  const n = node(G.sel),
    pairs = fanoutPairs(n, d);
  if (!pairs.length) return say("Nincs szabad kimenet vagy szál.");
  traySnapshot(n);
  n.links.push(...pairs);
  G.chosen = G.trayChosenSide = "";
  trace();
  save();
  tray();
  say(pairs.length + " szál összekötve");
}
// 3D húzásos kötés két végpont között (a kijelöléstől függetlenül)
export function trayLink(a, aSide, b, bSide) {
  G.chosen = "";
  G.trayChosenSide = "";
  trayConnect(a, aSide, b, bSide);
}
// Pászma–pászma: a két pászma azonos sorszámú szabad szálai 1:1-ben
// (bal → jobb irányú átmenő kötés), egy visszavonható lépésben.
export function trayPaszmaPair(aSide, ap, bSide, bp) {
  let n = node(G.sel),
    st = trayState(n);
  if (aSide == bSide || aSide > 1 || bSide > 1)
    return say("A két pászmának a két oldalról kell érkeznie.");
  let lp = aSide == 0 ? ap : bp,
    rp = aSide == 0 ? bp : ap,
    le = G.g.edges.find((e) => e.id == st.left),
    re = G.g.edges.find((e) => e.id == st.right);
  if (!le || !re) return say("Mindkét oldalon válassz kábelt.");
  let inP = (fs, p) => fs.filter((f) => trayFiberPosition(f)?.p == p),
    lf = inP(fib(le), lp),
    rf = inP(fib(re), rp),
    busy = (f) => n.links.some((l) => l[0] == f || l[1] == f),
    pairs = [];
  for (let i = 0; i < Math.min(lf.length, rf.length); i++)
    if (!busy(lf[i]) && !busy(rf[i])) pairs.push([lf[i], rf[i], "Átmenő"]);
  if (!pairs.length) return say("Nincs szabad pár a két pászma között.");
  traySnapshot(n);
  n.links.push(...pairs);
  G.chosen = "";
  G.trayChosenSide = "";
  trace();
  save();
  tray();
}
export function trayReset() {
  let n = node(G.sel),
    st = trayState(n);
  st.left = null;
  st.right = null;
  st.filter = "all";
  st.tableFilter = false;
  st.collapsed = [];
  G.chosen = "";
  tray();
}
export function trayInstall(level, source, bagIndex, techIndex = 0) {
  let n = node(G.sel);
  ensureInventory();
  if (level == 2) {
    let parent = source.split("·")[0];
    if (splitterDepth(n, parent) != 1)
      return say("Második szintű osztó csak 1. szintű kimenetre illeszthető.");
  } else if (!isFiber(source)) {
    return say("Az első szintű osztót bal oldali kábelszálra illeszd.");
  }
  if (
    !splitterTypes[techIndex] ||
    !sizes[bagIndex] ||
    !G.g.carried.splitters[techIndex][bagIndex]
  )
    return say("Nincs ilyen osztó az inventoriban.");
  if (n.links.some((l) => l[0] == source || l[1] == source))
    return say("Ez a szál vagy kimenet már foglalt.");
  traySnapshot(n);
  let size = sizes[bagIndex];
  n.sp.push(size);
  dropSplitter(n.id, size); // a saját térképes tervből
  n.splitters ||= [];
  n.splitters[n.sp.length - 1] = {
    id: "S" + n.sp.length,
    tech: splitterTypes[techIndex],
    size,
  };
  n.links.push([source, "S" + n.sp.length, "Csatlakozó"]);
  G.g.carried.splitters[techIndex][bagIndex]--;
  if (G.chosen == source) G.chosen = G.trayChosenSide = "";
  trace();
  save();
  tray();
}
export function trayRemoveSplitter(i) {
  let n = node(G.sel);
  if (!n.sp[i]) return;
  let d = "S" + (i + 1),
    depth = splitterDepth(n, d);
  if (!depth) return say("A leválasztandó osztó nincs illesztve.");
  traySnapshot(n);
  detachSplitter(n, d);
  trace();
  save();
  tray();
}
export function detachSplitter(n, d) {
  let affected = new Set([d]),
    pending = [d];
  while (pending.length) {
    let parent = pending.pop();
    for (let [source, target] of n.links)
      if (
        source.startsWith(parent + "·") &&
        /^S\d+$/.test(target) &&
        !affected.has(target)
      ) {
        affected.add(target);
        pending.push(target);
      }
  }
  n.links = n.links.filter((l) => {
    let a = l[0]?.split("·")[0],
      b = l[1]?.split("·")[0];
    return !affected.has(a) && !affected.has(b);
  });
  for (let id of affected) {
    let index = +id.slice(1) - 1,
      size = sizes.indexOf(n.sp[index]),
      tech = splitterTypes.indexOf(n.splitters?.[index]?.tech);
    if (size >= 0) G.g.carried.splitters[tech < 0 ? 0 : tech][size]++;
    n.sp[index] = 0;
    if (n.splitters) n.splitters[index] = null;
  }
}
