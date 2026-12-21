// Esti ablakok (mellékhatás nélkül): sötétben a házak ablakai véletlenszerűen
// világítanak. Ablakonként saját, nyugodt ütem (WINDOW_MIN_S–WINDOW_MAX_S
// másodperces szakaszok, eltolt kezdettel); szakaszonként a kulcsból és a
// szakasz sorszámából képzett hash dönti el, ég-e. A világító arány az órától
// függ: sötétedéskor sok, késő éjjel egyre kevesebb, hajnalban kevés.
export const WINDOW_MIN_S = 60,
  WINDOW_MAX_S = 240,
  // meleg, kissé eltérő fények (izzó, függöny mögötti lámpa)
  WINDOW_COLORS = [0xffd98a, 0xffe6a8, 0xffc56e],
  // e fölötti utcai lámpafény mellett (G.lamps) égnek ablakok
  WINDOW_DARK = 0.3;

// FNV-1a: egész hash a kulcsból (és opcionálisan egy sorszámból), 0..1.
function hash(key, n = 0) {
  let h = 2166136261 ^ n;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h ^= h >>> 15;
  h = Math.imul(h, 2246822507);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
// Óra (0–24, tört) → a világító ablakok aránya.
const SHARE = [
  [0, 0.3],
  [2, 0.1],
  [5, 0.08],
  [7, 0.35],
  [9, 0.3],
  [16, 0.6],
  [21, 0.6],
  [24, 0.3],
];
export function windowShare(d) {
  const h = d.getHours() + d.getMinutes() / 60;
  for (let i = 1; i < SHARE.length; i++) {
    const [h1, s1] = SHARE[i];
    if (h <= h1) {
      const [h0, s0] = SHARE[i - 1];
      return s0 + ((s1 - s0) * (h - h0)) / (h1 - h0);
    }
  }
  return SHARE[0][1];
}
// Ég-e az ablak (`key`: ház és ablak sorszáma) `sec` másodperckor, `share`
// világító arány mellett.
export function windowLitAt(key, sec, share) {
  const period = WINDOW_MIN_S + hash(key, 1) * (WINDOW_MAX_S - WINDOW_MIN_S),
    slot = Math.floor(sec / period + hash(key, 2));
  return hash(key, slot + 7) < share;
}
export function windowLit(key, t, lamps) {
  if (!(lamps > WINDOW_DARK)) return false;
  const d = new Date(+t);
  return windowLitAt(key, +d / 1000, windowShare(d));
}
// Az ablak fényének színe (állandó ablakonként).
export const windowColor = (key) =>
  WINDOW_COLORS[Math.floor(hash(key, 3) * WINDOW_COLORS.length)];
