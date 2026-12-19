// A 3D tálca kirendezése: mellékhatás nélkül, a hívó adja az állapotot.
// x jobbra (bal kábel ≈ −1, jobb ≈ +1), y fel, z a néző felé.
import { fiberColor, paszmaColor } from "./traydraw.js";

const CABLE_X = 1,
  CABLE_R = 0.12,
  TUBE_FROM = 0.95,
  TUBE_TO = 0.75,
  FIBER_X = 0.62,
  ROW = 0.5, // pászmasor-távolság
  FIBER_DY = 0.03,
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
  const out = { cables: [], ends: [], ports: [], tubes: [], links: [] };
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
    const ps = [...groups.keys()].sort((a, b) => a - b);
    ps.forEach((p, row) => {
      const y = -row * ROW,
        isCol = col.has(`${side}-P${p}`),
        from = [sx * TUBE_FROM, y, 0],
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
          pos.set(f, to);
          return;
        }
        // legyező: a szálak a cső végétől kifelé, állandó y-közzel
        const fy = y + ((fs.length - 1) / 2 - i) * FIBER_DY,
          fx = sx * FIBER_X;
        const e = {
          id: f,
          side,
          p,
          x: fx,
          y: fy,
          z: 0,
          color: fiberColor(f),
          state: cutSet.has(f) ? "cut" : touched.has(f) ? "bound" : "free",
          chosen: f === chosen,
        };
        out.ends.push(e);
        pos.set(f, [e.x, e.y, e.z]);
      });
    });
  });

  // osztók: szintenként oszlop, egymás alatt
  const cursor = {};
  for (const s of splitters) {
    const lv = s.level == 2 ? 2 : 1,
      x = LEVEL_X[lv],
      y0 = cursor[lv] ?? 0;
    const add = (id, kind, px, py) => {
      out.ports.push({ id, side: 2, splitter: s.id, kind, x: px, y: py, z: 0 });
      pos.set(id, [px, py, 0]);
    };
    const h = (s.size - 1) * PORT_DY;
    add(s.id, "in", x, y0 - h / 2);
    for (let j = 1; j <= s.size; j++)
      add(`${s.id}·${j}`, "out", x + PORT_DX, y0 - (j - 1) * PORT_DY);
    cursor[lv] = y0 - h - SPL_GAP;
  }

  links.forEach((l, index) => {
    if (l[1] == "CUT") return;
    const a = pos.get(l[0]),
      b = pos.get(l[1]);
    if (!a || !b) return;
    const d = (b[0] - a[0]) / 3;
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
