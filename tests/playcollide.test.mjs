// A játszótér tárgyai szilárdak: a szerelő megáll előttük vagy elcsúszik
// mellettük, a furgon sem hajt rájuk; a gyerekek kikerülik, de használják
// őket; mentésből vagy témaváltáskor senki nem marad tárgyban.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT, SLED_HILL } = await import("../src/layout.js");
const { moveTo } = await import("../src/loop.js");
const PG = await import("../src/playground.js");
const P = await import("../src/population.js");
const C = await import("../src/collide.js");
const { loadSaved } = await import("../src/start.js");
const NOON = Date.UTC(2026, 5, 21, 10, 0),
  STEP = 0.02;
function setup() {
  town.fresh(8);
  G.theme = "off";
  G.clockOverride = NOON;
  G.quality = { level: 2, forced: true };
  G.view = "play";
  G.ride = false;
  G.mode = 2;
  G.van = { x: 1.7, y: 12.2, a: -Math.PI / 2 };
  G.people = [];
  G.traffic = [];
}
const walkDir = (a, n = 100) => {
  G.angle = a;
  for (let i = 0; i < n; i++)
    moveTo(
      { x: G.me.x + STEP * Math.cos(a), y: G.me.y + STEP * Math.sin(a) },
      a,
    );
};
const p = () => PG.playgroundProp();

test("minden játszótéri tárgy szilárd, a köztük levő homok járható", () => {
  setup();
  for (const [name, u, v] of [
    ["hinta", 0.6, -0.35],
    ["csúszda tornya", -0.7, 0.3],
    ["csúszda lapja", -0.3, 0.3],
    ["mérleghinta", 0.4, 0.5],
    ["homokozó", -0.75, -0.52],
    ["homokozó pereme", -0.51, -0.52],
    ["körhinta", -0.08, -0.36],
    ["bokor", 1.13, 0.83],
  ]) {
    const q = PG.toWorld(u, v, p());
    assert.ok(town.solidDistance(q.x, q.y) < 0, name);
  }
  for (const [u, v] of [
    [0, 0],
    [0.9, 0.2],
    [-0.35, -0.05],
  ]) {
    const q = PG.toWorld(u, v, p());
    assert.ok(town.solidDistance(q.x, q.y) > 0.1, "szabad: " + [u, v]);
  }
});

test("a szerelő egyik tárgyon sem megy át, és mindenhonnan el tud jönni", () => {
  setup();
  for (const [u, v] of PG.EQUIPMENT)
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8,
        c = PG.toWorld(u, v, p()),
        from = { x: c.x - Math.cos(a) * 0.6, y: c.y - Math.sin(a) * 0.6 };
      if (town.solidDistance(from.x, from.y) < 0.1) continue;
      G.me = { ...from };
      for (let i = 0; i < 100; i++) {
        walkDir(a, 1);
        assert.ok(town.solidDistance(G.me.x, G.me.y) >= 0.1 - 1e-9);
      }
      // visszafelé (vagy egy szomszédos irányban) mindig elindulhat
      const stop = { ...G.me },
        away = [0, 1, -1, 2, -2, 3, -3, 4].some((d) => {
          G.me = { ...stop };
          walkDir(a + Math.PI + (d * Math.PI) / 4, 15);
          return Math.hypot(G.me.x - stop.x, G.me.y - stop.y) > 0.2;
        });
      assert.ok(away, "beszorult: " + [u, v, k]);
    }
});

test("szemből megáll, ferdén elcsúszik; szabad homokon akadálytalan", () => {
  setup();
  // a csúszda oldalának szemből
  const s = PG.toWorld(-0.35, 0.05, p());
  G.me = { ...s };
  walkDir(Math.PI / 2, 40);
  assert.ok(Math.abs(G.me.x - s.x) < 0.02 && G.me.y - s.y < 0.13, "megáll");
  // ferdén: a lap mentén halad tovább
  G.me = { ...s };
  walkDir(Math.PI / 4, 20);
  assert.ok(G.me.x - s.x > 0.15, "elcsúszik");
  // a homokon át
  const f = PG.toWorld(0.1, 0.0, p());
  G.me = { ...f };
  walkDir(0, 30);
  assert.ok(Math.abs(G.me.x - f.x - 0.6) < 1e-6, "szabad út");
});

test("a furgon a játszótéri tárgyba nem hajt bele, mellette elfér", () => {
  setup();
  const seat = PG.toWorld(0.6, -0.35, p()),
    from = { x: seat.x + 1.1, y: seat.y },
    into = { x: seat.x + 0.6, y: seat.y };
  assert.ok(!C.vanAllows(from, into, Math.PI), "a hintába");
  const a = { x: 6, y: 11 },
    b = { x: 6.1, y: 11 };
  G.g.trees = [];
  assert.ok(C.vanAllows(a, b, 0), "szabad réten");
});

test("régi mentés: a tárgyban álló szerelő és furgon szabad helyen indul", () => {
  setup();
  const seat = PG.toWorld(0.6, -0.35, p()),
    slide = PG.toWorld(-0.5, 0.3, p());
  G.me = { ...slide };
  G.van = { x: seat.x, y: seat.y, a: 0 };
  const json = JSON.stringify({
    g: G.g,
    me: G.me,
    van: G.van,
    angle: 0,
    hand: "",
    start: null,
    mode: 2,
  });
  assert.ok(loadSaved(json));
  assert.ok(town.solidDistance(G.me.x, G.me.y) >= 0.1, "a szerelő kint");
  assert.ok(C.vanDistance(G.me.x, G.me.y) >= C.WALK_VAN_CLEAR);
  assert.ok(C.vanPenetration(G.van, G.van.a) <= 0, "a furgon kint");
  assert.ok(Math.hypot(G.me.x - slide.x, G.me.y - slide.y) < 1, "a közelben");
  // a szabad helyen álló szereplők nem mozdulnak
  const ok = { me: { x: 2.4, y: 13 }, van: { x: 1.7, y: 12.2, a: -1.5 } };
  assert.ok(loadSaved(JSON.stringify({ ...JSON.parse(json), ...ok })));
  assert.deepEqual([G.me, G.van], [ok.me, ok.van]);
});

test("témaváltás: a szánkódomb helyén álló szerelő kikerül a dombból", () => {
  setup();
  G.me = { x: SLED_HILL.x, y: SLED_HILL.y };
  P.walk(0.01);
  assert.equal(G.me.x, SLED_HILL.x, "nyáron ott a rét");
  G.theme = "on";
  P.walk(0.01);
  assert.ok(town.solidDistance(G.me.x, G.me.y) >= 0.1, "télen a domb mellett");
  G.theme = "off";
});

test("a gyerek nem száll le az eszközről, amíg más gyerek van mellette", () => {
  for (const kind of ["swing", "slide"]) {
    setup();
    G.playground = PG.freshPlayground();
    const kid = (extra) => ({
        child: true,
        area: "playground",
        speed: 0.24,
        pause: 1e9,
        ...extra,
      }),
      st = PG.STATIONS.find((x) => x.kind == kind),
      o = kid({
        x: 0,
        y: 0,
        station: st,
        playing: true,
        timer: 0,
        clock: 60,
        runs: 1,
      });
    G.people = [o];
    // egy lépés után az eszköz a helyére teszi; a másik gyerek mellette áll
    if (kind == "slide") o.clock = 3.2;
    o.timer = 1;
    PG.playKid(o, 0.01);
    const other = kid({ x: o.x + 0.04, y: o.y });
    G.people.push(other);
    o.timer = 0;
    o.clock = 60;
    for (let i = 0; i < 10; i++) PG.playKid(o, 0.05);
    assert.equal(o.playing, true, kind + ": leszállt a másik gyerek mellé");
    other.x += 1;
    PG.playKid(o, 0.05);
    PG.playKid(o, 0.05);
    assert.equal(o.playing, false, kind + ": szabad helyen sem száll le");
    // hazamenéskor nem vár
    Object.assign(o, { station: st, playing: true, timer: 5, clock: 0 });
    other.x = o.x + 0.04;
    if (kind == "swing") {
      PG.playKid(o, 0.05, true);
      assert.equal(o.playing, false);
    }
  }
});

test("az elsőbbséget kapó gyerek sem lép rá arra, aki megtorpan előtte", () => {
  setup();
  G.playground = PG.freshPlayground();
  const at = PG.toWorld(-0.35, -0.05, p()),
    to = PG.toWorld(0.0, 0.0, p()),
    a = Math.atan2(to.y - at.y, to.x - at.x),
    kid = (q) => ({ child: true, area: "playground", speed: 0.24, ...q }),
    o = kid({
      ...at,
      station: PG.STATIONS.find((x) => x.kind == "swing"),
      path: [
        [0.0, 0.0],
        [0.1, 0.0],
      ],
    }),
    // a másik épp megállt: a jelzése szerint még úton van
    other = kid({
      x: at.x + 0.12 * Math.cos(a),
      y: at.y + 0.12 * Math.sin(a),
      moving: true,
    });
  G.people = [o, other];
  for (let i = 0; i < 14; i++) {
    PG.playKid(o, 0.05);
    const d = Math.hypot(other.x - o.x, other.y - o.y);
    assert.ok(d > 0.05, "rálépett: " + d);
  }
  assert.ok(Math.hypot(o.x - at.x, o.y - at.y) > 0.03, "el sem indult");
});

test("a gyerekek kikerülik a tárgyakat és egymást, mégis játszanak rajtuk", () => {
  setup();
  G.populationMap = undefined;
  G.me = { x: -14, y: 14 };
  const used = new Set();
  let near = Infinity,
    going = 0,
    stuck = 0;
  for (let i = 0; i < 120 * 20; i++) {
    P.walk(1 / 20);
    const kids = G.people.filter((o) => o.child && o.area == "playground");
    for (const o of kids) {
      if (o.playing) used.add(o.station.kind);
      else if (o.station) {
        going++;
        if (!o.moving) stuck++;
      }
      // a tárgyban csak a saját eszközéhez lépve vagy róla lelépve lehet
      if (o.moving && !o.playing && !o.stepping)
        assert.ok(
          town.solidDistance(o.x, o.y) > 0.03,
          "átment egy tárgyon: " + [o.x, o.y],
        );
      if (o.moving && !o.playing)
        for (const q of kids)
          if (q !== o && !q.playing)
            near = Math.min(near, Math.hypot(q.x - o.x, q.y - o.y));
    }
  }
  assert.ok(used.size >= 4, [...used].join());
  // az úton csak rövid időre (egymást elengedve) állnak meg
  assert.ok(stuck < going * 0.35, `áll: ${stuck} / ${going}`);
  assert.ok(near > 0.05, "egymáson mentek át: " + near);
  assert.ok(LAYOUT.props.includes(p()));
});
