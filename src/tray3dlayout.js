// A 3D tálca kirendezése: mellékhatás nélkül, a hívó adja az állapotot.
// x jobbra (bal kábel ≈ −1, jobb ≈ +1), y fel, z a néző felé.
// A kirendezés függőlegesen y = 0 körül középre áll.
import { fiberColor, paszmaColor } from "./traydraw.js";

const CABLE_X = 1, // a blankolt köpeny vége
  CABLE_R = 0.12,
  CABLE_LEN = 0.5, // a köpeny kifelé ennyi
  TUBE_TO = 0.75,
  ROW = 0.5, // pászmasor-távolság
  FAN_R = 0.22, // a legyező sugara a cső végétől
  FAN_STEP = (10 * Math.PI) / 180, // szálanként 10°
  FAN_Z = 0.015, // váltakozó mélység, hogy a szomszédok jobban elváljanak
  LEVEL_X = { 1: -0.2, 2: 0.3 },
  PORT_DX = 0.12,
  PORT_DY = 0.07,
  SPL_GAP = 0.12;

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

  [left, right].forEach((cable, side) => {
    if (!cable) return;
    const sx = side ? 1 : -1;
    out.cables.push({
      side,
      id: cable.id,
      x: sx * CABLE_X,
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
        from = [sx * CABLE_X, yIn, 0],
        to = [sx * TUBE_TO, y, 0];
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
        // legyező: ív a cső végétől befelé (a tálca közepe felé)
        const a = ((fs.length - 1) / 2 - i) * FAN_STEP;
        const e = {
          id: f,
          side,
          p,
          x: sx * (TUBE_TO - FAN_R * Math.cos(a)),
          y: y + FAN_R * Math.sin(a),
          z: i % 2 ? FAN_Z : -FAN_Z,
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

  // osztók: szintenként oszlop, egymás alatt, az oszlop középre áll
  const byLevel = { 1: [], 2: [] };
  for (const s of splitters) byLevel[s.level == 2 ? 2 : 1].push(s);
  for (const lv of [1, 2]) {
    const list = byLevel[lv],
      x = LEVEL_X[lv];
    if (!list.length) continue;
    const hs = list.map((s) => (s.size - 1) * PORT_DY),
      total = hs.reduce((a, b) => a + b, 0) + SPL_GAP * (list.length - 1);
    let y0 = total / 2;
    list.forEach((s, n) => {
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
      const h = hs[n];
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
      y0 -= h + SPL_GAP;
    });
  }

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
      color: FIBER_RE.test(l[0]) ? fiberColor(l[0]) : fiberColor(l[1]),
      ctrl: [
        [a[0] + d, a[1], a[2]],
        [b[0] - d, b[1], b[2]],
      ],
    });
  });
  return out;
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
  for (const p of l.ports) add(p.x, p.y);
  if (b.minX > b.maxX) return { minX: -1, maxX: 1, minY: -0.5, maxY: 0.5 };
  return b;
}
