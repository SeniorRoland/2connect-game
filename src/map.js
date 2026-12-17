import { G } from "./state.js";
import { c } from "./state.js";
import { roadHalf, roads, shoulderHalf } from "./town.js";
import { fib, houseLabel, incoming, node } from "./network.js";

export function color(n) {
  return incoming(n).some((e) => e.bad)
    ? "#c73541"
    : G.active.has(n.id)
      ? "#04785d"
      : "#344960";
}
export function map() {
  c.fillStyle = "#cee2c8";
  c.fillRect(0, 0, G.W, G.H);
  let s = Math.min(G.W / 12, (G.H - 160) / 11),
    X = (x) => G.W / 2 + x * s,
    Y = (y) => G.H / 2 + y * s;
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
