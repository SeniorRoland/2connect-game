// Azonosítók: kábel K (K1, a szálak K1·P1·Sz1), osztó S (S1, kimenetei
// S1·1), passzív berendezés P (P1), a központ KP. Mellékhatás nélküli.
export const HUB = "KP";
export const cableName = (id) => "K" + id;
export const fiberCable = (f) => /^K(\d+)·/.exec(f || "")?.[1] ?? null;
export const isFiber = (f) => /^K\d+·/.test(f || "");
export const isSplitter = (x) => /^S\d+(·\d+)?$/.test(x || "");
export const isSplitterInput = (x) => /^S\d+$/.test(x || "");
export const splitterId = (i) => "S" + (i + 1);
export const splitterIndex = (d) => parseInt(d.slice(1), 10) - 1;

// A 7b előtti field3 mentés átalakítása (K → KP, C → K, D → S, a dobozok
// P azonosítót kapnak). Többszöri futtatásra változatlan.
const port = (x) =>
  typeof x != "string"
    ? x
    : x.replace(/^C(\d+)·/, "K$1·").replace(/^D(\d+)(?=·|$)/, "S$1");
const links = (list) => (list || []).map((l) => l.map(port));
export function migrateIds(data) {
  const g = data?.g;
  if (!g) return data;
  const hub = (id) => (id == "K" ? HUB : id);
  for (const n of g.nodes || []) {
    n.id = hub(n.id);
    n.links = links(n.links);
    for (const h of n.history || []) {
      h.links = links(h.links);
      for (const s of h.splitters || []) s.id = port(s.id);
    }
    for (const s of n.splitters || []) s.id = port(s.id);
  }
  for (const e of g.edges || []) {
    e.a = hub(e.a);
    e.b = hub(e.b);
  }
  if ("start" in data) data.start = data.start && hub(data.start);
  g.boxSerial ||= 0;
  for (const n of g.nodes || [])
    if (n.box && !n.boxId) n.boxId = "P" + ++g.boxSerial;
  return data;
}
