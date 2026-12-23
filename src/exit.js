// Kiszállás a furgonból (keyboard.js, glincs.js). Mellékhatás nélküli.
import { G } from "./state.js";
import { VAN } from "./van.js";
import { cos, dist, sin } from "./runtime.js";
import { canMove, isNewTown } from "./terrain.js";
import { mapHalf, solidDistance } from "./town.js";
import { trafficBlocks } from "./ambient.js";
import { roundObstacles, vanDistance, WALK_VAN_CLEAR } from "./collide.js";

// A kiszállás helye: a kocsi kormány felőli (menetirány szerinti bal) oldala,
// ha az nem jó, a túloldala, a hátulja vagy az eleje; null, ha egyik sem
// szabad. A pont a furgon ütközőtéglalapján (és ráhagyásán) kívül esik, így a
// szerelő nem ragad bele. Fába, oszlopba és közlekedő autóba csak akkor száll
// ki, ha máshol nincs hely (gyalog ezek közül kijöhet).
export function exitPoint() {
  const a = G.angle,
    from = { x: G.me.x, y: G.me.y },
    // a világ y tengelye lefelé mutat: a menetirány bal oldala (sin a, −cos a)
    free = [
      [sin(a) * VAN.exitSide, -cos(a) * VAN.exitSide],
      [-sin(a) * VAN.exitSide, cos(a) * VAN.exitSide],
      [-cos(a) * VAN.exitEnd, -sin(a) * VAN.exitEnd],
      [cos(a) * VAN.exitEnd, sin(a) * VAN.exitEnd],
    ]
      .map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy }))
      .filter(
        (p) =>
          (!isNewTown() ||
            (Math.abs(p.x) < mapHalf && Math.abs(p.y) < mapHalf)) &&
          canMove(from, p) &&
          solidDistance(p.x, p.y) > 0.1 &&
          vanDistance(p.x, p.y) > WALK_VAN_CLEAR,
      ),
    round = roundObstacles();
  return (
    free.find(
      (p) =>
        !trafficBlocks(p, 0.1) &&
        round.every(([x, y, r]) => dist(p, { x, y }) > r + 0.04),
    ) ??
    free[0] ??
    null
  );
}
