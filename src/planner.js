// Referenciaterv: jó, de nem bizonyítottan optimális bekötési terv a pálya
// összes házához. Költsége az XP-képlettel azonos (network.js
// awardConnections): kábel hossz × típussúly, doboz 0,8, osztó 0,6 + 0,2 ×
// kimenetszám. Tiszta logika (DOM nélkül), a G.g-t nem módosítja.
import { HUB } from "./ids.js";
import { types, sizes } from "./state.js";
import { apartmentCount, fib } from "./network.js";

export const WEIGHT = [1, 1.3, 1.8, 2.4];
const BOX = 0.8,
  MAX_FIBERS = 24,
  splitterCost = (size) => 0.6 + 0.2 * size,
  capacity = (k) => types[k][0] * types[k][1],
  dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
  isDist = (n) => n.t == "O" || n.t == "A",
  // engedett élek: KO OO OA AO AA OH AH (equipment.js)
  allowed = (from, to) =>
    from.t == "K" ? to.t == "O" : isDist(from) && to.t != "K";

// A legkisebb kábeltípus, amelyben legalább `fibers` szál van (-1: nincs ilyen).
export function cableFor(fibers) {
  for (let k = 0; k < types.length; k++) if (capacity(k) >= fibers) return k;
  return -1;
}
const smallest = (m) => sizes.find((s) => s >= m);
// Osztókonfiguráció m kimenethez egy dobozban, legfeljebb két szinten.
// Elemei: { size, level, parent, share }; a 2. szintű osztó `parent`-je az
// 1. szintű osztó kimenetének sorszáma, `share` a rajta ellátott kimenetek
// száma. Az 1 részesedésű 1. szintű kimenet közvetlenül megy tovább.
export function fanout(m) {
  if (m <= 1) return [];
  if (m <= 8) return [{ size: smallest(m), level: 1, parent: null, share: m }];
  const max = sizes[sizes.length - 1],
    first = sizes.find((s) => s * max >= m),
    out = [{ size: first, level: 1, parent: null, share: m }];
  let rest = m;
  for (let port = 1; port <= first && rest > 0; port++) {
    const share = Math.min(max, rest);
    rest -= share;
    if (share > 1)
      out.push({ size: smallest(share), level: 2, parent: port, share });
  }
  return out;
}
const fanoutCost = (m) =>
  fanout(m).reduce((sum, s) => sum + splitterCost(s.size), 0);
// A kimenő szálak (R) elosztása f bejövő szál között: egyenletes csoportok.
function groups(R, f) {
  const base = Math.floor(R / f),
    extra = R % f;
  return Array.from({ length: f }, (_, i) => base + (i < extra ? 1 : 0));
}
const splitCost = (R, f) =>
  groups(R, f).reduce((sum, m) => sum + fanoutCost(m), 0);

// A fa (parent: id → szülő id) kiértékelése alulról felfelé: minden pontra a
// bejövő szálszám, a kábeltípus, az osztók és a teljes költség.
function evaluate(byId, parent) {
  const children = new Map();
  for (const [id, p] of parent) {
    if (!children.has(p)) children.set(p, []);
    children.get(p).push(id);
  }
  const need = new Map(),
    kind = new Map(),
    split = new Map();
  let cost = 0;
  function visit(id) {
    const n = byId.get(id),
      kids = children.get(id) || [];
    for (const c of kids) visit(c);
    if (id == HUB) return;
    const length = dist(byId.get(parent.get(id)), n);
    if (n.t == "H") {
      const apartments = apartmentCount(n),
        k = cableFor(Math.min(apartments, MAX_FIBERS));
      need.set(id, apartments);
      kind.set(id, k);
      cost += length * WEIGHT[k];
      return;
    }
    const R = kids.reduce((sum, c) => sum + need.get(c), 0);
    let best = null;
    for (const d of [1, 2, 4, 8, 16, 32, 64]) {
      const f = Math.ceil(R / d);
      if (f > MAX_FIBERS || f < 1 || (best && best.f == f)) continue;
      const k = cableFor(f),
        c = length * WEIGHT[k] + splitCost(R, f);
      if (!best || c < best.c - 1e-12) best = { f, k, c };
    }
    need.set(id, best.f);
    kind.set(id, best.k);
    split.set(
      id,
      groups(R, best.f).flatMap((m) => fanout(m)),
    );
    cost += best.c + BOX;
  }
  visit(HUB);
  return { cost, need, kind, split, children };
}

// A fa (parent) tervvé alakítva: élek DFS-sorrendben, a gyerekek sorrendje
// a buildPlan-ben is ugyanez.
function toPlan(byId, parent) {
  const { cost, need, kind, split, children } = evaluate(byId, parent),
    edges = [],
    splitters = {},
    boxes = [];
  (function walk(id) {
    const kids = children.get(id) || [];
    if (id != HUB && kids.length) {
      boxes.push(id);
      const list = split.get(id);
      if (list.length)
        splitters[id] = list.map(({ size, level }) => ({ size, level }));
    }
    for (const c of kids) {
      edges.push({ a: id, b: c, k: kind.get(c), fibers: need.get(c) });
      walk(c);
    }
  })(HUB);
  const all = Object.values(splitters).flat(),
    totals = {
      cables: [0, 1, 2, 3].map((k) => edges.filter((e) => e.k == k).length),
      boxes: boxes.length,
      split: sizes.map((s) => all.filter((x) => x.size == s).length),
    };
  return { edges, splitters, boxes, totals, cost };
}

// A terv költsége a pálya pontjainak helyzetével, az XP-képlet szerint.
export function planCost(g, plan) {
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  return (
    plan.edges.reduce(
      (sum, e) => sum + dist(byId.get(e.a), byId.get(e.b)) * WEIGHT[e.k],
      0,
    ) +
    plan.boxes.length * BOX +
    Object.values(plan.splitters)
      .flat()
      .reduce((sum, s) => sum + splitterCost(s.size), 0)
  );
}

const subtree = (parent, root) => {
  const out = new Set([root]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [id, p] of parent)
      if (!out.has(id) && out.has(p)) out.add(id), (grew = true);
  }
  return out;
};
// A gyerek nélküli oszlopok és aknák elhagyása.
function prune(byId, parent) {
  let again = true;
  while (again) {
    again = false;
    const used = new Set(parent.values());
    for (const id of [...parent.keys()])
      if (isDist(byId.get(id)) && !used.has(id))
        parent.delete(id), (again = true);
  }
}
// A még nem a fában levő pont csatolása a legközelebbi engedett fa-csúcshoz;
// ha nincs ilyen (csak a KP van a fában, a pont akna), a KP-hoz legközelebbi
// olyan oszlopon át, amely a pontot is legolcsóbban éri el.
function attach(byId, parent, id) {
  const n = byId.get(id),
    tree = [HUB, ...parent.keys()].map((t) => byId.get(t));
  let best = null;
  for (const u of tree)
    if (u.id != id && allowed(u, n) && (!best || dist(u, n) < dist(best, n)))
      best = u;
  if (best) return parent.set(id, best.id);
  const hub = byId.get(HUB);
  let via = null;
  for (const o of byId.values())
    if (o.t == "O" && !parent.has(o.id)) {
      const c = dist(hub, o) + dist(o, n);
      if (!via || c < via.c) via = { o, c };
    }
  parent.set(via.o.id, HUB);
  parent.set(id, via.o.id);
}

export function planReference(g) {
  const byId = new Map(g.nodes.map((n) => [n.id, n])),
    dists = g.nodes.filter(isDist),
    homes = g.nodes.filter((n) => n.t == "H"),
    parent = new Map();
  if (!homes.length || !dists.length || !byId.has(HUB))
    return toPlan(byId, parent);
  const nearest = (h, count) =>
    [...dists].sort((a, b) => dist(a, h) - dist(b, h)).slice(0, count);
  // 1. bekötési pontok, 2. gerinc a KP-tól (mohó, legközelebbi fa-csúcs)
  const terminals = new Set(homes.map((h) => nearest(h, 1)[0].id));
  const pending = new Set(terminals);
  while (pending.size) {
    let best = null;
    const tree = [HUB, ...parent.keys()].map((t) => byId.get(t));
    for (const t of pending) {
      const n = byId.get(t);
      for (const u of tree)
        if (allowed(u, n) && (!best || dist(u, n) < best.d))
          best = { t, u: u.id, d: dist(u, n) };
    }
    if (best) {
      parent.set(best.t, best.u);
      pending.delete(best.t);
    } else {
      const t = pending.values().next().value;
      attach(byId, parent, t);
      for (const id of parent.keys()) pending.delete(id);
    }
  }
  for (const h of homes) parent.set(h.id, nearest(h, 1)[0].id);
  // 3. helyi javítás: ház átkötése, pont átültetése, ha csökken a költség
  const started = performance.now(),
    cost = (p) => evaluate(byId, p).cost;
  let current = cost(parent);
  const tryMove = (change) => {
    const next = new Map(parent);
    if (change(next) === false) return;
    prune(byId, next);
    const c = cost(next);
    if (c < current - 1e-9) {
      parent.clear();
      for (const [k, v] of next) parent.set(k, v);
      current = c;
    }
  };
  for (let round = 0; round < 3 && performance.now() - started < 60; round++) {
    for (const h of homes)
      for (const d of nearest(h, 4))
        if (parent.get(h.id) != d.id)
          tryMove((next) => {
            if (!next.has(d.id)) attach(byId, next, d.id);
            next.set(h.id, d.id);
          });
    for (const id of [...parent.keys()]) {
      const n = byId.get(id);
      if (!isDist(n) || !parent.has(id)) continue;
      const below = subtree(parent, id);
      for (const u of [HUB, ...parent.keys()])
        if (u != parent.get(id) && !below.has(u) && allowed(byId.get(u), n))
          tryMove((next) => {
            // a korábbi lépés elhagyhatta a jelölt szülőt
            if (u != HUB && !next.has(u)) return false;
            next.set(id, u);
          });
    }
  }
  return toPlan(byId, parent);
}

// A terv megépítése a pálya mélymásolatán: kábelek, dobozok, osztók és
// szálkötések, ahogyan a játékos építené. Az eredeti `g` érintetlen marad.
export function buildPlan(g, plan) {
  const g2 = structuredClone(g),
    byId = new Map(g2.nodes.map((n) => [n.id, n]));
  g2.edges = [];
  g2.serial = 0;
  g2.boxSerial = 0;
  for (const n of g2.nodes) {
    Object.assign(n, { links: [], sp: [], splitters: [], box: false });
    delete n.boxType;
    delete n.boxId;
  }
  const edgeTo = new Map();
  for (const { a, b, k } of plan.edges) {
    const e = { a, b, id: ++g2.serial, k };
    g2.edges.push(e);
    edgeTo.set(b, e);
  }
  const box = (n, type) =>
    Object.assign(n, {
      box: true,
      boxType: type,
      boxId: "P" + ++g2.boxSerial,
    });
  for (const id of plan.boxes) box(byId.get(id), "Kötődoboz");
  for (const n of g2.nodes)
    if (n.t == "H" && edgeTo.has(n.id)) box(n, "Lakáselosztó");
  for (const id of plan.boxes) {
    const n = byId.get(id),
      incoming = edgeTo.get(id),
      fibersIn = plan.edges.find((e) => e.b == id).fibers,
      inputs = fib(incoming).slice(0, fibersIn),
      outputs = plan.edges
        .filter((e) => e.a == id)
        .flatMap((e) => fib(edgeTo.get(e.b)).slice(0, e.fibers)),
      addSplitter = (size) => {
        n.sp.push(size);
        const sid = "S" + n.sp.length;
        n.splitters[n.sp.length - 1] = { id: sid, tech: "PLC", size };
        return sid;
      };
    let next = 0;
    groups(outputs.length, fibersIn).forEach((m, i) => {
      const source = inputs[i],
        mine = outputs.slice(next, next + m);
      next += m;
      if (m == 1) return n.links.push([source, mine[0], "Átmenő"]);
      const list = fanout(m),
        top = addSplitter(list[0].size);
      n.links.push([source, top, "Csatlakozó"]);
      let used = 0;
      for (let port = 1; port <= list[0].size && used < m; port++) {
        const sub = list.find((s) => s.level == 2 && s.parent == port);
        if (!sub) {
          n.links.push([top + "·" + port, mine[used++], "Csatlakozó"]);
          continue;
        }
        const sid = addSplitter(sub.size);
        n.links.push([top + "·" + port, sid, "Csatlakozó"]);
        for (let j = 1; j <= sub.share; j++)
          n.links.push([sid + "·" + j, mine[used++], "Csatlakozó"]);
      }
    });
  }
  return g2;
}

// Betöltéskor: a terv nélküli (régi) mentés referenciatervet kap; a készlet,
// a nehézség és a győzelem jelzése érintetlen marad.
export function ensurePlan(g) {
  if (!g.plan) g.plan = planReference(g);
  return g;
}
