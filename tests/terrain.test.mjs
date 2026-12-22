import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { LAYOUT, LEVEL_H, MAP_HALF, lotSize } = await import("../src/layout.js");
const { vanCorners, vanPenetration } = await import("../src/collide.js");
const { rearZone } = await import("../src/van.js");
const town = await import("../src/town.js");
// A telek tengelyirányú (a a negyedfordulat többszöröse) félkiterjedése x és y mentén.
const extent = (lot) => {
  const [hu, hv] = lotSize(lot),
    c = Math.abs(Math.cos(lot.a)),
    s = Math.abs(Math.sin(lot.a));
  return [hu * c + hv * s, hu * s + hv * c];
};
const { groundH, levelAt, canMove, wallSegments, isNewTown } = await import(
  "../src/terrain.js"
);

const newTown = () => (G.g = { townGeometry: 3 });
const center = ([x0, y0, x1, y1]) => [(x0 + x1) / 2, (y0 + y1) / 2];
// Egy rámpa tengelye menti mintapontjai a kezdő széltől a záróig, a rámpa közepvonalán.
function rampSamples(ramp, step = 0.05) {
  const [x0, y0, x1, y1] = ramp.rect,
    [cx, cy] = center(ramp.rect),
    len = ramp.axis == "x" ? x1 - x0 : y1 - y0,
    out = [];
  for (let s = 0; s <= len + 1e-9; s += step)
    out.push(ramp.axis == "x" ? { x: x0 + s, y: cy } : { x: cx, y: y0 + s });
  return out;
}
// Egy vonallánc pontjai adott lépésközzel.
function roadSamples(road, step = 0.1) {
  const out = [];
  for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1],
      [bx, by] = road[i],
      n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = i == 1 ? 0 : 1; k <= n; k++)
      out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
}
function roadDistance(x, y, road) {
  let best = Infinity;
  for (let i = 1; i < road.length; i++) {
    const [ax, ay] = road[i - 1],
      [bx, by] = road[i],
      dx = bx - ax,
      dy = by - ay,
      t = Math.max(
        0,
        Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)),
      );
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}
const nearestRoad = (x, y) =>
  Math.min(...LAYOUT.roads.map((road) => roadDistance(x, y, road)));
const onStairs = (x, y) =>
  LAYOUT.ramps.some(
    (r) =>
      r.stairs &&
      x >= r.rect[0] &&
      x < r.rect[2] &&
      y >= r.rect[1] &&
      y < r.rect[3],
  );

test("régi geometria sík", () => {
  G.g = { townGeometry: 2 };
  assert.equal(isNewTown(), false);
  assert.equal(groundH(3, -7), 0);
  assert.equal(canMove({ x: 0, y: 0 }, { x: 0.1, y: 0 }, false), true);
  G.g = undefined;
  assert.equal(groundH(3, -7), 0);
});

test("alaprajz: méretek és darabszámok", () => {
  newTown();
  assert.equal(isNewTown(), true);
  assert.equal(LEVEL_H, 0.54);
  assert.equal(MAP_HALF, 15);
  const count = (kind) => LAYOUT.lots.filter((l) => l.kind == kind).length;
  assert.ok(count("house") >= 16, `house: ${count("house")}`);
  assert.ok(count("flat") >= 6, `flat: ${count("flat")}`);
  assert.ok(count("panel") >= 5, `panel: ${count("panel")}`);
  // A teraszok átfedés nélkül lefedik a ±15-ös területet.
  let area = 0;
  for (const t of LAYOUT.terraces)
    area += (t.rect[2] - t.rect[0]) * (t.rect[3] - t.rect[1]);
  assert.equal(area, 30 * 30);
  for (let x = -14.9; x < 15; x += 0.5)
    for (let y = -14.9; y < 15; y += 0.5) {
      const hits = LAYOUT.terraces.filter(
        ({ rect: [x0, y0, x1, y1] }) => x >= x0 && x < x1 && y >= y0 && y < y1,
      );
      assert.equal(hits.length, 1, `(${x}, ${y})`);
    }
  // Mindkét szinthatáron van lépcső és autós rámpa.
  for (const [a, b] of [
    [2, 1],
    [1, 0],
  ]) {
    const on = LAYOUT.ramps.filter(
      (r) => (r.from == a && r.to == b) || (r.from == b && r.to == a),
    );
    assert.ok(on.some((r) => r.stairs));
    assert.ok(on.some((r) => !r.stairs));
  }
  // Az utak elég sűrűn mintavételezett vonalláncok.
  for (const road of LAYOUT.roads)
    for (let i = 1; i < road.length; i++)
      assert.ok(
        Math.hypot(road[i][0] - road[i - 1][0], road[i][1] - road[i - 1][1]) <=
          0.25 + 1e-9,
      );
});

test("szintek magassága", () => {
  newTown();
  for (const t of LAYOUT.terraces) {
    const [x, y] = center(t.rect);
    assert.equal(groundH(x, y), t.level * 0.54);
    assert.equal(levelAt(x, y), t.level);
  }
});

test("rámpa lejtése", () => {
  newTown();
  for (const ramp of LAYOUT.ramps) {
    const s = rampSamples(ramp);
    assert.ok(Math.abs(groundH(s[0].x, s[0].y) - ramp.from * LEVEL_H) < 0.01);
    const last = s.at(-1);
    assert.ok(Math.abs(groundH(last.x, last.y) - ramp.to * LEVEL_H) < 0.01);
    for (let i = 1; i < s.length; i++) {
      const d = Math.abs(
        groundH(s[i].x, s[i].y) - groundH(s[i - 1].x, s[i - 1].y),
      );
      assert.ok(d <= 0.05 / 6 + 1e-9, `rámpa ${ramp.rect}: ${d}`);
    }
    const [cx, cy] = center(ramp.rect);
    assert.equal(levelAt(cx, cy), null);
  }
});

test("a fal megállít, a rámpa átenged", () => {
  newTown();
  const walls = wallSegments();
  assert.ok(walls.length > 0);
  const [x0, y0, x1, y1] = walls[0],
    mx = (x0 + x1) / 2,
    my = (y0 + y1) / 2,
    len = Math.hypot(x1 - x0, y1 - y0),
    nx = -(y1 - y0) / len,
    ny = (x1 - x0) / len;
  const a = { x: mx + nx * 0.05, y: my + ny * 0.05 },
    b = { x: mx - nx * 0.05, y: my - ny * 0.05 };
  assert.equal(canMove(a, b, false), false);
  assert.equal(canMove(b, a, true), false);
  for (const ramp of LAYOUT.ramps.filter((r) => !r.stairs)) {
    const s = rampSamples(ramp);
    for (let i = 1; i < s.length; i++) {
      assert.equal(canMove(s[i - 1], s[i], true), true);
      assert.equal(canMove(s[i], s[i - 1], true), true);
    }
  }
});

test("lépcsőn csak gyalog", () => {
  newTown();
  const stairs = LAYOUT.ramps.filter((r) => r.stairs);
  assert.ok(stairs.length >= 2);
  for (const ramp of stairs) {
    const [cx, cy] = center(ramp.rect),
      a = { x: cx, y: cy },
      b = ramp.axis == "x" ? { x: cx + 0.05, y: cy } : { x: cx, y: cy + 0.05 };
    assert.equal(canMove(a, b, true), false);
    assert.equal(canMove(a, b, false), true);
  }
});

test("telkek egy szinten", () => {
  newTown();
  for (const lot of LAYOUT.lots) {
    const [ex, ey] = extent(lot),
      levels = [
        [-ex, -ey],
        [ex, -ey],
        [-ex, ey],
        [ex, ey],
      ].map(([dx, dy]) => levelAt(lot.x + dx * 0.999, lot.y + dy * 0.999));
    assert.notEqual(levels[0], null, `telek (${lot.x}, ${lot.y})`);
    assert.ok(
      levels.every((l) => l === levels[0]),
      `telek (${lot.x}, ${lot.y}): ${levels}`,
    );
  }
});

test("telkek az úttól és egymástól távol", () => {
  newTown();
  for (const lot of LAYOUT.lots) {
    const [ex, ey] = extent(lot);
    for (const road of LAYOUT.roads)
      for (const [x, y] of roadSamples(road, 0.05))
        assert.ok(
          Math.hypot(
            Math.max(0, Math.abs(x - lot.x) - ex),
            Math.max(0, Math.abs(y - lot.y) - ey),
          ) >=
            0.91 - 1e-9,
          `telek (${lot.x}, ${lot.y}) a járdán: (${x}, ${y})`,
        );
    assert.ok(
      Math.abs(lot.x) + ex <= MAP_HALF && Math.abs(lot.y) + ey <= MAP_HALF,
    );
    for (const other of LAYOUT.lots)
      if (other != lot) {
        const [ox, oy] = extent(other);
        assert.ok(
          Math.abs(other.x - lot.x) >= ex + ox - 1e-9 ||
            Math.abs(other.y - lot.y) >= ey + oy - 1e-9,
          `átfedő telkek (${lot.x}, ${lot.y}) és (${other.x}, ${other.y})`,
        );
      }
  }
});

test("oszlop, akna, fa nem a falon", () => {
  newTown();
  for (const [x, y] of [...LAYOUT.poles, ...LAYOUT.pits]) {
    const base = levelAt(x, y);
    assert.notEqual(base, null, `(${x}, ${y}) rámpán`);
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8;
      for (const r of [0.15, 0.3])
        assert.equal(
          levelAt(x + r * Math.cos(a), y + r * Math.sin(a)),
          base,
          `(${x}, ${y})`,
        );
    }
  }
});

test("utak folytonosak", () => {
  newTown();
  for (const road of LAYOUT.roads) {
    const s = roadSamples(road, 0.1);
    for (let i = 1; i < s.length; i++) {
      const step = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]),
        d = Math.abs(groundH(...s[i]) - groundH(...s[i - 1]));
      assert.ok(d <= step / 6 + 1e-9, `út (${s[i]}): ${d}`);
    }
  }
});

test("központ távol", () => {
  newTown();
  const [hx, hy] = LAYOUT.hub;
  const nearest = Math.min(
    ...LAYOUT.lots.map((l) => Math.hypot(l.x - hx, l.y - hy)),
  );
  assert.ok(nearest >= 5.5, `${nearest}`);
  assert.equal(levelAt(hx, hy), 0);
  // Oszlopsor vezet a központtól a lakott rész felé.
  assert.ok(
    LAYOUT.poles.some(([x, y]) => Math.hypot(x - hx, y - hy) < 3),
    "oszlop a központ mellett",
  );
});

test("kezdőhely: a furgon a központ előtt áll, az úton és a járdán kívül", () => {
  newTown();
  const { me, van, angle } = LAYOUT.spawn,
    [hx, hy] = LAYOUT.hub;
  assert.ok(Math.hypot(van.x - hx, van.y - hy) < 1.1, "a központnál");
  assert.ok(van.x < hx, "az út felőli, ajtós oldalon");
  for (const p of [me, ...vanCorners(van, van.a)]) {
    assert.ok(nearestRoad(p.x, p.y) > 0.91, `(${p.x}, ${p.y}) úton, járdán`);
    assert.equal(onStairs(p.x, p.y), false);
  }
  for (let i = 0; i < 5; i++) {
    town.freshLevel("hard");
    assert.ok(vanPenetration(van, van.a) <= 0, "szabad hely");
  }
  // a szerelő a hátsó ajtó mögött, a furgon felé fordulva indul
  const c = Math.cos(van.a),
    s = Math.sin(van.a),
    dx = me.x - van.x,
    dy = me.y - van.y;
  assert.ok(rearZone(dx * c + dy * s, -dx * s + dy * c), "a hátsó ajtónál");
  assert.equal(angle, van.a);
  assert.equal(G.angle, angle);
});

test("panelház tömbje sík és szabad", () => {
  newTown();
  // A hosszú tömb (4,5 × 1,3) teljes alapterülete egy szinten van, az úttól és a járdától szabadon.
  for (const lot of LAYOUT.lots.filter((l) => l.kind == "panel"))
    for (let dx = -2.25; dx <= 2.25 + 1e-9; dx += 0.25)
      for (const dy of [-0.65, 0, 0.65]) {
        const x = lot.x + dx,
          y = lot.y + dy;
        assert.equal(levelAt(x, y), levelAt(lot.x, lot.y), `(${x}, ${y})`);
        assert.ok(nearestRoad(x, y) >= 0.91, `(${x}, ${y}) a járdán`);
      }
});
