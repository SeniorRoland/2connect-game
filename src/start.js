// Kezdőképernyő és eredmények. A befejezett játékok eredményei a field3
// mentéstől külön kulcsban élnek; a tiszta függvények Node-ból tesztelhetők.
export const RESULTS_KEY = "2connect.eredmenyek";
export const MAX_RESULTS = 10;

// Beágyazott (sandbox) oldalon a localStorage elérése is kivételt dobhat.
export function readResults(store = globalThis.localStorage) {
  try {
    const list = JSON.parse(store?.getItem(RESULTS_KEY) ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
export function writeResults(list, store = globalThis.localStorage) {
  try {
    store.setItem(RESULTS_KEY, JSON.stringify(list));
  } catch {}
}
export const addResult = (list, result) =>
  [result, ...list].slice(0, MAX_RESULTS);

// Szintenként a legkisebb költség-% indexe; holtversenyben a régebbi (a lista
// a legújabbal kezdődik, így a nagyobb index nyer).
export function bestByLevel(list) {
  const best = {};
  list.forEach((r, i) => {
    if (!r?.level || typeof r.percent != "number") return;
    const b = best[r.level];
    if (b === undefined || r.percent <= list[b].percent) best[r.level] = i;
  });
  return best;
}

// A „Folytatás” kártya adatai; kész (won) vagy értelmezhetetlen mentésnél null.
export function resumeInfo(saved, active = 0) {
  const g = saved?.g;
  if (!g || g.won || !Array.isArray(g.nodes)) return null;
  return {
    town: g.town || "",
    level: g.difficulty || null,
    active,
    total: g.nodes.filter((n) => n.t == "H").length,
    xp: g.progress?.xp || 0,
  };
}

export function formatTime(ms) {
  if (typeof ms != "number" || !isFinite(ms)) return "–";
  const s = Math.floor(ms / 1000),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    pad = (n) => String(n).padStart(2, "0");
  return h ? h + ":" + pad(m) + ":" + pad(s % 60) : m + ":" + pad(s % 60);
}
