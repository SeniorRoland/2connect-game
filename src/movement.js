// Izometrikus kamera iránya a negyedfordulatok számából.
export const isoView = (turn) => Math.PI / 4 + (turn * Math.PI) / 2;
// Képernyőhöz igazított gyalogos irány: W fel, S le, A balra, D jobbra.
// Bemenet nélkül null, ilyenkor a szerelő megtartja az irányát.
export function isoHeading(forward, side, turn) {
  if (!forward && !side) return null;
  return isoView(turn) + Math.atan2(side, forward);
}
// A szerelő arcának iránya (G.facing) finoman, a rövidebb úton fordul a
// haladási irány felé; maga a haladás iránya azonnal a képernyő szerinti.
export const FACE_TURN = 8;
export function turnToward(a, b, dt, k = FACE_TURN) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * (1 - Math.exp(-k * dt));
}

// gyalogos sebesség (világegység/s): a figurák léptékében (METER 0,18) kb. 2,2 m/s, élénk séta
export const WALK_SPEED = 0.4;
// futás (Shift + mozgás): a gyaloglás kétszerese; a lépésütem és a lépéshossz
// a sebességből adódik (characters.js stepRate, stride)
export const RUN_FACTOR = 2;
export const walkTarget = (keys) => WALK_SPEED * (keys.shift ? RUN_FACTOR : 1);
