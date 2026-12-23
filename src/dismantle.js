// Glincs Titkos Akciója: a hálózat bontásának sorrendje (mellékhatás nélkül a tárolt pályára:
// a glincs.js a kész pálya másolatán hívja). A házaktól befelé: előbb a kábel
// kötései, aztán maga a kábel, a dobozok (az osztóikkal) csak az összes kábel
// után. A ház lakáselosztója a bekötőkábellel együtt jön le.
import { HUB } from "./ids.js";
import { types } from "./state.js";

const at = (g, id) => g.nodes.find((n) => n.id == id);
const ofCable = (e, port) => port.startsWith("K" + e.id + "·");
// A kábel kötései a ponton (a vágott jelölés nem kötés).
export const splicesAt = (n, e) =>
  (n?.links || []).filter(
    ([a, b]) => b != "CUT" && (ofCable(e, a) || ofCable(e, b)),
  );
// A kábel végpontjai, ahol még van kötése.
export const splicedEnds = (g, e) =>
  [e.a, e.b].filter((id) => splicesAt(at(g, id), e).length);
// A sor végén álló kábelek: a túlsó végükről már semmi sem megy tovább. Régi
// mentésben körbe is érhet egy elvágott rész: ha nincs sorvég, bármelyik jöhet.
export function endCables(g) {
  const ends = g.edges.filter((e) => !g.edges.some((o) => o.a == e.b));
  return ends.length ? ends : g.edges;
}
const boxed = (n) => n.box && n.t != "H" && n.id != HUB;
export const boxesLeft = (g) => g.nodes.filter(boxed);
export const itemsLeft = (g) => g.edges.length + boxesLeft(g).length;

// Mit lehet most a ponton bontani: { kind: "splice" | "cable" | "box", … },
// vagy { why } – miért nem lehet semmit.
export function nodeTask(g, n) {
  const ends = endCables(g),
    here = ends.filter((e) => e.a == n.id || e.b == n.id);
  for (const e of here) {
    const count = splicesAt(n, e).length;
    if (count) return { kind: "splice", edge: e.id, count };
  }
  for (const e of here)
    if (!splicedEnds(g, e).length) return { kind: "cable", edge: e.id };
  if (here.length) {
    const e = here[0];
    return {
      why: `Előbb a K${e.id} kötéseit bontsd: ${splicedEnds(g, e).join(", ")}`,
    };
  }
  if (g.edges.some((e) => e.a == n.id || e.b == n.id))
    return { why: "Innen még továbbmegy kábel: a házak felől haladj befelé." };
  if (boxed(n))
    return g.edges.length
      ? { why: "A dobozok az összes kábel után jönnek." }
      : { kind: "box" };
  return { why: "Itt nincs mit elvinni." };
}
// A művelet ideje másodpercben.
export const WORK = { splice: 1, perSplice: 0.15, cable: 2, box: 3, unload: 1 };
export const workTime = (task) =>
  task.kind == "splice"
    ? WORK.splice + WORK.perSplice * task.count
    : WORK[task.kind];

// A művelet végrehajtása; csak a nodeTask által engedettet hajtja végre.
// Eredmény: a zsákba kerülő tárgy, kötésbontásnál null, tiltottnál false.
export function dismantle(g, n) {
  const task = nodeTask(g, n);
  if (!task.kind) return false;
  if (task.kind == "box") {
    const item = {
      kind: "box",
      name: n.boxId || "Kötődoboz",
      splitters: (n.sp || []).filter(Boolean),
    };
    Object.assign(n, { box: false, links: [], sp: [], splitters: [] });
    delete n.boxId;
    delete n.boxType;
    return item;
  }
  const e = g.edges.find((o) => o.id == task.edge);
  if (task.kind == "splice") {
    const gone = splicesAt(n, e);
    n.links = n.links.filter((l) => !gone.includes(l));
    return null;
  }
  g.edges = g.edges.filter((o) => o != e);
  for (const id of [e.a, e.b]) {
    const end = at(g, id);
    if (!end) continue;
    // a kábel vágott jelölései is mennek vele
    end.links = (end.links || []).filter((l) => !l.some((p) => ofCable(e, p)));
    if (end.t == "H" && !g.edges.some((o) => o.b == id)) end.box = false;
  }
  return {
    kind: "cable",
    name: "K" + e.id + " " + types[e.k].join("×"),
    k: e.k,
  };
}
export const taskLabel = (task) =>
  task.kind == "splice"
    ? `K${task.edge} · ${task.count} kötés bontása`
    : task.kind == "cable"
      ? `K${task.edge} leszerelése`
      : task.kind == "box"
        ? "Doboz leszerelése"
        : task.why;
