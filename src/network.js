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
const apartmentCount = (n) => (n.t == "H" ? n.apartments || 1 : 1);
const houseFloors = (n) =>
  apartmentCount(n) > 1 ? Math.ceil(apartmentCount(n) / 2) : 1;
const houseLabel = (n) =>
  n.id + (n.t == "H" ? " (" + apartmentCount(n) + " lakásos)" : "");
const receivedFibers = (n) =>
  incoming(n)
    .filter((e) => !e.bad)
    .flatMap((e) => fib(e).filter((f) => live.has(f)));
const linkType = (a, b) =>
  b == "CUT"
    ? "Vágott"
    : a.startsWith("D") || b.startsWith("D")
      ? "Csatlakozó"
      : "Átmenő";
const splitterDepth = (n, d, seen = new Set()) => {
  let i = +d.slice(1) - 1;
  if (!d.startsWith("D") || i < 0 || i >= n.sp.length || seen.has(d)) return 0;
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
  let previous = new Map();
  let q = out(node("K")).flatMap(fib);
  function push(next, source, at) {
    if (!previous.has(next)) previous.set(next, { source, at });
    q.push(next);
  }
  while (q.length) {
    let f = q.pop();
    if (live.has(f)) continue;
    live.add(f);
    for (let n of g.nodes) {
      if (n.t != "H" && incoming(n).some((e) => !e.bad && fib(e).includes(f)))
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
                push(signalKey(n, b + "·" + j), f, n.id);
          } else push(b, f, n.id);
        }
      }
    }
  }
  for (let n of g.nodes)
    if (n.t == "H" && receivedFibers(n).length >= apartmentCount(n))
      active.add(n.id);
  awardConnections(previous);
}
function awardConnections(previous) {
  let houses = g.nodes.filter((n) => n.t == "H" && active.has(n.id));
  if (!g.progress) {
    g.progress = { xp: 0, rewarded: houses.map((n) => n.id) };
    return;
  }
  let paths = new Map(),
    usage = new Map(),
    costs = new Map();
  for (let h of houses) {
    let edge = incoming(h).find(
      (e) => !e.bad && fib(e).some((f) => live.has(f)),
    );
    if (!edge) continue;
    let pending = receivedFibers(h),
      seen = new Set(),
      resources = new Set();
    while (pending.length) {
      let f = pending.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      let cable = /^C(\d+)·/.exec(f);
      if (cable) {
        let e = g.edges.find((item) => item.id == +cable[1]);
        if (e) {
          let key = "C" + e.id,
            a = node(e.a),
            b = node(e.b);
          resources.add(key);
          costs.set(
            key,
            Math.hypot(a.x - b.x, a.y - b.y) * [1, 1.3, 1.8, 2.4][e.k],
          );
        }
      }
      let splitter = /^([^/]+)\/(D\d+)·/.exec(f);
      if (splitter) {
        let n = node(splitter[1]),
          key = n.id + "/" + splitter[2];
        resources.add(key);
        costs.set(key, 0.6 + 0.2 * n.sp[+splitter[2].slice(1) - 1]);
      }
      let link = previous.get(f);
      if (link) {
        let key = "box:" + link.at;
        resources.add(key);
        costs.set(key, 0.8);
      }
      if (link) pending.push(link.source);
    }
    paths.set(h.id, resources);
    for (let key of resources) usage.set(key, (usage.get(key) || 0) + 1);
  }
  let awarded = [];
  for (let h of houses) {
    if (g.progress.rewarded.includes(h.id) || !paths.has(h.id)) continue;
    let cost = [...paths.get(h.id)].reduce(
      (sum, key) => sum + costs.get(key) / usage.get(key),
      0,
    );
    let xp = Math.max(1, Math.round(1000 / (1 + cost)));
    g.progress.xp += xp;
    g.progress.rewarded.push(h.id);
    awarded.push(h.id + ": +" + xp + " XP");
  }
  if (awarded.length && typeof say == "function") say(awarded.join(" · "));
}
