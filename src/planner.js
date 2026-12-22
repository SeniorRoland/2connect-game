// Referenciaterv: jó, de nem bizonyítottan optimális bekötési terv a pálya
// összes házához. Költsége az XP-képlettel azonos (network.js
// awardConnections): kábel hossz × típussúly, doboz 0,8, osztó 0,6 + 0,2 ×
// kimenetszám. Tiszta logika (DOM nélkül), a G.g-t nem módosítja; a kapott
// pályát csak az applyPlan építi át.
import { HUB } from "./ids.js";
import { G, types, sizes } from "./state.js";
import { apartmentCount, fib } from "./network.js";
import { distance as dist, fits } from "./span.js";

export const WEIGHT = [1, 1.3, 1.8, 2.4];
const BOX = 0.8,
  MAX_FIBERS = 24,
  splitterCost = (size) => 0.6 + 0.2 * size,
  capacity = (k) => types[k][0] * types[k][1],
  isDist = (n) => n.t == "O" || n.t == "A",
  // engedett élek: KO KA OO OA AO AA OH AH (network.js CABLE_PAIRS), a
  // légkábel a `span` korlátig (span.js)
  allowed = (from, to, span) =>
    (from.t == "K" ? isDist(to) : isDist(from) && to.t != "K") &&
    fits(span, from, to);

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
// `caps` (id → szálszám): a meglévő kábel kapacitása, a befejező tervhez.
function evaluate(byId, parent, caps = new Map()) {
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
    if (!R) {
      // gyerek nélküli (meglévő, továbbvezetés nélküli) pont: nem kér semmit
      need.set(id, 0);
      kind.set(id, 0);
      split.set(id, []);
      return;
    }
    const cap = Math.min(MAX_FIBERS, caps.get(id) ?? MAX_FIBERS);
    let best = null;
    // előbb a meglévő kábel kapacitásán belül, ha úgy nem megy, cserekábellel
    for (const limit of [cap, MAX_FIBERS]) {
      for (const d of [1, 2, 4, 8, 16, 32, 64]) {
        const f = Math.ceil(R / d);
        if (f > limit || (best && best.f == f)) continue;
        const k = cableFor(f),
          c = length * WEIGHT[k] + splitCost(R, f);
        if (!best || c < best.c - 1e-12) best = { f, k, c };
      }
      if (best) break;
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
// A KP-ból elérhető fa-csúcsok (árva részfa nélkül).
function reachable(parent) {
  const out = new Set([HUB]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const [id, p] of parent)
      if (!out.has(id) && out.has(p)) out.add(id), (grew = true);
  }
  return out;
}
// Légkábel-korlátnál: a legrövidebb út (szakaszonként a hossz és egy doboz
// ára) a KP-ból elérhető fától a pontig, bekötetlen oszlopokon és aknákon át.
// Hamis, ha a korláttal nem érhető el.
function route(byId, parent, id, span) {
  const cost = new Map([...reachable(parent)].map((t) => [t, 0])),
    prev = new Map(),
    open = new Set(cost.keys());
  while (open.size) {
    let u = null;
    for (const x of open) if (u == null || cost.get(x) < cost.get(u)) u = x;
    if (u == id) break;
    open.delete(u);
    const from = byId.get(u);
    for (const n of byId.values()) {
      if (!isDist(n) || (n.id != id && parent.has(n.id))) continue;
      if (!allowed(from, n, span)) continue;
      const c = cost.get(u) + dist(from, n) + BOX;
      if (c < (cost.get(n.id) ?? Infinity)) {
        cost.set(n.id, c);
        prev.set(n.id, u);
        open.add(n.id);
      }
    }
  }
  if (!prev.has(id)) return false;
  for (let x = id; prev.has(x); x = prev.get(x)) parent.set(x, prev.get(x));
  return true;
}
// A még nem a fában levő pont csatolása a legközelebbi engedett fa-csúcshoz;
// ha nincs ilyen (csak a KP van a fában, a pont akna), a KP-hoz legközelebbi
// olyan oszlopon át, amely a pontot is legolcsóbban éri el. Korlátnál a
// route útján; ha úgy nem érhető el, korlát nélkül (a pályákon van akna, így
// ez csak kézzel összerakott térképen fordulhat elő).
function attach(byId, parent, id, span) {
  if (span && route(byId, parent, id, span)) return;
  const n = byId.get(id),
    tree = [...reachable(parent)].map((t) => byId.get(t));
  let best = null;
  for (const u of tree)
    if (u.id != id && allowed(u, n) && (!best || dist(u, n) < dist(best, n)))
      best = u;
  if (best) return parent.set(id, best.id);
  const hub = byId.get(HUB);
  let via = null;
  for (const o of byId.values())
    if (o.t == "O" && !parent.has(o.id) && o.id != id) {
      const c = dist(hub, o) + dist(o, n);
      if (!via || c < via.c) via = { o, c };
    }
  parent.set(via.o.id, HUB);
  parent.set(id, via.o.id);
}

// A ház bekötési pontjai közelség szerint: a korláton belüli oszlopok és az
// aknák; ha nincs ilyen, az összes pont.
function nearestTo(dists, h, span) {
  const near = dists.filter((d) => fits(span, d, h));
  return (near.length ? near : [...dists]).sort(
    (a, b) => dist(a, h) - dist(b, h),
  );
}

export function planReference(g) {
  const byId = new Map(g.nodes.map((n) => [n.id, n])),
    dists = g.nodes.filter(isDist),
    homes = g.nodes.filter((n) => n.t == "H"),
    parent = new Map();
  if (!homes.length || !dists.length || !byId.has(HUB))
    return toPlan(byId, parent);
  const { span } = g,
    nearest = (h, count) => nearestTo(dists, h, span).slice(0, count);
  // 1. bekötési pontok, 2. gerinc a KP-tól (mohó, legközelebbi fa-csúcs)
  const terminals = new Set(homes.map((h) => nearest(h, 1)[0].id));
  const pending = new Set(terminals);
  // korláttal a gerinc a KP-tól kifelé, pontonként a legrövidebb úton épül
  if (span) {
    const hub = byId.get(HUB),
      far = (id) => dist(hub, byId.get(id));
    for (const t of [...terminals].sort((a, b) => far(a) - far(b)))
      if (!parent.has(t)) attach(byId, parent, t, span);
    pending.clear();
  }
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
            if (!next.has(d.id)) attach(byId, next, d.id, span);
            next.set(h.id, d.id);
          });
    for (const id of [...parent.keys()]) {
      const n = byId.get(id);
      if (!isDist(n) || !parent.has(id)) continue;
      const below = subtree(parent, id);
      for (const u of [HUB, ...parent.keys()])
        if (
          u != parent.get(id) &&
          !below.has(u) &&
          allowed(byId.get(u), n, span)
        )
          tryMove((next) => {
            // a korábbi lépés elhagyhatta a jelölt szülőt
            if (u != HUB && !next.has(u)) return false;
            next.set(id, u);
          });
    }
  }
  return toPlan(byId, parent);
}

// A terv megépítése a pálya mélymásolatán; az eredeti `g` érintetlen marad.
export const buildPlan = (g, plan) => applyPlan(structuredClone(g), plan);
// A meglévő hálózat helyére a terv épül, helyben: kábelek, dobozok, osztók és
// szálkötések, ahogyan a játékos építené. A készletet nem módosítja.
export function applyPlan(g, plan) {
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  g.edges = [];
  g.serial = 0;
  g.boxSerial = 0;
  for (const n of g.nodes) {
    Object.assign(n, { links: [], sp: [], splitters: [], box: false });
    delete n.boxType;
    delete n.boxId;
  }
  const edgeTo = new Map();
  for (const { a, b, k } of plan.edges) {
    const e = { a, b, id: ++g.serial, k };
    g.edges.push(e);
    edgeTo.set(b, e);
  }
  const box = (n, type) =>
    Object.assign(n, {
      box: true,
      boxType: type,
      boxId: "P" + ++g.boxSerial,
    });
  for (const id of plan.boxes) box(byId.get(id), "Kötődoboz");
  for (const n of g.nodes)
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
  return g;
}

// Betöltéskor: a terv nélküli (régi) mentés referenciatervet kap; a készlet,
// a nehézség és a győzelem jelzése érintetlen marad.
export function ensurePlan(g) {
  if (!g.plan) g.plan = planReference(g);
  return g;
}

const CABLE_NAMES = ["1×1", "1×4", "2×6", "4×6"];
const empty = () => ({ cables: [0, 0, 0, 0], boxes: 0, split: [0, 0, 0] });
// Ami a hátralévő házakhoz még kell (új anyag), a meglévő hálózatot adottnak
// véve: rögzített fa, a szabad szálak felhasználhatók, javítókör nincs. A
// túl kevés szálú meglévő kábel helyett nagyobb kábel kell (csere). A szakadt
// kábel javítása ingyenes, ezért ép kábelként számít.
export function completionNeeds(g) {
  const byId = new Map(g.nodes.map((n) => [n.id, n])),
    parent = new Map(),
    caps = new Map(),
    existing = new Map(),
    dists = g.nodes.filter(isDist),
    needs = empty();
  for (const e of g.edges)
    if (byId.has(e.a) && byId.has(e.b)) {
      parent.set(e.b, e.a);
      caps.set(e.b, capacity(e.k));
      existing.set(e.b, e);
    }
  if (!byId.has(HUB) || !dists.length) return needs;
  // a még be nem kötött házak a referenciaterv útvonalán (ahol a terv pontja
  // még nem kapott kábelt), kör nélkül
  const planParent = new Map((g.plan?.edges || []).map((e) => [e.b, e.a]));
  for (const h of g.nodes.filter((n) => n.t == "H" && !parent.has(n.id))) {
    let x = h.id;
    while (x != HUB && !parent.has(x) && planParent.has(x)) {
      const p = planParent.get(x);
      if (subtree(parent, x).has(p)) break;
      parent.set(x, p);
      x = p;
    }
    if (!parent.has(h.id)) {
      parent.set(h.id, nearestTo(dists, h, g.span)[0].id);
    }
  }
  // árva részfa (a felső kábelét törölték, vagy a terv útja megszakadt): a
  // gyökere a legközelebbi bekötött ponthoz csatolódik
  for (const id of [...parent.keys()]) {
    if (reachable(parent).has(id)) continue;
    // a gyökér keresése; kábelkörnél (felső kábel törölve, majd visszafelé
    // kötve) a kört bontjuk, és a bontott pontot csatoljuk
    let root = id;
    const seen = new Set();
    while (parent.has(root) && !seen.has(root)) {
      seen.add(root);
      root = parent.get(root);
    }
    if (seen.has(root)) {
      // a bontott kábel helyett új bekötés kell
      parent.delete(root);
      existing.delete(root);
      caps.delete(root);
    }
    if (root != HUB && isDist(byId.get(root)))
      attach(byId, parent, root, g.span);
  }
  const { kind, need, split, children } = evaluate(byId, parent, caps);
  for (const id of reachable(parent)) {
    if (id == HUB) continue;
    const n = byId.get(id),
      e = existing.get(id),
      k = kind.get(id);
    if (!need.get(id) && e) continue;
    if (!e || capacity(e.k) < need.get(id)) needs.cables[k]++;
    if (isDist(n) && (children.get(id) || []).length && need.get(id)) {
      if (!n.box) needs.boxes++;
      const want = split.get(id) || [];
      sizes.forEach((size, i) => {
        const have = (n.sp || []).filter((s) => s == size).length;
        needs.split[i] += Math.max(
          0,
          want.filter((s) => s.size == size).length - have,
        );
      });
    }
  }
  return needs;
}
// A raktér és az inventori együtt.
export function available(g) {
  const c = g.carried || {},
    cables = c.cables || [0, 0, 0, 0],
    bags = c.splitters || [
      [0, 0, 0],
      [0, 0, 0],
    ];
  return {
    cables: [0, 1, 2, 3].map((k) => (g.stock?.[k] || 0) + (cables[k] || 0)),
    boxes: (g.boxes || 0) + (c.boxes?.[0] || 0),
    split: [0, 1, 2].map(
      (i) =>
        (g.split?.[i] || 0) +
        (g.splitFBT?.[i] || 0) +
        (bags[0]?.[i] || 0) +
        (bags[1]?.[i] || 0),
    ),
  };
}
// A beépített anyag: kábelek típusonként, kötődobozok, osztók méretenként.
export function usedTotals(g) {
  const sp = g.nodes.flatMap((n) => n.sp || []);
  return {
    cables: [0, 1, 2, 3].map((k) => g.edges.filter((e) => e.k == k).length),
    boxes: g.nodes.filter((n) => isDist(n) && n.box).length,
    split: sizes.map((s) => sp.filter((x) => x == s).length),
  };
}
// Tipp akkor jár, ha nehézségi pályán van még inaktív ház, és a befejező
// terv valamelyik tételéből kevesebb van a raktérben és az inventoriban.
export function shortage(g, active = G.active) {
  if (!g.difficulty || g.won || !active) return false;
  if (g.nodes.every((n) => n.t != "H" || active.has(n.id))) return false;
  const need = completionNeeds(g),
    have = available(g);
  return (
    need.cables.some((v, k) => v > have.cables[k]) ||
    need.boxes > have.boxes ||
    need.split.some((v, i) => v > have.split[i])
  );
}
const items = (t) => [
  ...t.cables.map((v, k) => [CABLE_NAMES[k] + " kábel", v]),
  ["Kötődoboz", t.boxes],
  ...t.split.map((v, i) => ["1:" + sizes[i] + " osztó", v]),
];
// A tipp sorai: anyagmérleg, a legnagyobb eltérés, hiány és emlékeztető.
// Helyszínt (pontot, kábelt) nem nevez meg.
export function hintText(g) {
  const plan = items(g.plan.totals),
    used = items(usedTotals(g)),
    lines = ["Anyagmérleg (referenciaterv / beépítve):"];
  plan.forEach(([name, p], i) => {
    if (p || used[i][1]) lines.push(name + ": " + p + " / " + used[i][1]);
  });
  const oversize = g.edges.filter((e) => {
    const n = g.nodes.find((x) => x.id == e.b);
    return n?.t == "H" && e.k > cableFor(apartmentCount(n));
  }).length;
  let worst = null;
  plan.forEach(([name, p], i) => {
    const excess = (used[i][1] - p) / Math.max(1, p);
    if (used[i][1] > p && (!worst || excess > worst.excess))
      worst = { name, p, u: used[i][1], excess };
  });
  if (oversize)
    lines.push(
      oversize + " bekötésed nagyobb kábeltípus, mint amit a lakásszám kér.",
    );
  else if (worst)
    lines.push(
      "A referenciaterv " +
        worst.p +
        " db " +
        worst.name +
        " elemmel dolgozik, te eddig " +
        worst.u +
        " db-ot építettél be.",
    );
  else
    lines.push(
      "A referenciaterv osztókkal több házat lát el egy szálról: nézd meg, hol bővíthetnél osztóval.",
    );
  const need = items(completionNeeds(g)),
    have = items(available(g)),
    missing = need
      .map(([name, v], i) => [name, v - have[i][1]])
      .filter(([, v]) => v > 0);
  if (missing.length)
    lines.push(
      "A befejezéshez hiányzik: " +
        missing.map(([name, v]) => v + " db " + name).join(", ") +
        ".",
    );
  lines.push("A bontott kábel, kötődoboz és osztó visszakerül az inventoriba.");
  return lines;
}
