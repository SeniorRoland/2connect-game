// A 3D tálca kirendezése: mellékhatás nélkül, a hívó adja az állapotot.
// x jobbra (bal kábel ≈ −1, jobb ≈ +1), y fel, z a néző felé.
// A kirendezés függőlegesen y = 0 körül középre áll.
import { fiberColor, paszmaColor } from "./traydraw.js";

const CABLE_X = 1, // a blankolt köpeny vége
  CABLE_R = 0.12,
  CABLE_LEN = 0.5, // a köpeny kifelé ennyi
  TUBE_TO = 0.75,
  ROW = 0.5, // pászmasor-távolság
  FIBER_LEN = 0.36, // a szálak kivezetése a cső végétől befelé
  FIBER_DY = 0.034, // a párhuzamos szálak köze
  LEVEL_X = { 1: -0.2, 2: 0.3 },
  PORT_DX = 0.12,
  PORT_DY = 0.07,
  SPL_GAP = 0.12,
  // kétszintű osztónál ennyi hely kell: szálvég | 1. szint | 2. szint | szálvég
  GAP_END = 0.22,
  GAP_LV = 0.3,
  // a kötés ennyire kerüli az osztót (függőlegesen / vízszintesen)
  AVOID_DY = 0.05,
  // az osztó felirata a doboz fölött (0,06-ig); a néző felé emelt kötés a
  // felülről néző kamerán lejjebb látszik, ezért fölötte bővebb a ráhagyás
  LABEL_DY = 0.11,
  AVOID_DX = 0.04,
  LANE = 0.03; // az ugyanazt az osztót kerülő kötések sávköze

const FIBER_RE = /^K(\d+)·P(\d+)·Sz(\d+)$/;

export function trayLayout({
  left,
  right,
  splitters = [],
  links = [],
  collapsed = [],
  chosen = "",
}) {
  const out = {
    cables: [],
    ends: [],
    ports: [],
    tubes: [],
    links: [],
    splitters: [],
  };
  const pos = new Map(); // azonosító → [x,y,z] a kötések végpontja
  const col = new Set(collapsed);
  const touched = new Set(),
    cutSet = new Set();
  for (const l of links) {
    if (l[1] == "CUT") cutSet.add(l[0]);
    else {
      touched.add(l[0]);
      touched.add(l[1]);
    }
  }

  // a két kábel közti hely: kétszintű osztónál automatikusan nő
  const has2 = splitters.some((s) => s.level == 2),
    baseHalf = TUBE_TO - FIBER_LEN,
    half = has2 ? Math.max(baseHalf, GAP_END + PORT_DX + GAP_LV / 2) : baseHalf,
    shift = half - baseHalf;
  const levelX = has2
    ? { 1: -half + GAP_END, 2: -half + GAP_END + PORT_DX + GAP_LV }
    : LEVEL_X;

  [left, right].forEach((cable, side) => {
    if (!cable) return;
    const sx = side ? 1 : -1;
    out.cables.push({
      side,
      id: cable.id,
      x: sx * (CABLE_X + shift),
      y: 0,
      z: 0,
      radius: CABLE_R,
      length: CABLE_LEN,
    });
    // pászmák csoportosítása a szálazonosítóból, sorrendben
    const groups = new Map();
    for (const f of cable.fibers) {
      const m = FIBER_RE.exec(f);
      if (!m) continue;
      const p = +m[2];
      if (!groups.has(p)) groups.set(p, []);
      groups.get(p).push(f);
    }
    const ps = [...groups.keys()].sort((a, b) => a - b),
      mid = (ps.length - 1) / 2;
    ps.forEach((p, row) => {
      const k = mid - row,
        y = k * ROW,
        // a cső a köpeny keresztmetszetén belül indul
        yIn = mid ? (k / mid) * CABLE_R * 0.7 : 0,
        isCol = col.has(`${side}-P${p}`),
        from = [sx * (CABLE_X + shift), yIn, 0],
        to = [sx * (TUBE_TO + shift), y, 0];
      out.tubes.push({
        side,
        p,
        color: paszmaColor(p),
        from,
        to,
        collapsed: isCol,
      });
      const fs = groups.get(p);
      fs.forEach((f, i) => {
        if (isCol) {
          pos.set(f, [...to]);
          return;
        }
        // párhuzamos kivezetés a cső végétől befelé, egymás alatt
        const e = {
          id: f,
          side,
          p,
          x: sx * half,
          y: y + ((fs.length - 1) / 2 - i) * FIBER_DY,
          z: 0,
          root: [...to],
          color: fiberColor(f),
          state: cutSet.has(f) ? "cut" : touched.has(f) ? "bound" : "free",
          chosen: f === chosen,
        };
        out.ends.push(e);
        pos.set(f, [e.x, e.y, e.z]);
      });
    });
  });

  // osztók: szintenként oszlop. A bemenet a kiinduló szál (2. szintnél az
  // 1. szintű osztókimenet) magasságában áll; ha két osztó ütközne, a lejjebb
  // kívánkozó lejjebb csúszik. Forrás nélkül az oszlop középre áll.
  const byLevel = { 1: [], 2: [] };
  for (const s of splitters) byLevel[s.level == 2 ? 2 : 1].push(s);
  const srcY = (id) => {
    const l = links.find((k) => k[1] == id && k[1] != "CUT");
    return l && pos.has(l[0]) ? pos.get(l[0])[1] : null;
  };
  for (const lv of [1, 2]) {
    const x = levelX[lv];
    if (!byLevel[lv].length) continue;
    const list = byLevel[lv].map((s) => ({
      s,
      h: (s.size - 1) * PORT_DY,
      want: srcY(s.id),
    }));
    const tops = new Map();
    if (list.every((it) => it.want == null)) {
      const total =
        list.reduce((a, it) => a + it.h, 0) + SPL_GAP * (list.length - 1);
      let y0 = total / 2;
      for (const it of list) {
        tops.set(it, y0);
        y0 -= it.h + SPL_GAP;
      }
    } else {
      // felülről lefelé: a kívánt hely, de legfeljebb az előző alá
      let floor = Infinity;
      for (const it of [...list].sort(
        (a, b) => (b.want ?? 0) - (a.want ?? 0),
      )) {
        const y0 = Math.min((it.want ?? 0) + it.h / 2, floor);
        tops.set(it, y0);
        floor = y0 - it.h - SPL_GAP;
      }
    }
    list.forEach((it) => {
      const s = it.s,
        h = it.h,
        y0 = tops.get(it);
      const add = (id, kind, px, py) => {
        out.ports.push({
          id,
          side: 2,
          splitter: s.id,
          kind,
          chosen: id === chosen,
          x: px,
          y: py,
          z: 0,
        });
        pos.set(id, [px, py, 0]);
      };
      out.splitters.push({
        id: s.id,
        label: `${s.tech || "PLC"} 1:${s.size}`,
        size: s.size,
        x0: x + 0.025,
        x1: x + PORT_DX - 0.025,
        top: y0 + PORT_DY / 2,
        bottom: y0 - h - PORT_DY / 2,
      });
      add(s.id, "in", x, y0 - h / 2);
      for (let j = 1; j <= s.size; j++)
        add(`${s.id}·${j}`, "out", x + PORT_DX, y0 - (j - 1) * PORT_DY);
    });
  }

  const lanes = new Map(); // osztó és oldal → az ott kerülő szakaszok
  links.forEach((l, index) => {
    if (l[1] == "CUT") return;
    const pa = pos.get(l[0]),
      pb = pos.get(l[1]);
    if (!pa || !pb) return;
    const a = [...pa],
      b = [...pb],
      d = (b[0] - a[0]) / 3;
    out.links.push({
      index,
      a,
      b,
      via: avoid(a, b, l, out.splitters, lanes),
      color: FIBER_RE.test(l[0]) ? fiberColor(l[0]) : fiberColor(l[1]),
      // a 2D vonalhoz hasonlóan a két végpont színe közti átmenet (a → b)
      colors: [fiberColor(l[0]), fiberColor(l[1])],
      ctrl: [
        [a[0] + d, a[1], a[2]],
        [b[0] - d, b[1], b[2]],
      ],
    });
  });
  laneUp(lanes);
  return out;
}

// Kerülőpontok, hogy a kötés ne menjen át osztón. A kötés vízszintes
// érintőjű ívként fut; ha egy útjába eső (nem a saját végpontjához tartozó)
// osztó magasságát metszené, az osztó fölött vagy alatt vízszintesen elhalad.
const smooth = (t) => t * t * (3 - 2 * t);
function avoid(a, b, link, boxes, lanes = new Map()) {
  const flip = a[0] > b[0],
    p = flip ? b : a,
    q = flip ? a : b,
    own = (id, s) => id == s.id || id.startsWith(s.id + "·");
  const obs = boxes
    .filter((s) => !own(link[0], s) && !own(link[1], s))
    .map((s) => ({
      id: s.id,
      x0: s.x0 - PORT_DX / 2 - AVOID_DX,
      x1: s.x1 + PORT_DX / 2 + AVOID_DX,
      top: s.top + AVOID_DY + LABEL_DY,
      bottom: s.bottom - AVOID_DY,
    }))
    .filter((o) => o.x1 > p[0] && o.x0 < q[0])
    .sort((u, v) => u.x0 - v.x0);
  const via = [];
  let cur = p;
  for (const o of obs) {
    const yAt = (x) => {
      const t = Math.min(1, Math.max(0, (x - cur[0]) / (q[0] - cur[0] || 1)));
      return cur[1] + (q[1] - cur[1]) * smooth(t);
    };
    const ys = [0, 0.25, 0.5, 0.75, 1].map((k) =>
      yAt(o.x0 + (o.x1 - o.x0) * k),
    );
    if (Math.min(...ys) > o.top || Math.max(...ys) < o.bottom) continue;
    // a közelebbi oldalon kerül; a sávot a végén osztjuk ki (laneUp)
    const mid = yAt((o.x0 + o.x1) / 2),
      below = mid - o.bottom < o.top - mid,
      key = o.id + (below ? ":le" : ":fel"),
      y = below ? o.bottom : o.top;
    const w1 = [Math.max(o.x0, cur[0] + 0.02), y, 0],
      w2 = [Math.min(o.x1, q[0] - 0.02), y, 0];
    if (!lanes.has(key)) lanes.set(key, []);
    lanes.get(key).push({ pts: [w1, w2], from: cur[1], below });
    via.push(w1, w2);
    cur = w2;
  }
  return flip ? via.reverse() : via;
}
// Sávkiosztás osztónként és oldalanként: az osztóhoz legközelebbi sávot az a
// kötés kapja, amelyik az osztóhoz legközelebbről érkezik, így az ívek nem
// keresztezik egymást (felül a legmagasabbról érkező fut legkívül).
function laneUp(lanes) {
  for (const list of lanes.values()) {
    list.sort((p, q) => (p.below ? q.from - p.from : p.from - q.from));
    list.forEach((it, k) => {
      const dy = (it.below ? -1 : 1) * k * LANE;
      for (const w of it.pts) w[1] += dy;
    });
  }
}

// A kirendezés befoglaló téglalapja (x–y síkban) a kamera beállításához.
export function layoutBounds(l) {
  const b = {
    minX: Infinity,
    maxX: -Infinity,
    minY: Infinity,
    maxY: -Infinity,
  };
  const add = (x, y) => {
    if (x < b.minX) b.minX = x;
    if (x > b.maxX) b.maxX = x;
    if (y < b.minY) b.minY = y;
    if (y > b.maxY) b.maxY = y;
  };
  for (const c of l.cables) {
    const sx = c.side ? 1 : -1;
    add(c.x, c.y + c.radius);
    add(c.x + sx * c.length, c.y - c.radius);
  }
  for (const t of l.tubes) {
    add(t.from[0], t.from[1]);
    add(t.to[0], t.to[1]);
  }
  for (const e of l.ends) add(e.x, e.y);
  // a kerülő kötések is férjenek a képbe
  for (const k of l.links) for (const p of k.via || []) add(p[0], p[1]);
  for (const p of l.ports) add(p.x, p.y);
  if (b.minX > b.maxX) return { minX: -1, maxX: 1, minY: -0.5, maxY: 0.5 };
  return b;
}
