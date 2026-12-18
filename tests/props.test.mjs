import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const { LAYOUT, LOT_FOOTPRINT, PROP_FOOTPRINT, BUILD_SCALE } = await import(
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
    size: LOT_FOOTPRINT[l.kind],
  })),
  ...LAYOUT.props.map((p, i) => ({
    name: `${p.type} díszlet #${i}`,
    at: p,
    size: PROP_FOOTPRINT[p.type],
  })),
];

test("az épületek ×1,5-esek, minden telekhez és díszlethez van alapterület", () => {
  assert.equal(BUILD_SCALE, 1.5);
  for (const { name, size } of items)
    assert.ok(
      Array.isArray(size) && size.length == 2 && size.every((v) => v > 0),
      name,
    );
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

test("a fák nem lógnak épületbe vagy díszletbe (lombkorona 0,19)", () => {
  town.fresh(8);
  const crown = 0.19,
    // Épület a telken: családi ház / társasház / panelház rajzolt mérete.
    building = { house: [0.36, 0.36], flat: [0.45, 0.45], panel: [2.32, 0.72] };
  for (const [x, y] of G.g.trees) {
    for (const [i, lot] of LAYOUT.lots.entries()) {
      const a = lot.kind == "panel" ? town.lotFacing(i) : 0,
        [hu, hv] =
          lot.kind == "panel"
            ? [building.panel[1], building.panel[0]]
            : building[lot.kind],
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
