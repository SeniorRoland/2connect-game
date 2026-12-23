// Kétszintű, helyzetérzékeny gyorsmenü (E nyomva tartva). A belső gyűrű öt
// cikkének állandó helye van; a kijelölt cikk mellett kívül nyílik a hozzá
// tartozó funkciók legyezője. A cikklista, a mutató és a WASD kijelölése és az
// E-időzítés tiszta függvények; a rajzolás és az eseménykezelés a
// setupRadial-ban (main.js hívja).
import { G, types, ui } from "./state.js";
import { say } from "./runtime.js";
import { incoming } from "./network.js";
import { itemIcon } from "./slots.js";
import { actions } from "./actions.js";

export const HOLD_MS = 300, // ennél rövidebb E: a szokásos E művelet
  DEAD_ZONE = 30, // px: a mutató holt zónája (nincs új kijelölés)
  INNER = 58, // px: a belső gyűrű belső és külső sugara
  OUTER = 146,
  FAN = 228, // px: a külső legyező külső sugara
  FAN_STEP = Math.PI / 6, // egy külső cikk szélessége (30°)
  MAX_CUTS = 5; // ennyi kábel törlése fér a legyezőbe

const off = (item, reason) => (reason ? { ...item, off: reason } : item);

// A cikkek a helyzetből. st: { ride, start, hand, carried: { cables, boxes },
// near: { id, t, box, fed, cables: [kábelazonosító] } | null }.
// Egy cikk: { id, label, name, sub, icon, action, args, off, children }; `off`: miért nem
// használható most (halványan látszik), `children`: a külső legyező cikkei.
// Művelet nélküli cikk (Kábel) csak a legyezőjét nyitja.
export function radialItems(st) {
  if (st.ride) return [];
  if (st.start)
    return [
      {
        id: "cancel",
        label: "Megszakítás",
        sub: "a kábel nálad marad",
        icon: "cancel",
        action: "cancelCable",
        args: [],
      },
    ];
  const n = st.near,
    cables = st.carried?.cables || [],
    boxes = st.carried?.boxes?.[0] || 0,
    startable = !!n && n.t != "H" && !!n.fed,
    pole = !!n && "OA".includes(n.t),
    first = Math.max(
      0,
      cables.findIndex((c) => c > 0),
    );
  const reel = (t, i) => {
    const count = cables[i] || 0;
    return off(
      {
        id: "cable" + i,
        label: t.join("×") + " · " + count,
        name: "Kábel " + t.join("×"),
        sub: startable ? "indítás innen: " + n.id : "kézbe veszed",
        icon: { kind: "cable", i },
        action: startable ? "equipAndAct" : "equip",
        args: ["cable", i],
      },
      count ? null : "nincs nálad",
    );
  };
  const take = off(
      {
        id: "take",
        label: "Kézbe",
        name: "Kötődoboz",
        sub: "kézbe veszed",
        icon: { kind: "box", i: 0 },
        action: "equip",
        args: ["box", 0],
      },
      boxes ? null : "nincs nálad",
    ),
    mount = off(
      {
        id: "mount",
        label: "Felszerelés",
        sub: n ? "ide: " + n.id : "",
        icon: "mount",
        action: "equipAndAct",
        args: ["box", 0],
      },
      !pole
        ? "csak oszlopra vagy aknára"
        : n.box
          ? "itt már van doboz"
          : boxes
            ? null
            : "nincs nálad doboz",
    ),
    unbox = off(
      {
        id: "unbox",
        label: "Leszerelés…",
        sub: n ? "erről: " + n.id : "",
        icon: "unbox",
        action: "askUnboxNear",
        args: [],
      },
      pole && n.box ? null : "itt nincs doboz",
    ),
    // a kötődoboz alapművelete: ahol lehet, felszereli, különben kézbe veszi
    main = mount.off ? take : mount;
  return [
    off(
      {
        id: "cable",
        label: "Kábel",
        sub: "válassz típust kívül",
        icon: { kind: "cable", i: first },
        children: types.map(reel),
      },
      cables.some((c) => c > 0) ? null : "nincs nálad",
    ),
    off(
      {
        id: "box",
        label: "Kötődoboz",
        sub: mount.off ? take.sub : "felszerelés: " + n.id,
        icon: { kind: "box", i: 0 },
        action: main.action,
        args: main.args,
        children: [mount, take, unbox],
      },
      main.off,
    ),
    off(
      {
        id: "empty",
        label: "Kéz üres",
        sub: "leteszed: " + st.hand,
        icon: "empty",
        action: "equip",
        args: ["none", 0],
      },
      st.hand ? null : "már üres",
    ),
    off(
      {
        id: "inspect",
        label: n ? n.id + " kezelése" : "Pont",
        sub: "jel, kábelek",
        icon: "inspect",
        action: "inspectNear",
        args: [],
        children: (n?.cables || []).slice(0, MAX_CUTS).map((id) => ({
          id: "cut" + id,
          label: "K" + id + " törlése…",
          name: "K" + id,
          sub: "törlés, rákérdez",
          icon: "cut",
          action: "askCutNear",
          args: [id],
        })),
      },
      n ? null : "nincs pont a közelben",
    ),
    off(
      {
        id: "tray",
        label: "Kötéstálca",
        sub: n ? n.id : "",
        icon: "tray",
        action: "openTray",
        args: [],
      },
      n?.box && n.t != "H" ? null : "itt nincs kötődoboz",
    ),
  ];
}

// A (dx, dy) képernyőirányba eső cikk: a 0. felül, óramutató szerint; a holt
// zónán belül (vagy cikk nélkül) -1.
export function sectorAt(dx, dy, n) {
  if (!n || Math.hypot(dx, dy) < DEAD_ZONE) return -1;
  let a = Math.atan2(dx, -dy);
  if (a < 0) a += 2 * Math.PI;
  return Math.round(a / ((2 * Math.PI) / n)) % n;
}

// A `sel` cikk legyezőjében az `i`. külső cikk középszöge (0: fent).
export function fanAngle(items, sel, i) {
  const m = items[sel].children.length;
  return (2 * Math.PI * sel) / items.length + (i - (m - 1) / 2) * FAN_STEP;
}
function fanAt(items, sel, a) {
  const kids = items[sel]?.children || [];
  return kids.findIndex((_, i) => {
    const d = a - fanAngle(items, sel, i);
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= FAN_STEP / 2;
  });
}
// A mutató (a középponthoz képest) kijelölése: { sel, sub }. A belső gyűrűn az
// iránya választ; kívül előbb a nyitott legyező cikkei számítanak, mellettük a
// szomszédos belső cikk nyílik ki. A holt zónában a kijelölés marad.
export function pickRadial(items, { sel, sub }, dx, dy) {
  const inner = sectorAt(dx, dy, items.length);
  if (inner < 0) return { sel, sub };
  if (Math.hypot(dx, dy) < OUTER) return { sel: inner, sub: -1 };
  const a = Math.atan2(dx, -dy),
    kid = sel >= 0 ? fanAt(items, sel, a) : -1;
  if (kid >= 0) return { sel, sub: kid };
  return { sel: inner, sub: fanAt(items, inner, a) };
}

// WASD: A/D az előző, illetve a következő cikk az adott szinten (körbe), W a
// külső legyezőre lép, S vissza. Kijelölés nélkül az első gomb az irányába
// (W fel, D jobbra, S le, A balra) eső belső cikket jelöli ki.
const DIRS = { w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0] };
export function stepRadial(items, { sel, sub }, key) {
  const n = items.length;
  if (!n || !DIRS[key]) return { sel, sub };
  if (sel < 0)
    return {
      sel: sectorAt(DIRS[key][0] * 100, DIRS[key][1] * 100, n),
      sub: -1,
    };
  const kids = items[sel].children || [];
  if (key == "s") return { sel, sub: -1 };
  if (key == "w") {
    if (sub >= 0 || !kids.length) return { sel, sub };
    // az első használható külső cikkre
    return {
      sel,
      sub: Math.max(
        0,
        kids.findIndex((k) => !k.off),
      ),
    };
  }
  const step = (i, m) => (i + (key == "a" ? m - 1 : 1)) % m;
  return sub >= 0
    ? { sel, sub: step(sub, kids.length) }
    : { sel: step(sel, n), sub: -1 };
}

// E-időzítés: lenyomáskor indul; a felengedés HOLD_MS előtt „short”, ha a
// nyomás a gyűrűt nyitotta, „ring”, egyébként (megszakítva) „none”. holdDue egyszer
// jelez, amikor a nyomás eléri a küszöböt.
const hold = { at: null, opened: false };
export function pressE(now) {
  hold.at = now;
  hold.opened = false;
}
export function holdDue(now) {
  if (hold.at == null || hold.opened || now - hold.at < HOLD_MS) return false;
  hold.opened = true;
  return true;
}
export function releaseE(now) {
  const was = hold.at;
  hold.at = null;
  if (was == null) return "none";
  if (hold.opened) return "ring";
  return now - was < HOLD_MS ? "short" : "none";
}
export function cancelE() {
  hold.at = null;
  hold.opened = false;
}

// ---------------------------------------------------------------- a gyűrű
const SVG = "http://www.w3.org/2000/svg";
const GLYPH = {
  empty: "✋",
  inspect: "ⓘ",
  tray: "⧉",
  cut: "✂",
  mount: "⤓",
  unbox: "⏏",
  cancel: "✕",
};
let layer = null, // HTML-tároló (#radial), benne az SVG-gyűrű
  ring = null,
  dot = null, // a rögzített egér helye a gyűrűn (FPS)
  swallowUntil = 0;

// A cikkek forrása a játékállapotból (G).
export function radialState() {
  const n = G.near;
  return {
    ride: !!G.ride,
    start: G.start,
    hand: G.hand,
    carried: G.g?.carried,
    near: n
      ? {
          id: n.id,
          t: n.t,
          box: !!n.box,
          fed: n.t == "K" || incoming(n).length > 0,
          cables: G.g.edges
            .filter((e) => e.a == n.id || e.b == n.id)
            .map((e) => e.id),
        }
      : null,
  };
}
export function openRadial() {
  if (!G.g || G.view != "play" || !ui.hidden || G.ride) return;
  const items = radialItems(radialState());
  G.keys = {}; // a nyomva tartott mozgásgomb ne vigye tovább a szerelőt
  G.radial = { items, sel: -1, sub: -1, vx: 0, vy: 0, mouse: false };
  drawRadial();
}
export function closeRadial() {
  if (!G.radial) return;
  G.radial = null;
  swallowUntil = performance.now() + 250;
  if (layer) layer.hidden = true;
}
const chosenOf = (r) => {
  const item = r?.items[r.sel];
  return r?.sub >= 0 ? item?.children?.[r.sub] : item;
};
// Választás (E vagy kattintás). Ami most nem használható, annak kiírja az
// okát; a művelet nélküli cikknél (Kábel) a legyezőre lép; a gyűrű ilyenkor
// nyitva marad. Kijelölés nélkül bezár.
export function chooseRadial() {
  const item = chosenOf(G.radial);
  if (item?.off) return say((item.name || item.label) + ": " + item.off + ".");
  if (item && !item.action) return radialKey("w");
  closeRadial();
  if (item) actions[item.action]?.(...item.args);
}
// Az E elengedése: a kijelölt, használható elemet választja; különben a gyűrű
// nyitva marad.
export function releaseRadial() {
  const item = chosenOf(G.radial);
  if (item?.action && !item.off) chooseRadial();
}
function select(next, mouse) {
  const r = G.radial;
  if (!r) return;
  if (next.sel == r.sel && next.sub == r.sub) return;
  Object.assign(r, next, { mouse });
  drawRadial();
}
// A gyűrű kicsinyítése, ha az ablak kisebb nála.
const ringScale = () => Math.min(1, Math.min(innerWidth, innerHeight) / 480);
// FPS: a (rögzített) egér elmozdulása összegződik; a vektor iránya és hossza
// választ, a helyét pont mutatja.
export function radialMove(dx, dy) {
  const r = G.radial;
  if (!r) return;
  r.vx += dx;
  r.vy += dy;
  const len = Math.hypot(r.vx, r.vy),
    max = FAN - 12;
  if (len > max) {
    r.vx *= max / len;
    r.vy *= max / len;
  }
  select(pickRadial(r.items, r, r.vx, r.vy), true);
  placeDot();
}
// Izometrikus nézet: a kurzor helye a képernyő közepéhez (a gyűrűhöz) képest.
// A gyűrűn kívül nincs kijelölés, hogy az E elengedése ne válasszon véletlenül.
export function radialPoint(x, y) {
  const r = G.radial;
  if (!r) return;
  const k = ringScale(),
    dx = (x - innerWidth / 2) / k,
    dy = (y - innerHeight / 2) / k;
  if (Math.hypot(dx, dy) <= FAN) select(pickRadial(r.items, r, dx, dy), true);
  else if (r.mouse) select({ sel: -1, sub: -1 }, true);
}
// Érintés: a koppintott cikk azonnal választ, a művelet nélküli (Kábel) a
// legyezőjét nyitja; középen vagy a gyűrűn kívül bezár. A külső gyűrű csak a
// már látható legyezőn választ.
export function radialTap(x, y) {
  const r = G.radial;
  if (!r) return;
  const k = ringScale(),
    dx = (x - innerWidth / 2) / k,
    dy = (y - innerHeight / 2) / k,
    len = Math.hypot(dx, dy);
  if (len < INNER || len > FAN) return closeRadial();
  if (len >= OUTER) {
    const kid = r.sel < 0 ? -1 : fanAt(r.items, r.sel, Math.atan2(dx, -dy));
    if (kid < 0) return closeRadial();
    select({ sel: r.sel, sub: kid }, true);
    return chooseRadial();
  }
  const sel = sectorAt(dx, dy, r.items.length),
    item = r.items[sel],
    again = r.sel == sel && r.sub < 0;
  select({ sel, sub: -1 }, true);
  // a legyezős cikk első koppintásra kinyílik, másodikra működik
  if (item.off || !item.children?.length || (again && item.action))
    chooseRadial();
}
// Billentyű a nyitott gyűrűnél: WASD léptet, E választ, Esc bezár.
export function radialKey(k) {
  const r = G.radial;
  if (!r) return;
  if (k == "e") return chooseRadial();
  if (k == "escape") return closeRadial();
  if (DIRS[k]) select(stepRadial(r.items, r, k), false);
}

const el = (name, attrs = {}) => {
  const e = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const polar = (a, r) => [Math.sin(a) * r, -Math.cos(a) * r];
function arcPath(a0, a1, inner, outer) {
  const big = a1 - a0 > Math.PI ? 1 : 0,
    [x0, y0] = polar(a0, outer),
    [x1, y1] = polar(a1, outer),
    [x2, y2] = polar(a1, inner),
    [x3, y3] = polar(a0, inner);
  return `M${x0} ${y0}A${outer} ${outer} 0 ${big} 1 ${x1} ${y1}L${x2} ${y2}A${inner} ${inner} 0 ${big} 0 ${x3} ${y3}Z`;
}
function sectorPath(i, n) {
  if (n == 1)
    return `M0 ${-OUTER}A${OUTER} ${OUTER} 0 1 1 0 ${OUTER}A${OUTER} ${OUTER} 0 1 1 0 ${-OUTER}M0 ${-INNER}A${INNER} ${INNER} 0 1 0 0 ${INNER}A${INNER} ${INNER} 0 1 0 0 ${-INNER}Z`;
  const half = Math.PI / n,
    a = 2 * half * i;
  return arcPath(a - half, a + half, INNER, OUTER);
}
// Egy cikk: alak, rajz, felirat. Az állandó rajz innerHTML, a felirat textContent.
function drawSector(item, cls, d, [cx, cy]) {
  const g = el("g", {
    class: cls + (item.off ? " off" : ""),
    "data-id": item.id,
  });
  g.append(el("path", { d }));
  if (typeof item.icon == "object") {
    const icon = el("g", {
      transform: `translate(${cx - 16} ${cy - 24}) scale(0.667)`,
    });
    icon.innerHTML = itemIcon(item.icon); // állandó rajz, felhasználói adat nincs
    g.append(icon);
  } else {
    const glyph = el("text", { x: cx, y: cy - 6, class: "glyph" });
    glyph.textContent = GLYPH[item.icon] || "•";
    g.append(glyph);
  }
  const label = el("text", { x: cx, y: cy + 22, class: "label" });
  label.textContent = item.label;
  g.append(label);
  return g;
}
// A közép magyarázata legfeljebb kb. 16 karakteres sorokra tördelve.
export function wrapText(text, max = 16) {
  const lines = [];
  for (const word of text.split(" ")) {
    const last = lines.at(-1);
    if (last != null && (last + " " + word).length <= max)
      lines[lines.length - 1] = last + " " + word;
    else lines.push(word);
  }
  return lines;
}
function placeDot() {
  const r = G.radial;
  if (!dot || !r) return;
  dot.setAttribute("cx", r.vx);
  dot.setAttribute("cy", r.vy);
  dot.setAttribute(
    "visibility",
    G.mode == 1 && !G.touch ? "visible" : "hidden",
  );
}
// A gyűrű (újra)rajzolása DOM API-val.
export function drawRadial() {
  if (!layer) return;
  const r = G.radial;
  ring.replaceChildren();
  layer.hidden = !r;
  if (!r) return;
  const n = r.items.length,
    root = el("g", {
      transform: `translate(${innerWidth / 2} ${innerHeight / 2}) scale(${ringScale()})`,
    });
  r.items.forEach((item, i) =>
    root.append(
      drawSector(
        item,
        "sector" + (i == r.sel ? (r.sub < 0 ? " selected" : " open") : ""),
        sectorPath(i, n),
        polar((2 * Math.PI * i) / n, (OUTER + INNER) / 2),
      ),
    ),
  );
  (r.items[r.sel]?.children || []).forEach((item, i) => {
    const a = fanAngle(r.items, r.sel, i);
    root.append(
      drawSector(
        item,
        "fan" + (i == r.sub ? " selected" : ""),
        arcPath(a - FAN_STEP / 2, a + FAN_STEP / 2, OUTER + 4, FAN),
        polar(a, (OUTER + 4 + FAN) / 2),
      ),
    );
  });
  const chosen = chosenOf(r),
    lines = wrapText(
      chosen
        ? chosen.off || chosen.sub || ""
        : G.touch
          ? "koppints"
          : "egér vagy WASD",
    ),
    title = el("text", { x: 0, y: -8, class: "center" });
  title.textContent = chosen ? chosen.name || chosen.label : "Gyorsmenü";
  root.append(el("circle", { r: INNER - 4, class: "hub" }), title);
  lines.forEach((line, i) => {
    const t = el("text", {
      x: 0,
      y: 9 + i * 13,
      class: "center-sub" + (chosen?.off ? " why" : ""),
    });
    t.textContent = line;
    root.append(t);
  });
  dot = el("circle", { r: 5, class: "dot" });
  root.append(dot);
  placeDot();
  ring.append(root);
}

export function setupRadial() {
  layer = document.createElement("div");
  layer.id = "radial";
  layer.hidden = true;
  layer.setAttribute("aria-label", "Gyorsmenü");
  ring = el("svg");
  layer.append(ring);
  document.body.append(layer);
  window.addEventListener("mousemove", (e) => {
    if (!G.radial || G.touch) return;
    if (G.mode == 1) radialMove(e.movementX || 0, e.movementY || 0);
    else radialPoint(e.clientX, e.clientY);
  });
  // A nyitott gyűrű elnyeli a kattintást (a játék ne kapja meg): bal gomb
  // választ, más gomb bezár.
  const swallow = (e) => {
    if (G.radial || performance.now() < swallowUntil) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return true;
    }
    return false;
  };
  window.addEventListener(
    "pointerdown",
    (e) => {
      const open = !!G.radial;
      if (!swallow(e) || !open) return;
      if (G.touch) radialTap(e.clientX, e.clientY);
      else if (e.button === 0) chooseRadial();
      else closeRadial();
    },
    true,
  );
  for (const type of ["mousedown", "mouseup", "click"])
    window.addEventListener(type, swallow, true);
  window.addEventListener("resize", () => G.radial && drawRadial());
}
