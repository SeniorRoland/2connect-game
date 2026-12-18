import { G } from "./state.js";
import { c } from "./state.js";
import { lotFacing, mapHalf, roadHalf, roads, shoulderHalf } from "./town.js";
import { BUILDING_FOOTPRINT, LAYOUT } from "./layout.js";
import { isNewTown, wallSegments } from "./terrain.js";
import { fib, houseLabel, incoming, node } from "./network.js";

export function color(n) {
  return incoming(n).some((e) => e.bad)
    ? "#c73541"
    : G.active.has(n.id)
      ? "#04785d"
      : "#344960";
}
// A térkép méretaránya: az új településen a teljes pálya (±mapHalf) belefér,
// a régi geometriánál a mai képlet marad.
export const mapScale = () =>
  isNewTown()
    ? Math.min(G.W / (2 * mapHalf + 1), (G.H - 160) / (2 * mapHalf))
    : Math.min(G.W / 12, (G.H - 160) / 11);
const TERRACE_FILL = ["#cee2c8", "#bcd6b3", "#a9c99e"];
// A szintek, a támfalak, a rámpák és a díszletházak (az út alatt, ill. fölött).
function terrain(X, Y, s, over) {
  if (!over) {
    for (let t of LAYOUT.terraces) {
      let [x0, y0, x1, y1] = t.rect;
      c.fillStyle = TERRACE_FILL[t.level];
      c.fillRect(X(x0), Y(y0), (x1 - x0) * s, (y1 - y0) * s);
    }
    return;
  }
  c.save();
  c.strokeStyle = "#6f6a62";
  c.lineWidth = 3;
  c.lineCap = "butt";
  for (let [x0, y0, x1, y1] of wallSegments()) {
    c.beginPath();
    c.moveTo(X(x0), Y(y0));
    c.lineTo(X(x1), Y(y1));
    c.stroke();
  }
  c.lineWidth = 2;
  c.strokeStyle = "#5a554e";
  for (let r of LAYOUT.ramps) {
    let [x0, y0, x1, y1] = r.rect;
    if (r.stairs) {
      let alongX = r.axis == "x",
        n = Math.max(2, Math.round(((alongX ? x1 - x0 : y1 - y0) * s) / 6));
      for (let i = 1; i < n; i++) {
        c.beginPath();
        if (alongX) {
          let x = X(x0 + ((x1 - x0) * i) / n);
          c.moveTo(x, Y(y0));
          c.lineTo(x, Y(y1));
        } else {
          let y = Y(y0 + ((y1 - y0) * i) / n);
          c.moveTo(X(x0), y);
          c.lineTo(X(x1), y);
        }
        c.stroke();
      }
    } else {
      // Nyíl a lejtő irányában (a magasabb szinttől az alacsonyabb felé).
      let d = r.to < r.from ? 1 : -1,
        cx = X((x0 + x1) / 2),
        cy = Y((y0 + y1) / 2),
        len = ((r.axis == "x" ? x1 - x0 : y1 - y0) * s) / 2 - 3,
        ux = r.axis == "x" ? d : 0,
        uy = r.axis == "x" ? 0 : d,
        tx = cx + ux * len,
        ty = cy + uy * len,
        w = 5;
      c.beginPath();
      c.moveTo(cx - ux * len, cy - uy * len);
      c.lineTo(tx, ty);
      c.moveTo(tx - ux * w - uy * w, ty - uy * w + ux * w);
      c.lineTo(tx, ty);
      c.lineTo(tx - ux * w + uy * w, ty - uy * w - ux * w);
      c.stroke();
    }
  }
  c.restore();
  // Díszletházak: halvány szürke téglalap felirat nélkül (az előfizetői
  // házat a csomópontok rajza adja).
  let taken = new Set(G.g.nodes.filter((n) => n.t == "H").map((n) => n.lot));
  c.fillStyle = "rgba(120,120,120,0.35)";
  LAYOUT.lots.forEach((lot, i) => {
    if (taken.has(i)) return;
    let [hu, hv] = BUILDING_FOOTPRINT[lot.kind];
    c.save();
    c.translate(X(lot.x), Y(lot.y));
    c.rotate(lotFacing(i));
    c.fillRect(-hu * s, -hv * s, 2 * hu * s, 2 * hv * s);
    c.restore();
  });
}
export function map() {
  c.fillStyle = "#cee2c8";
  c.fillRect(0, 0, G.W, G.H);
  let s = mapScale(),
    X = (x) => G.W / 2 + x * s,
    Y = (y) => G.H / 2 + y * s,
    fresh = isNewTown();
  if (fresh) terrain(X, Y, s, false);
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  for (let [width, color] of [
    [shoulderHalf, "#ded6bf"],
    [roadHalf, "#96a7ad"],
  ]) {
    c.strokeStyle = color;
    c.lineWidth = s * width * 2;
    for (let road of roads()) {
      c.beginPath();
      road.forEach(([x, y], i) =>
        i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y)),
      );
      c.stroke();
    }
  }
  c.restore();
  if (fresh) terrain(X, Y, s, true);
  for (let e of G.g.edges) {
    let a = node(e.a),
      b = node(e.b);
    c.beginPath();
    c.moveTo(X(a.x), Y(a.y));
    c.lineTo(X(b.x), Y(b.y));
    c.strokeStyle = e.bad
      ? "#f12035"
      : fib(e).some((f) => G.live.has(f))
        ? "#00a46e"
        : "#d69a16";
    c.lineWidth = 5;
    c.stroke();
  }
  for (let n of [...G.g.nodes, { ...G.van, id: "Autó" }]) {
    let label = n.t == "H" ? houseLabel(n) : n.id,
      width = Math.max(32, c.measureText(label).width + 10);
    c.fillStyle = n.t ? color(n) : "#93552c";
    c.fillRect(X(n.x) - width / 2, Y(n.y) - 11, width, 22);
    c.fillStyle = "white";
    c.fillText(label, X(n.x), Y(n.y) + 5);
  }
  c.translate(X(G.me.x), Y(G.me.y));
  c.rotate(G.angle);
  c.fillStyle = "#066aff";
  c.beginPath();
  c.moveTo(15, 0);
  c.lineTo(-8, -9);
  c.lineTo(-8, 9);
  c.fill();
  c.resetTransform();
}
