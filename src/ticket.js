// Hibajegyek: a kész pályán kérhető hiba (szakadt kábel vagy kiesett szálkötés),
// amelyet a játékos a jel követésével keres meg. A nyitott jegy a mentésben él
// (G.g.ticket), a lezártak számlálója a G.g.tickets. Nyitott jegynél a hiba
// helye rejtett: amit a térkép, a kábelek rajza és a panelek mutatnak, az itt
// dől el (nodeLook, cableLook, badShown).
import { G } from "./state.js";
import { HUB, isFiber } from "./ids.js";
import { cableLit, fib, incoming, node, signalPath, trace } from "./network.js";

export const COMPLAINTS = [
  "Tegnap óta nincs net, és a gyerek már beszélget velünk.",
  "Megállt a film a gyilkos neve előtt. Kérem, siessenek!",
  "Kihúztam, visszadugtam, meg is fújtam. Nem segített.",
  "A robotporszívó egy helyben forog, és engem hibáztat.",
  "Nem megy a net. Ezt levélben küldeném, de az is neten megy.",
  "A nagymama nem lát minket a képernyőn. Szerinte így is jó, szerintünk nem.",
  "Home office-ban vagyok, és a főnök már személyesen készül átjönni.",
  "A szomszéd szerint nála is a miénk volt a gyorsabb. Most egyik sem az.",
];

const homes = () => G.g.nodes.filter((n) => n.t == "H"),
  dark = () => homes().filter((n) => !G.active.has(n.id)),
  // egy kábelen a jelet vivő szálak
  liveCount = (e) => fib(e).filter((f) => G.live.has(f)).length;

// Kérhető-e új jegy: kész pályán, ha most is minden ház él.
export const canOpenTicket = () =>
  !!G.g?.won && !G.g.ticket && homes().length > 0 && !dark().length;

const shuffled = (list, rnd) =>
  list
    .map((v) => [rnd(), v])
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v);

// Egy hiba, amelytől legalább egy ház elsötétül. Osztó bemenete nem eshet ki:
// a bemenet nélküli osztó a kötéstálcán sem látszana.
function breakOne(rnd) {
  const cables = G.g.edges
      .filter((e) => !e.bad)
      .map((e) => ({
        at: e.a,
        edge: e.id,
        apply: () => (e.bad = true),
        undo: () => (e.bad = false),
      })),
    links = G.g.nodes.flatMap((n) =>
      n.links
        .filter(([, b]) => isFiber(b))
        .map((l) => {
          const i = n.links.indexOf(l);
          return {
            at: n.id,
            edge: +/^K(\d+)/.exec(l[1])[1],
            apply: () => n.links.splice(n.links.indexOf(l), 1),
            undo: () => n.links.splice(i, 0, l),
          };
        }),
    ),
    groups = [shuffled(cables, rnd), shuffled(links, rnd)];
  if (rnd() < 0.5) groups.reverse();
  for (const fault of groups.flat()) {
    fault.apply();
    trace();
    if (dark().length) return fault;
    fault.undo();
  }
  trace();
  return null;
}

// Új jegy; null, ha most nem kérhető. `rnd` a tesztekhez cserélhető.
export function openTicket(rnd = Math.random) {
  if (!canOpenTicket()) return null;
  const before = Object.fromEntries(G.g.edges.map((e) => [e.id, liveCount(e)])),
    fault = breakOne(rnd);
  if (!fault) return null;
  const pick = (list) =>
      list[Math.min(list.length - 1, Math.floor(rnd() * list.length))],
    edge = G.g.edges.find((e) => e.id == fault.edge);
  G.g.ticket = {
    no: (G.g.tickets?.done || 0) + 1,
    house: pick(dark()).id,
    text: Math.min(
      COMPLAINTS.length - 1,
      Math.floor(rnd() * COMPLAINTS.length),
    ),
    ms: 0,
    seen: [], // a megvizsgált pontok
    before, // a kábelek élő szálai a hiba előtt
    between: [fault.at, edge.b], // a tipp: a hiba e két pont között van
  };
  return G.g.ticket;
}

// A jelterjedés után (network.js trace): ha minden ház él, a jegy lezárul.
export function checkTicket() {
  const t = G.g.ticket;
  if (!t || dark().length) return;
  const stats = (G.g.tickets ||= { done: 0, best: null });
  stats.done++;
  if (stats.best == null || t.ms < stats.best) stats.best = t.ms;
  delete G.g.ticket;
  G.onTicketDone?.(t);
}
export function markSeen(id) {
  const t = G.g.ticket;
  if (t && !t.seen.includes(id)) t.seen.push(id);
}
// Csak a játékban töltött idő számít, mint a pályáénál (start.js addPlayTime).
export function addTicketTime(g, seconds) {
  if (g?.ticket && seconds >= 0 && seconds < 1) g.ticket.ms += seconds * 1000;
}

// Normál és nehéz szinten a jel csak a megvizsgált pontokon látszik.
export const signalHidden = () =>
  !!G.g?.ticket && ["normal", "hard"].includes(G.g.difficulty);
const endSeen = (e) =>
  G.g.ticket.seen.includes(e.a) || G.g.ticket.seen.includes(e.b);
export const badShown = (e) => !!e.bad && (!G.g.ticket || endSeen(e));
// "live" | "dark" | "bad" | "unknown"
export function cableLook(e) {
  if (badShown(e)) return "bad";
  if (signalHidden() && !endSeen(e)) return "unknown";
  return cableLit(e) ? "live" : "dark";
}
export function nodeLook(n) {
  const t = G.g.ticket;
  if (incoming(n).some(badShown)) return "bad";
  if (
    signalHidden() &&
    n.id != HUB &&
    n.id != t.house &&
    !t.seen.includes(n.id)
  )
    return "unknown";
  return G.active.has(n.id) ? "live" : "dark";
}
// A ponton mért jel egy kábelen: hány szál él, és mennyi élt a hiba előtt.
// A szakadt kábel felső végén a jel még belép, az alsó végén már nincs.
export function measured(e, at) {
  const now = e.bad && e.b == at ? 0 : liveCount(e);
  return { now, before: G.g.ticket?.before[e.id] ?? now };
}
export const ticketText = (t) => t.house + ": „" + COMPLAINTS[t.text] + "”";
export function ticketHint() {
  const t = G.g.ticket,
    [a, b] = t.between,
    e = G.g.edges.find((x) => x.a == a && x.b == b);
  if (!e || !node(a))
    return "A hálózat azóta megváltozott: kövesd a jelet a központtól pontról pontra.";
  return (
    "A hiba a(z) " +
    a +
    " és a(z) " +
    b +
    " pont között van: a K" +
    e.id +
    " kábelen" +
    (node(a).box ? " vagy a(z) " + a + " kötődobozában." : ".")
  );
}
// A ház jelútja nyitott jegynél: a szakaszok élő szálai (ahol ismert), és
// könnyű szinten a pont, ameddig a jel eljut.
export function ticketPath(house) {
  const { hops, stop } = signalPath(house),
    hidden = signalHidden();
  return {
    hops: hops.map((h) => ({
      e: h.e,
      bad: badShown(h.e),
      live: hidden && !endSeen(h.e) ? null : h.live,
      total: h.total,
    })),
    text: !stop
      ? ""
      : hidden
        ? "Vizsgáld meg a jelút pontjait (E): ott látszik, meddig ér el a jel."
        : "A jel elakadási pontja: " + stop.at + ".",
  };
}
