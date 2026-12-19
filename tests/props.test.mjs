import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { LAYOUT, BUILDING_FOOTPRINT, PROP_FOOTPRINT, lotSize } = await import(
  "../src/layout.js"
);
const { levelAt, rampAt } = await import("../src/terrain.js");
const town = await import("../src/town.js");

G.g = { townGeometry: 3 };
town.applyGeometry();

// A forgatott téglalap (középpont, irány, félméretek) mintapontjai 0,05-ös rácson.
function footprint({ x, y, a }, [hu, hv]) {
  const out = [],
    c = Math.cos(a),
    s = Math.sin(a);
  for (let u = -hu; u <= hu + 1e-9; u += Math.min(0.05, hu))
    for (let v = -hv; v <= hv + 1e-9; v += Math.min(0.05, hv))
      out.push([x + u * c - v * s, y + u * s + v * c]);
  return out;
}
const items = [
  ...LAYOUT.lots.map((l, i) => ({
    name: `${l.kind} telek #${i}`,
    at: l,
    size: lotSize(l),
  })),
  ...LAYOUT.props.map((p, i) => ({
    name: `${p.type} díszlet #${i}`,
    at: p,
    size: PROP_FOOTPRINT[p.type],
  })),
];

test("minden telekhez és díszlethez van alapterület", () => {
  for (const { name, size } of items)
    assert.ok(
      Array.isArray(size) && size.length == 2 && size.every((v) => v > 0),
      name,
    );
});

test("arányos épületek nagy kertben: családi ház ≈ 1,6 × 1,4, társasház ≥ 2 × 1,5", () => {
  const [hu, hv] = BUILDING_FOOTPRINT.house,
    [fu, fv] = BUILDING_FOOTPRINT.flat;
  assert.ok(hu * 2 >= 1.4 && hv * 2 >= 1.6, "családi ház");
  assert.ok(
    Math.min(fu, fv) * 2 >= 1.5 && Math.max(fu, fv) * 2 >= 2,
    "társasház",
  );
  const houses = LAYOUT.lots.filter((l) => l.kind == "house");
  assert.ok(houses.length >= 16, `családi ház telek: ${houses.length}`);
  for (const a of houses)
    for (const b of houses)
      if (a != b)
        assert.ok(
          Math.hypot(a.x - b.x, a.y - b.y) >= 3.0 - 1e-9,
          `(${a.x}, ${a.y}) és (${b.x}, ${b.y}) túl közel`,
        );
  // Az épület a telkén belül áll, körülötte kerttel.
  for (const [i, lot] of LAYOUT.lots.entries()) {
    const [su, sv] = town.facingSize(i),
      [bu, bv] = BUILDING_FOOTPRINT[lot.kind];
    assert.ok(bu <= su && bv <= sv, `${i}. telek: az épület kilóg`);
    if (lot.kind == "house")
      assert.ok(su * sv >= 2 * bu * bv, `${i}. telek: kicsi a kert`);
  }
});

test("telek és díszlet egy szinten áll, nem rámpán, lépcsőn vagy támfalon", () => {
  for (const { name, at, size } of items) {
    const points = footprint(at, size),
      level = levelAt(at.x, at.y);
    assert.notEqual(level, null, name);
    for (const [x, y] of points) {
      assert.equal(rampAt(x, y), undefined, `${name}: rámpán (${x}, ${y})`);
      assert.equal(levelAt(x, y), level, `${name}: szintváltás (${x}, ${y})`);
    }
  }
});

test("telek és díszlet nem lóg az útra vagy a járdára", () => {
  for (const { name, at, size } of items)
    for (const [x, y] of footprint(at, size))
      for (const road of town.roads())
        assert.ok(
          town.roadDistance(x, y, road) >= town.shoulderHalf,
          `${name}: úton (${x.toFixed(2)}, ${y.toFixed(2)})`,
        );
});

test("a díszletek nem lógnak telekre, a pálya szélén belül maradnak", () => {
  const lots = items.filter((i) => i.name.includes("telek"));
  for (const { name, at, size } of items) {
    for (const [x, y] of footprint(at, size))
      assert.ok(Math.abs(x) <= 15 && Math.abs(y) <= 15, `${name}: kívül`);
    if (name.includes("telek")) continue;
    for (const lot of lots) {
      const [hu, hv] = lot.size,
        c = Math.cos(lot.at.a),
        s = Math.sin(lot.at.a);
      for (const [x, y] of footprint(at, size)) {
        const dx = x - lot.at.x,
          dy = y - lot.at.y,
          u = dx * c + dy * s,
          v = -dx * s + dy * c;
        assert.ok(
          Math.abs(u) > hu || Math.abs(v) > hv,
          `${name} a(z) ${lot.name} telken`,
        );
      }
    }
  }
});

test("a fák nem lógnak épületbe vagy díszletbe (lombkorona 0,19); a kertekben is van fa", () => {
  town.fresh(8);
  assert.ok(
    G.g.trees.some(([x, y]) =>
      LAYOUT.lots.some(
        (l) =>
          l.kind == "house" &&
          Math.abs(x - l.x) < lotSize(l)[0] &&
          Math.abs(y - l.y) < lotSize(l)[1],
      ),
    ),
    "kerti fa",
  );
  const crown = 0.19,
    // Épület a telken a rajzolási irányban (u az út felé).
    building = BUILDING_FOOTPRINT;
  for (const [x, y] of G.g.trees) {
    for (const [i, lot] of LAYOUT.lots.entries()) {
      const a = town.lotFacing(i),
        [hu, hv] = building[lot.kind],
        dx = x - lot.x,
        dy = y - lot.y,
        u = dx * Math.cos(a) + dy * Math.sin(a),
        v = -dx * Math.sin(a) + dy * Math.cos(a);
      assert.ok(
        Math.abs(u) >= hu + crown || Math.abs(v) >= hv + crown,
        `fa (${x}, ${y}) a(z) ${i}. telek épületében`,
      );
    }
    for (const p of LAYOUT.props) {
      const [hu, hv] = PROP_FOOTPRINT[p.type],
        dx = x - p.x,
        dy = y - p.y,
        u = dx * Math.cos(p.a) + dy * Math.sin(p.a),
        v = -dx * Math.sin(p.a) + dy * Math.cos(p.a);
      assert.ok(
        Math.abs(u) >= hu + crown || Math.abs(v) >= hv + crown,
        `fa (${x}, ${y}) a(z) ${p.type} díszletben`,
      );
    }
  }
});

test("a telek rajzolási iránya az út felé néz, a panelház hosszanti oldala az úton", () => {
  for (const [i, lot] of LAYOUT.lots.entries()) {
    const a = town.lotFacing(i),
      ahead = Math.min(
        ...town
          .roads()
          .map((r) =>
            town.roadDistance(lot.x + Math.cos(a), lot.y + Math.sin(a), r),
          ),
      ),
      behind = Math.min(
        ...town
          .roads()
          .map((r) =>
            town.roadDistance(lot.x - Math.cos(a), lot.y - Math.sin(a), r),
          ),
      );
    assert.ok(ahead <= behind, `${i}. telek háttal az útnak`);
    if (lot.kind == "panel")
      assert.ok(Math.abs(Math.sin(a - lot.a)) > 0.99, `${i}. panelház`);
  }
});

test("az út rétegei egymástól legalább 0,004-re vannak (nem villódznak)", async () => {
  const { CURB_TOP, ASPHALT_TOP, MARK_TOP } = await import("../src/props.js");
  const tops = [0, CURB_TOP, ASPHALT_TOP, MARK_TOP];
  for (let i = 1; i < tops.length; i++)
    assert.ok(tops[i] - tops[i - 1] >= 0.004 - 1e-9, "réteg " + i);
});
