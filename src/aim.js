// Melyik hálózati pont funkciói érhetők el (G.near). Izometrikusan a szerelő
// körüli kör (ISO_REACH, a régi 0,77 helyett kb. 22%-kal kisebb). FPS-ben csak
// a nézett pont: a nézőirány (vízszintes sugár, kis szögtűréssel) találja, és
// FPS_REACH-en belül van. Mellékhatás nélküli, Node-tesztből hívható.
export const ISO_REACH = 0.6,
  FPS_REACH = 1.1,
  AIM_TOL = 0.12; // rad, kb. 7°: a célkereszt mellé nézést is elnézi

// A pont „vastagsága” a célzáshoz: a központ épület, a ház nagyobb.
const HIT = { K: 0.45, H: 0.35, O: 0.22, A: 0.25 };

function angleGap(a, b) {
  return Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
}
// A nézőirány és a szerelőtől a `p` pont felé mutató irány szögeltérése.
export function aimGap(me, angle, p) {
  return angleGap(Math.atan2(p.y - me.y, p.x - me.x), angle);
}
// Pontszerű csomópont: eltalálja-e a sugár (a pont szöge a kis tűréssel bővül).
function hitsPoint(n, me, angle, d) {
  const r = HIT[n.t] ?? 0.25;
  if (d < 1e-6) return true;
  return aimGap(me, angle, n) <= Math.atan2(r, d) + AIM_TOL;
}
// Telken álló épület: a sugár (és a két tűrés-sugár) eléri-e a falát
// FPS_REACH − 0,42 távolságon belül (a reach() 0,42-es eltolásához igazítva).
function hitsLot(n, me, angle, lotDist) {
  const range = FPS_REACH - 0.42;
  for (const a of [angle, angle - AIM_TOL, angle + AIM_TOL])
    for (let t = 0; t <= range + 1e-9; t += 0.04)
      if (lotDist(n.lot, me.x + t * Math.cos(a), me.y + t * Math.sin(a)) <= 0)
        return true;
  return false;
}
// `angle`: FPS-ben a nézőirány, izometrikusan null. `reachOf(n)` a pont
// elérési távolsága (loop.reach), `lotDist` a telek falától mért távolság,
// ha a pont telken álló épület.
export function pickNear(nodes, me, { angle = null, reachOf, lotDist } = {}) {
  let best,
    bestScore = Infinity;
  for (const n of nodes) {
    const d = reachOf(n);
    if (angle == null) {
      if (d < ISO_REACH && d < bestScore) [best, bestScore] = [n, d];
      continue;
    }
    if (!(d < FPS_REACH)) continue;
    const onLot = n.lot != null && lotDist;
    if (onLot ? !hitsLot(n, me, angle, lotDist) : !hitsPoint(n, me, angle, d))
      continue;
    // a nézett pontok közül a nézőirányhoz legközelebbi, azonos szögnél a közelebbi
    const score = (onLot ? 0.5 : aimGap(me, angle, n)) * 10 + d;
    if (score < bestScore) [best, bestScore] = [n, score];
  }
  return best;
}
