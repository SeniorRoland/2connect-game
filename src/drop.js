// Akna–ház bekötés és az akna irányjelei: mellékhatás nélküli geometria.

// A ház akna felőli falpontja: a ház közepétől az akna felé lépkedve az első
// pont, amely már nincs az épületben (`inside`), egy kicsit kijjebb tolva.
export function wallPoint(house, pit, inside, gap = 0.04) {
  const dx = pit.x - house.x,
    dy = pit.y - house.y,
    length = Math.hypot(dx, dy) || 1,
    ux = dx / length,
    uy = dy / length;
  let d = 0;
  while (d < length && inside(house.x + ux * d, house.y + uy * d)) d += 0.01;
  d = Math.min(length, d + gap);
  return { x: house.x + ux * d, y: house.y + uy * d };
}

// Az aknához futó kábelek iránya (radián) és hogy kimenő-e (az aknából indul).
export function pitMarks(pit, edges, nodeOf) {
  const marks = [];
  for (const e of edges) {
    const other = nodeOf(e.a == pit.id ? e.b : e.a);
    if (!other) continue;
    const dx = other.x - pit.x,
      dy = other.y - pit.y;
    if (!dx && !dy) continue;
    marks.push({ angle: Math.atan2(dy, dx), out: e.a == pit.id });
  }
  return marks;
}
