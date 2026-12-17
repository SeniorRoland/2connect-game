function color(n) {
  return incoming(n).some((e) => e.bad)
    ? "#c73541"
    : active.has(n.id)
      ? "#04785d"
      : "#344960";
}
function map() {
  c.fillStyle = "#cee2c8";
  c.fillRect(0, 0, W, H);
  let s = Math.min(W / 12, (H - 160) / 11),
    X = (x) => W / 2 + x * s,
    Y = (y) => H / 2 + y * s;
  for (let j of [-3, 0, 3]) {
    c.fillStyle = "#96a7ad";
    c.fillRect(X(j - 0.38), Y(-5), s * 0.76, s * 10);
    c.fillRect(X(-5.4), Y(j - 0.38), s * 10.8, s * 0.76);
  }
  for (let e of g.edges) {
    let a = node(e.a),
      b = node(e.b);
    c.beginPath();
    c.moveTo(X(a.x), Y(a.y));
    c.lineTo(X(b.x), Y(b.y));
    c.strokeStyle = e.bad
      ? "#f12035"
      : fib(e).some((f) => live.has(f))
        ? "#00a46e"
        : "#d69a16";
    c.lineWidth = 5;
    c.stroke();
  }
  for (let n of [...g.nodes, { ...van, id: "Autó" }]) {
    c.fillStyle = n.t ? color(n) : "#93552c";
    c.fillRect(X(n.x) - 16, Y(n.y) - 11, 32, 22);
    c.fillStyle = "white";
    c.fillText(n.id, X(n.x), Y(n.y) + 5);
  }
  c.translate(X(me.x), Y(me.y));
  c.rotate(angle);
  c.fillStyle = "#066aff";
  c.beginPath();
  c.moveTo(15, 0);
  c.lineTo(-8, -9);
  c.lineTo(-8, 9);
  c.fill();
  c.resetTransform();
}
