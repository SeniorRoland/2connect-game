const node = (id) => g.nodes.find((n) => n.id == id),
  incoming = (n) => g.edges.filter((e) => e.b == n.id),
  out = (n) => g.edges.filter((e) => e.a == n.id),
  fib = (e) =>
    Array.from(
      { length: types[e.k][0] * types[e.k][1] },
      (_, j) =>
        "C" +
        e.id +
        "·P" +
        (1 + Math.floor(j / types[e.k][1])) +
        "·Sz" +
        (1 + (j % types[e.k][1])),
    );
const signalKey = (n, f) => (f.startsWith("D") ? n.id + "/" + f : f);
function trace() {
  live = new Set();
  active = new Set(["K"]);
  let q = out(node("K")).flatMap(fib);
  while (q.length) {
    let f = q.pop();
    if (live.has(f)) continue;
    live.add(f);
    for (let n of g.nodes) {
      if (incoming(n).some((e) => !e.bad && fib(e).includes(f)))
        active.add(n.id);
      for (let [a, b] of n.links)
        if (
          signalKey(n, a) == f &&
          !incoming(n).some((e) => e.bad && a.startsWith("C" + e.id + "·"))
        ) {
          if (b.startsWith("D")) {
            let i = +b.slice(1) - 1;
            for (let j = 1; j <= n.sp[i]; j++)
              q.push(signalKey(n, b + "·" + j));
          } else q.push(b);
        }
    }
  }
}
