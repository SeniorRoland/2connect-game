// Izometrikus kamera iránya a negyedfordulatok számából.
export const isoView = (turn) => Math.PI / 4 + (turn * Math.PI) / 2;
// Képernyőhöz igazított gyalogos irány: W fel, S le, A balra, D jobbra.
// Bemenet nélkül null, ilyenkor a szerelő megtartja az irányát.
export function isoHeading(forward, side, turn) {
  if (!forward && !side) return null;
  return isoView(turn) + Math.atan2(side, forward);
}
