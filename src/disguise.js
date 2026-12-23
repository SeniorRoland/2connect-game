// Glincs Titkos Akciója: a Glincs karácsonyfa-alakja (mellékhatás nélküli szabályok).
// Idők másodpercben; az erő 0…1.
export const TREE = {
  time: 15, // teli erővel ennyi ideig tartható
  refill: 30, // üresről ennyi idő alatt töltődik fel
  min: 0.1, // ennyi erő kell az átváltozáshoz
};
export const freshTree = () => ({ on: false, left: 1, hid: false });

// Átváltozás vagy visszaváltozás. Vissza mindig lehet, fává csak elég erővel.
// Visszatérés: sikerült-e.
export function switchTree(t) {
  if (!t.on && t.left < TREE.min) return false;
  t.on = !t.on;
  t.hid = false;
  return true;
}
// Az erő fogyása és töltődése. Igaz, ha most fogyott el (visszaváltozott).
export function stepTree(t, dt) {
  if (!t.on) {
    t.left = Math.min(1, t.left + dt / TREE.refill);
    return false;
  }
  t.left = Math.max(0, t.left - dt / TREE.time);
  if (t.left > 1e-9) return false;
  Object.assign(t, { on: false, left: 0, hid: false });
  return true;
}
// Fának nézik-e: csak mozdulatlanul, és ha épp senki sem látja vagy üldözi.
export const disguised = (t, { moved, seen, chased }) =>
  t.on && !moved && !seen && !chased;
