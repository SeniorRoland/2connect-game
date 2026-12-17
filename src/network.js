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
const linkType = (a, b) =>
  b == "CUT" ? "Vágott" : a.startsWith("D") || b.startsWith("D") ? "Csatlakozó" : "Átmenő";
const splitterDepth = (n, d, seen = new Set()) => {
  let i = +d.slice(1) - 1;
  if (!d.startsWith("D") || i < 0 || i >= n.sp.length || seen.has(d))
    return 0;
  seen.add(d);
  let source = n.links.find((l) => l[1] == d)?.[0];
  if (!source) return 0;
  if (source.startsWith("C")) return 1;
  if (source.startsWith("D")) {
    let parent = source.split("·")[0];
    let depth = splitterDepth(n, parent, seen);
    return depth ? depth + 1 : 0;
  }
  return 0;
};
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
      for (let [a, b] of n.links) {
        if (b == "CUT") continue;
        if (
          signalKey(n, a) == f &&
          !incoming(n).some((e) => e.bad && a.startsWith("C" + e.id + "·"))
        ) {
          if (b.startsWith("D")) {
            let i = +b.slice(1) - 1;
            if (i >= 0 && i < n.sp.length && splitterDepth(n, b) <= 2)
              for (let j = 1; j <= n.sp[i]; j++)
                q.push(signalKey(n, b + "·" + j));
          } else q.push(b);
        }
      }
    }
  }
}
