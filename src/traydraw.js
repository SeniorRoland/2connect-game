// A szálkötés-tálca rajzsegédei: mellékhatás nélküli színek és görbék.

// Szál- és pászmaszínek a 12 színes szabvány szerint
// (kék, narancs, zöld, barna, palaszürke, fehér, piros, fekete, sárga,
// ibolya, rózsaszín, türkiz).
export const FIBER_COLORS = [
  "#2f7fe0",
  "#f08a24",
  "#3cb44b",
  "#8b5a2b",
  "#8c9aa5",
  "#f2f2f2",
  "#e03c31",
  "#3a3a3a",
  "#f5d327",
  "#9b59d0",
  "#f29bc1",
  "#3fd0d0",
];
const SPLITTER_PORT = "#c9d2d8";

export function fiberColor(id) {
  const m = /·Sz(\d+)$/.exec(id);
  return m ? FIBER_COLORS[(+m[1] - 1) % 12] : SPLITTER_PORT;
}
export const paszmaColor = (p) => FIBER_COLORS[(p - 1) % 12];

const r1 = (v) => Math.round(v * 10) / 10;
// Vízszintes érintőjű köbös görbe a két végpont között.
export function splinePath(x1, y1, x2, y2) {
  const m = r1((x1 + x2) / 2);
  return (
    "M" +
    r1(x1) +
    " " +
    r1(y1) +
    "C" +
    m +
    " " +
    r1(y1) +
    " " +
    m +
    " " +
    r1(y2) +
    " " +
    r1(x2) +
    " " +
    r1(y2)
  );
}
// A két elem (befoglaló téglalap) egymás felé eső szélének közepe, balról
// jobbra rendezve; flip jelzi, ha a második elem van balra.
export function linkEnds(a, b) {
  const flip = a.left + a.right > b.left + b.right,
    [l, r] = flip ? [b, a] : [a, b];
  return {
    x1: l.right,
    y1: (l.top + l.bottom) / 2,
    x2: r.left,
    y2: (r.top + r.bottom) / 2,
    flip,
  };
}
