// Térképes tervezés: a játékos saját nyomvonalterve. Csak elképzelés: anyagot
// nem fogyaszt, és nem épít. Mentés: G.g.draft { edges: [{ a, b, k }],
// splitters: { pontazonosító: [méret, …] } }; a kész szakasz és osztó kikerül
// belőle. A felülete a draftui.js-ben van.
import { G, sizes, types } from "./state.js";
import { CABLE_PAIRS, apartmentCount, incoming, node } from "./network.js";
import { available } from "./planner.js";
import { distance, fits, metres, metresUp } from "./span.js";

const EMPTY = { edges: [], splitters: {} };
export const draft = () => G.g?.draft || EMPTY;
export const draftEmpty = () =>
  !draft().edges.length && !Object.keys(draft().splitters).length;
const own = () => (G.g.draft ||= { edges: [], splitters: {} });
const feed = (id) => draft().edges.find((e) => e.b == id);
const fed = (n) => n.t == "K" || !!incoming(n).length || !!feed(n.id);
const planned = (id) => draft().splitters[id] || [];

// Kiindulópont lehet-e (vagy van-e rajta szerkeszthető terv).
export const canStart = (n) =>
  n.t != "H" &&
  (fed(n) || !!planned(n.id).length || draft().edges.some((e) => e.a == n.id));
// A pont a kijelölt pontból tervezett kábel vége lehet-e; a távolság nélkül.
function target(from, n) {
  if (!CABLE_PAIRS.includes(from.t + n.t) || n.id == from.id || fed(n))
    return false;
  // a saját betáplálása felé nem mehet vissza (törlés után maradt ág)
  const seen = new Set();
  for (let id = from.id; id && !seen.has(id); ) {
    if (id == n.id) return false;
    seen.add(id);
    id = incoming(node(id))[0]?.a ?? feed(id)?.a;
  }
  return true;
}
// Mint a cableReach (network.js), de a kijelölt pontból.
export function draftReach(n) {
  const from = G.draftFrom && node(G.draftFrom);
  if (!from || !n.t || !target(from, n)) return null;
  return { ok: fits(G.g.span, from, n), distance: distance(from, n) };
}
const enough = (n, k) =>
  n.t != "H" || types[k][0] * types[k][1] >= apartmentCount(n);
// Kattintás egy ponton: kijelölés vagy új szakasz. Hibánál a szövege.
export function draftClick(n) {
  const from = G.draftFrom && node(G.draftFrom),
    k = G.draftType || 0;
  if (from?.id == n.id) {
    G.draftFrom = null;
    return "";
  }
  if (!from || !target(from, n)) {
    if (canStart(n)) {
      G.draftFrom = n.id;
      return "";
    }
    if (!from) return "A központból vagy már betáplált pontból indulj.";
    return fed(n)
      ? "Ez a pont már kap kábelt."
      : "Ide innen nem vezethet kábel.";
  }
  if (!fits(G.g.span, from, n))
    return (
      "Túl messze van: a légkábel legfeljebb " +
      metres(G.g.span) +
      " m, ez " +
      metresUp(distance(from, n)) +
      " m."
    );
  if (!enough(n, k))
    return (
      "Ehhez a házhoz legalább " + apartmentCount(n) + " szálas kábel kell."
    );
  own().edges.push({ a: from.id, b: n.id, k });
  // a lánc a végponttól folytatódik; ház után a kiindulópont marad
  if (n.t != "H") G.draftFrom = n.id;
  return "";
}
export function draftRemove(e) {
  const d = own();
  d.edges = d.edges.filter((x) => x !== e);
}
export function draftClear() {
  delete G.g.draft;
  G.draftFrom = null;
}
export function addSplitter(id, size) {
  const n = node(id);
  if (!n || !"OA".includes(n.t) || !sizes.includes(size)) return;
  (own().splitters[id] ||= []).push(size);
}
export function dropSplitter(id, size) {
  const list = G.g.draft?.splitters[id],
    i = list ? list.indexOf(size) : -1;
  if (i < 0) return;
  list.splice(i, 1);
  if (!list.length) delete G.g.draft.splitters[id];
}
// Ami közben megépült (a végpont már kap kábelt), kikerül a tervből.
export function dropBuilt() {
  const d = G.g?.draft;
  if (!d) return;
  d.edges = d.edges.filter((e) => !incoming(node(e.b)).length);
  if (draftEmpty()) delete G.g.draft;
}
// A tervhez kellő kötődobozok helye: ahol osztó lesz, vagy továbbmegy a
// kábel, és még nincs doboz.
export function draftBoxes() {
  const d = draft(),
    ids = new Set(Object.keys(d.splitters));
  for (const e of d.edges) {
    ids.add(e.a);
    if (G.g.edges.some((x) => x.a == e.b)) ids.add(e.b);
  }
  return [...ids].filter((id) => {
    const n = node(id);
    return "OA".includes(n.t) && !n.box;
  });
}
// Összesítő: { count, length (m), rows: [{ name, need, have }] }.
export function draftSummary() {
  const d = draft(),
    have = available(G.g),
    sp = Object.values(d.splitters).flat(),
    rows = [
      ...types.map((t, k) => ({
        name: t.join("×") + " kábel",
        need: d.edges.filter((e) => e.k == k).length,
        have: have.cables[k],
      })),
      { name: "Kötődoboz", need: draftBoxes().length, have: have.boxes },
      ...sizes.map((s, i) => ({
        name: "1:" + s + " osztó",
        need: sp.filter((x) => x == s).length,
        have: have.split[i],
      })),
    ].filter((r) => r.need);
  return {
    count: d.edges.length,
    length: Math.round(
      metres(d.edges.reduce((s, e) => s + distance(node(e.a), node(e.b)), 0)),
    ),
    rows,
  };
}
