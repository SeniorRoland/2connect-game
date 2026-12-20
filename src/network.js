import { G } from "./state.js";
import { HUB, isFiber, isSplitter } from "./ids.js";
import { types } from "./state.js";
import { say } from "./runtime.js";

export const node = (id) => G.g.nodes.find((n) => n.id == id),
  incoming = (n) => G.g.edges.filter((e) => e.b == n.id),
  out = (n) => G.g.edges.filter((e) => e.a == n.id),
  fib = (e) =>
    Array.from(
      { length: types[e.k][0] * types[e.k][1] },
      (_, j) =>
        "K" +
        e.id +
        "·P" +
        (1 + Math.floor(j / types[e.k][1])) +
        "·Sz" +
        (1 + (j % types[e.k][1])),
    );
export const signalKey = (n, f) => (isSplitter(f) ? n.id + "/" + f : f);
export const apartmentCount = (n) => (n.t == "H" ? n.apartments || 1 : 1);
export const houseFloors = (n) =>
  apartmentCount(n) > 1 ? Math.ceil(apartmentCount(n) / 2) : 1;
export const houseLabel = (n) =>
  n.id + (n.t == "H" ? " (" + apartmentCount(n) + " lakásos)" : "");
export const receivedFibers = (n) =>
  incoming(n)
    .filter((e) => !e.bad)
    .flatMap((e) => fib(e).filter((f) => G.live.has(f)));
// Lakáselosztó doboz a házon (a bekötéskor kerül rá): a bejövő kábel 1–N.
// szála az 1–N. lakásra fut. Régi, doboz nélküli háznál nincs kiosztás.
export const apartmentFibers = (n) => {
  if (n.t != "H" || !n.box) return [];
  let e = incoming(n)[0];
  return e ? fib(e).slice(0, apartmentCount(n)) : [];
};
// A jelet kapó lakások szálai (szakadt kábelen nincs jel).
export const litApartments = (n) =>
  incoming(n).some((e) => e.bad)
    ? []
    : apartmentFibers(n).filter((f) => G.live.has(f));
// A ház aktiválásába számító élő szálak: dobozos háznál a lakások szálai,
// régi, doboz nélküli háznál bármely élő bejövő szál.
export const houseFibers = (n) =>
  n.box ? litApartments(n) : receivedFibers(n);
export const linkType = (a, b) =>
  b == "CUT"
    ? "Vágott"
    : isSplitter(a) || isSplitter(b)
      ? "Csatlakozó"
      : "Átmenő";
export const splitterDepth = (n, d, seen = new Set()) => {
  let i = +d.slice(1) - 1;
  if (!isSplitter(d) || i < 0 || i >= n.sp.length || seen.has(d)) return 0;
  seen.add(d);
  let source = n.links.find((l) => l[1] == d)?.[0];
  if (!source) return 0;
  if (isFiber(source)) return 1;
  if (isSplitter(source)) {
    let parent = source.split("·")[0];
    let depth = splitterDepth(n, parent, seen);
    return depth ? depth + 1 : 0;
  }
  return 0;
};
export function trace() {
  G.live = new Set();
  G.active = new Set([HUB]);
  let previous = new Map();
  let q = out(node(HUB)).flatMap(fib);
  function push(next, source, at) {
    if (!previous.has(next)) previous.set(next, { source, at });
    q.push(next);
  }
  while (q.length) {
    let f = q.pop();
    if (G.live.has(f)) continue;
    G.live.add(f);
    for (let n of G.g.nodes) {
      if (n.t != "H" && incoming(n).some((e) => !e.bad && fib(e).includes(f)))
        G.active.add(n.id);
      for (let [a, b] of n.links) {
        if (b == "CUT") continue;
        if (
          signalKey(n, a) == f &&
          !incoming(n).some((e) => e.bad && a.startsWith("K" + e.id + "·"))
        ) {
          if (isSplitter(b)) {
            let i = +b.slice(1) - 1;
            if (i >= 0 && i < n.sp.length && splitterDepth(n, b) <= 2)
              for (let j = 1; j <= n.sp[i]; j++)
                push(signalKey(n, b + "·" + j), f, n.id);
          } else push(b, f, n.id);
        }
      }
    }
  }
  for (let n of G.g.nodes)
    if (n.t == "H" && houseFibers(n).length >= apartmentCount(n))
      G.active.add(n.id);
  awardConnections(previous);
}
export function awardConnections(previous) {
  let houses = G.g.nodes.filter((n) => n.t == "H" && G.active.has(n.id));
  if (!G.g.progress) {
    G.g.progress = { xp: 0, rewarded: houses.map((n) => n.id) };
    return;
  }
  let paths = new Map(),
    usage = new Map(),
    costs = new Map();
  for (let h of houses) {
    let edge = incoming(h).find(
      (e) => !e.bad && fib(e).some((f) => G.live.has(f)),
    );
    if (!edge) continue;
    let pending = houseFibers(h),
      seen = new Set(),
      resources = new Set();
    while (pending.length) {
      let f = pending.pop();
      if (seen.has(f)) continue;
      seen.add(f);
      let cable = /^K(\d+)·/.exec(f);
      if (cable) {
        let e = G.g.edges.find((item) => item.id == +cable[1]);
        if (e) {
          let key = "K" + e.id,
            a = node(e.a),
            b = node(e.b);
          resources.add(key);
          costs.set(
            key,
            Math.hypot(a.x - b.x, a.y - b.y) * [1, 1.3, 1.8, 2.4][e.k],
          );
        }
      }
      let splitter = /^([^/]+)\/(S\d+)·/.exec(f);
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
    if (G.g.progress.rewarded.includes(h.id) || !paths.has(h.id)) continue;
    let cost = [...paths.get(h.id)].reduce(
      (sum, key) => sum + costs.get(key) / usage.get(key),
      0,
    );
    let xp = Math.max(1, Math.round(1000 / (1 + cost)));
    G.g.progress.xp += xp;
    G.g.progress.rewarded.push(h.id);
    awarded.push(h.id + ": +" + xp + " XP");
  }
  if (awarded.length && typeof say == "function") say(awarded.join(" · "));
}
