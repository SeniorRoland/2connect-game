import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT } = await import("../src/layout.js");
const { groundH, wallSegments } = await import("../src/terrain.js");

const hs = () => G.g.nodes.filter((n) => n.t == "H");
const kinds = (kind) => hs().filter((n) => n.kind == kind);

test("mix: házak, társasházak és panelházak aránya", () => {
  assert.deepEqual(town.mix(1), { houses: 1, flats: 0, panels: 0 });
  assert.equal(town.mix(5).panels, 0);
  assert.deepEqual(town.mix(6), { houses: 4, flats: 1, panels: 1 });
  assert.deepEqual(town.mix(20), { houses: 12, flats: 5, panels: 3 });
  for (let count = 1; count <= 20; count++) {
    const m = town.mix(count);
    assert.equal(m.houses + m.flats + m.panels, count);
  }
});

test("fresh(20): új település, a H-k külön telken, a telek típusa szerint", () => {
  town.fresh(20);
  assert.equal(G.g.townGeometry, 3);
  const houses = hs();
  assert.equal(houses.length, 20);
  assert.equal(new Set(houses.map((n) => n.lot)).size, 20);
  for (const n of houses) {
    const lot = LAYOUT.lots[n.lot];
    assert.ok(lot, n.id);
    assert.equal(n.kind, lot.kind);
    assert.deepEqual([n.x, n.y], [lot.x, lot.y]);
    if (n.kind == "house") {
      assert.equal(n.apartments, 1);
      assert.ok(n.houseSize > 0);
    } else assert.equal(n.houseSize, undefined);
    if (n.kind == "flat") assert.ok([4, 6, 8].includes(n.apartments));
    if (n.kind == "panel")
      assert.ok(
        n.apartments >= 8 && n.apartments <= 20 && n.apartments % 2 == 0,
        String(n.apartments),
      );
  }
  assert.deepEqual(
    {
      houses: kinds("house").length,
      flats: kinds("flat").length,
      panels: kinds("panel").length,
    },
    town.mix(20),
  );
  const k = G.g.nodes.find((n) => n.t == "K");
  assert.deepEqual([k.x, k.y], LAYOUT.hub);
  const at = (t) => G.g.nodes.filter((n) => n.t == t).map((n) => [n.x, n.y]);
  assert.deepEqual(at("O"), LAYOUT.poles);
  assert.deepEqual(at("A"), LAYOUT.pits);
  assert.equal(G.g.roads, undefined);
  assert.equal(town.roads(), LAYOUT.roads);
});

test("fresh(3): nincs panelház-előfizető", () => {
  town.fresh(3);
  assert.equal(hs().length, 3);
  assert.equal(kinds("panel").length, 0);
});

test("készlet elég a teljes bekötéshez, és nem kevesebb a mainál", () => {
  assert.deepEqual(town.stockFor([]), {
    stock: [30, 22, 18, 14],
    boxes: 24,
    split: [14, 10, 6],
  });
  town.fresh(20);
  const multi = kinds("flat").length + kinds("panel").length;
  assert.ok(G.g.stock[3] >= multi + 4, String(G.g.stock));
  assert.ok(G.g.stock[0] >= kinds("house").length + 10, String(G.g.stock));
  [30, 22, 18, 14].forEach((min, i) => assert.ok(G.g.stock[i] >= min));
  assert.ok(G.g.boxes >= 24);
  [14, 10, 6].forEach((min, i) => {
    assert.ok(G.g.split[i] >= min);
  });
  assert.deepEqual(G.g.carried.cables, [0, 0, 0, 0]);
  assert.deepEqual(G.g.bag, [0, 0, 0]);
});

test("geometria-metrikák a település szerint", () => {
  town.fresh(8);
  assert.ok(town.roadHalf === 0.55 && town.shoulderHalf === 0.91);
  assert.equal(town.mapHalf, 14.8);
  town.freshClassic(8);
  assert.equal(G.g.townGeometry, 2);
  assert.ok(town.roadHalf === 0.5 && town.shoulderHalf === 0.71);
  assert.equal(town.mapHalf, 5.65);
});

test("kezdőhely: a szerelő és az autó az alaprajz szerint, épületen kívül", () => {
  town.fresh(8);
  assert.deepEqual(G.me, LAYOUT.spawn.me);
  assert.deepEqual(G.van, LAYOUT.spawn.van);
  assert.notEqual(G.me, LAYOUT.spawn.me);
  for (const n of G.g.nodes.filter((n) => "HK".includes(n.t)))
    for (const p of [G.me, G.van])
      assert.ok(Math.hypot(n.x - p.x, n.y - p.y) >= 0.62, n.id);
});

test("fák: telken, úton és támfalon nem állnak, fasor az utak mentén", () => {
  town.fresh(8);
  const trees = G.g.trees;
  assert.ok(trees.length > 40, String(trees.length));
  const walls = wallSegments();
  for (const [x, y] of trees) {
    assert.ok(
      Math.abs(x) <= town.mapHalf - 0.3 && Math.abs(y) <= town.mapHalf - 0.3,
    );
    for (const lot of LAYOUT.lots)
      assert.ok(
        Math.abs(x - lot.x) >= 0.9 || Math.abs(y - lot.y) >= 0.9,
        `${x},${y} telken`,
      );
    for (const road of town.roads())
      assert.ok(
        town.roadDistance(x, y, road) >= town.shoulderHalf,
        `${x},${y} úton`,
      );
    for (const [x0, y0, x1, y1] of walls)
      assert.ok(
        town.roadDistance(x, y, [
          [x0, y0],
          [x1, y1],
        ]) >= 0.3,
        `${x},${y} támfalon`,
      );
  }
});

// Régi minta: a klasszikus pálya mentése, ahogy a JSON visszaadja.
function classicSample(geometry) {
  town.freshClassic(8);
  const g = JSON.parse(JSON.stringify(G.g));
  if (geometry) g.townGeometry = geometry;
  else delete g.townGeometry;
  g.edges = [{ id: 1, a: "KP", b: "O1", k: 0 }];
  return g;
}

test("régi mentés: a 2-es változatlan, az 1-es a régi úton frissül, sík talaj", () => {
  const two = classicSample(2),
    before = JSON.parse(JSON.stringify(two));
  town.fresh(8); // a metrikák előtte az új településé
  G.g = two;
  town.upgradeTown();
  town.applyGeometry();
  assert.deepEqual(G.g.nodes, before.nodes);
  assert.deepEqual(G.g.edges, before.edges);
  assert.equal(G.g.townGeometry, 2);
  assert.equal(groundH(1, 1), 0);
  assert.equal(town.mapHalf, 5.65);
  assert.equal(town.roadHalf, 0.5);
  assert.equal(town.roads(), G.g.roads);

  const one = classicSample(),
    o1 = one.nodes.find((n) => n.id == "O1"),
    { x, y } = o1;
  G.g = one;
  town.upgradeTown();
  town.applyGeometry();
  assert.equal(G.g.townGeometry, 2);
  assert.ok(
    Math.abs(o1.x - x - 0.65) < 1e-9 && Math.abs(o1.y - y - 0.65) < 1e-9,
  );
  assert.deepEqual(G.g.edges, [{ id: 1, a: "KP", b: "O1", k: 0 }]);
  assert.equal(groundH(1, 1), 0);
  assert.equal(town.mapHalf, 5.65);
});

test("a 3-as települést semmi nem migrálja", () => {
  town.fresh(8);
  const nodes = JSON.parse(JSON.stringify(G.g.nodes)),
    trees = JSON.parse(JSON.stringify(G.g.trees));
  town.upgradeTown();
  assert.deepEqual(JSON.parse(JSON.stringify(G.g.nodes)), nodes);
  assert.deepEqual(G.g.trees, trees);
  assert.equal(G.g.townGeometry, 3);
});

const { levelAt } = await import("../src/terrain.js");
const { sizes } = await import("../src/state.js");

test("freshLevel: házszám és összetétel", () => {
  const count = (kind) => kinds(kind).length;
  town.freshLevel("easy");
  assert.equal(G.g.difficulty, "easy");
  assert.deepEqual([hs().length, count("flat"), count("panel")], [6, 1, 0]);
  town.freshLevel("normal");
  assert.equal(G.g.difficulty, "normal");
  const m = town.mix(12);
  assert.deepEqual(
    [hs().length, count("house"), count("flat"), count("panel")],
    [12, m.houses, m.flats, m.panels],
  );
  town.freshLevel("hard");
  assert.equal(G.g.difficulty, "hard");
  assert.deepEqual([hs().length, count("flat"), count("panel")], [20, 5, 4]);
});

test("easy: típusonként a KP-hoz legközelebbi telkek", () => {
  town.freshLevel("easy");
  const hub = LAYOUT.hub,
    d = (lot) => Math.hypot(lot.x - hub[0], lot.y - hub[1]);
  for (const [kind, n] of [
    ["house", 5],
    ["flat", 1],
  ]) {
    const want = LAYOUT.lots
      .map((lot, i) => ({ lot, i }))
      .filter(({ lot }) => lot.kind == kind)
      .sort((a, b) => d(a.lot) - d(b.lot))
      .slice(0, n)
      .map(({ i }) => i)
      .sort((a, b) => a - b);
    assert.deepEqual(
      kinds(kind)
        .map((h) => h.lot)
        .sort((a, b) => a - b),
      want,
      kind,
    );
  }
});

test("hard: minden szinten van előfizető", () => {
  town.freshLevel("hard");
  assert.deepEqual(
    [...new Set(hs().map((h) => levelAt(h.x, h.y)))].sort(),
    [0, 1, 2],
  );
});

test("a készlet a terv + tartalék", () => {
  for (const level of ["easy", "normal", "hard"]) {
    town.freshLevel(level);
    const { reserve, spare } = town.LEVELS[level],
      t = G.g.plan.totals,
      check = (have, plan, what) =>
        assert.equal(
          have,
          plan > 0
            ? Math.max(Math.ceil(plan * (1 + reserve)), plan + 1)
            : spare,
          level + " " + what,
        );
    t.cables.forEach((p, k) => check(G.g.stock[k], p, "kábel " + k));
    check(G.g.boxes, t.boxes, "doboz");
    t.split.forEach((p, i) => check(G.g.split[i], p, "osztó " + sizes[i]));
    assert.ok(!("splitFBT" in G.g), "egyfajta osztó van");
  }
});

// Fák fajtával: [x, y, méret, fajta]; 0 lombos, 1 kis, 2 közepes, 3 óriásfenyő.
test("több fa, különböző méretű fenyők és egyetlen óriásfenyő", () => {
  town.fresh(8);
  const trees = G.g.trees,
    kind = (k) => trees.filter((t) => t[3] == k);
  assert.ok(trees.length >= 140, String(trees.length));
  assert.ok(kind(0).length > 30, "lombos");
  assert.ok(kind(1).length > 10, "kis fenyő");
  assert.ok(kind(2).length > 10, "közepes fenyő");
  assert.equal(kind(3).length, 1, "óriásfenyő");
  assert.equal(G.g.treeLayout, 2);
  const [gx, gy] = kind(3)[0];
  for (const [x, y, , k] of trees)
    if (k != 3) assert.ok(Math.hypot(x - gx, y - gy) >= 1.2, "az óriás körül");
  for (const lot of LAYOUT.lots)
    assert.ok(Math.abs(gx - lot.x) >= 1.4 || Math.abs(gy - lot.y) >= 1.4);
});

test("régi (treeLayout 1) mentés: a régi fák megmaradnak, fajtát kapnak, újak jönnek", async () => {
  const old = JSON.parse(
    (await import("node:fs")).readFileSync(
      new URL("./fixtures/field3-noplan.json", import.meta.url),
      "utf8",
    ),
  ).g;
  assert.equal(old.treeLayout, 1);
  const before = old.trees.map((t) => t.slice());
  assert.ok(before.every((t) => t.length == 3));
  town.fresh(8);
  G.g = old;
  town.upgradeTown();
  town.applyGeometry();
  town.upgradeTrees();
  assert.equal(G.g.treeLayout, 2);
  // a KP előtti (kpFront) és az utólag épült lépcsők helyén álló fa kikerül,
  // a többi régi fa sorrendben megmarad
  const onStairs = (x, y) =>
    LAYOUT.ramps.some(
      ({ stairs, rect: [x0, y0, x1, y1] }) =>
        stairs && x > x0 - 0.3 && x < x1 + 0.3 && y > y0 - 0.3 && y < y1 + 0.3,
    );
  const [hx, hy] = LAYOUT.hub,
    staying = before
      .map((t, i) => [t, i])
      .filter(([[x, y]]) => !town.kpFront(x - hx, y - hy) && !onStairs(x, y));
  assert.equal(before.filter(([x, y]) => onStairs(x, y)).length, 1);
  assert.ok(staying.length >= before.length - 3);
  const kept = G.g.trees.slice(0, staying.length);
  staying.forEach(([[x, y, k]], j) => {
    assert.deepEqual(kept[j].slice(0, 3), [x, y, k]);
    assert.equal(kept[j][3], j % 3 == 0 ? 2 : 0, "a régi rajz fajtája");
  });
  assert.ok(G.g.trees.length > before.length + 40);
  assert.equal(G.g.trees.filter((t) => t[3] == 3).length, 1);
  town.upgradeTrees(); // másodszor nem ültet
  assert.equal(G.g.trees.filter((t) => t[3] == 3).length, 1);
});

test("a KP előtt (az út felőli oldalán) nem áll fa, a régi mentésből is kikerül", async () => {
  const town = await import("../src/town.js");
  const { LAYOUT } = await import("../src/layout.js");
  town.fresh(8);
  const [hx, hy] = LAYOUT.hub;
  for (const [dx, dy] of [
    [-0.6, -1.0],
    [-1.2, 0],
    [-0.9, 1.1],
    // az alapkamera felőli (kisebb y) oldal is: a néző és a KP között
    [-0.62, -2.0],
    [0.22, -2.43],
  ])
    assert.equal(town.treeAllowed(hx + dx, hy + dy, []), false, `${dx};${dy}`);
  assert.ok(
    G.g.trees.every(
      ([x, y]) => !(x > hx - 1.7 && x < hx && Math.abs(y - hy) < 1.3),
    ),
  );
  G.g.trees.push([hx - 0.6, hy - 1.0, 0.8, 0]);
  town.cleanTrees();
  assert.ok(!G.g.trees.some(([x, y]) => x == hx - 0.6 && y == hy - 1.0));
  // máshol, a KP-tól távolabb továbbra is lehet fa
  assert.ok(G.g.trees.some(([x, y]) => Math.hypot(x - hx, y - hy) < 4));
});
