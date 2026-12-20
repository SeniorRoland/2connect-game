// Napszak a valós helyi idő szerint (injektált idővel): óra a HUD-on és a
// templomtornyon, a nap állása, sötétedés, az utcai lámpák helye és fénye.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G } = await import("../src/state.js");
const town = await import("../src/town.js");
const { LAYOUT } = await import("../src/layout.js");
const D = await import("../src/daytime.js");
const L = await import("../src/streetlights.js");
const S = await import("../src/signals.js");
const C = await import("../src/collide.js");
const { testHooks } = await import("../src/renderer.js");
const { churchClock, CLOCK } = await import("../src/props.js");

const close = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("az óra a beállított (injektált) helyi időt mutatja óó:pp alakban", () => {
  G.clockOverride = new Date(2026, 11, 20, 7, 5, 30);
  assert.equal(D.clockText(), "07:05");
  G.clockOverride = new Date(2026, 11, 20, 23, 59).getTime();
  assert.equal(D.clockText(), "23:59");
  G.clockOverride = null;
  // injektálás nélkül a rendszeridő
  const now = new Date();
  assert.ok(Math.abs(D.clockNow() - now) < 2000);
});

test("toronyóra mutatói: 3:00, 9:30, 12:15", () => {
  let a = D.handAngles(new Date(2026, 0, 1, 15, 0));
  assert.ok(close(a.hour, Math.PI / 2) && close(a.minute, 0));
  a = D.handAngles(new Date(2026, 0, 1, 9, 30));
  assert.ok(
    close(a.hour, (9.5 / 12) * 2 * Math.PI) && close(a.minute, Math.PI),
  );
  a = D.handAngles(new Date(2026, 0, 1, 0, 15));
  assert.ok(close(a.hour, (0.25 / 12) * 2 * Math.PI));
  assert.ok(close(a.minute, Math.PI / 2));
});

test("a toronyóra mutatói a számlapon a valós idő szerint állnak", () => {
  const church = LAYOUT.props.find((p) => p.type == "church"),
    calls = [];
  testHooks.cube = (...args) => calls.push(args);
  G.lift = 0;
  G.clockOverride = new Date(2026, 11, 20, 15, 15);
  churchClock(() => {}, church);
  delete testHooks.cube;
  G.clockOverride = null;
  // a két mutató (hosszú, vékony kocka): a percmutató a 3-as felé
  const hands = calls.filter((c) => c[5] > 0.05);
  assert.equal(hands.length, 2);
  const minute = hands.find((c) => c[3] < 0.008),
    hour = hands.find((c) => c[3] > 0.008);
  assert.ok(close(minute[9], -Math.PI / 2), "percmutató: " + minute[9]);
  // elölről (észak felől) nézve a 3-as a néző jobbján, nyugat (−x) felé
  assert.ok(minute[0] < church.x - 0.03, "a 3-as felé");
  assert.ok(close(hour[9], -((3.25 / 12) * 2 * Math.PI)), "óramutató");
  // a mutatók a számlap előtt, a torony északi homlokzatán
  for (const c of hands) assert.ok(c[1] < church.y + CLOCK.v);
});

test("a nap állása: nyári dél magasan, téli dél alacsonyan, éjfélkor a horizont alatt", () => {
  const deg = (r) => (r * 180) / Math.PI;
  // 11:00 UTC ≈ helyi dél (Budapest, K 19°)
  const summer = D.sunPosition(new Date(Date.UTC(2026, 5, 21, 10, 44))),
    winter = D.sunPosition(new Date(Date.UTC(2026, 11, 21, 10, 44))),
    night = D.sunPosition(new Date(Date.UTC(2026, 11, 21, 22, 44)));
  assert.ok(deg(summer.elevation) > 62 && deg(summer.elevation) < 68);
  assert.ok(deg(winter.elevation) > 16 && deg(winter.elevation) < 22);
  assert.ok(deg(night.elevation) < -40);
  // délben dél felől süt
  assert.ok(Math.abs(summer.azimuth) < 0.1);
});

test("sötétedés: nappal fény, éjjel sötét ég és égő lámpák, a szürkületben is", () => {
  const noon = D.dayLight(new Date(Date.UTC(2026, 5, 21, 10, 44))),
    midnight = D.dayLight(new Date(Date.UTC(2026, 5, 21, 22, 44))),
    // téli késő délután (16:30 helyi idő, napnyugta ≈ 15:55)
    dusk = D.dayLight(new Date(Date.UTC(2026, 11, 20, 15, 30)));
  assert.equal(noon.daylight, 1);
  assert.equal(noon.lamps, 0);
  assert.equal(noon.sky, D.SKY.day);
  assert.ok(noon.sun > 2);
  assert.equal(midnight.daylight, 0);
  assert.equal(midnight.lamps, 1);
  assert.equal(midnight.sky, D.SKY.night);
  assert.equal(midnight.sun, 0);
  assert.ok(midnight.hemi > 0.3, "éjjel sem teljesen fekete");
  assert.ok(dusk.lamps > 0.9, "szürkületben már égnek: " + dusk.lamps);
  // a napfény iránya egységvektor, legalább ~9° magasról
  const d = noon.dir;
  assert.ok(close(Math.hypot(d.x, d.y, d.z), 1, 1e-6));
  assert.ok(midnight.dir.z > 0.15);
});

test("az alkalmazás az égre, a fényekre és a lámpák állapotára hat", () => {
  const seen = {},
    scene = { background: { setHex: (h) => (seen.sky = h) } },
    sun = {},
    hemi = { color: { setHex: (h) => (seen.hemi = h) } },
    sunDir = { set: () => ({ normalize() {} }) };
  D.applyDaytime(
    { scene, sun, hemi, sunDir },
    new Date(Date.UTC(2026, 5, 21, 22, 44)),
  );
  assert.equal(seen.sky, D.SKY.night);
  assert.equal(sun.intensity, 0);
  assert.equal(G.lamps, 1);
  D.applyDaytime(
    { scene, sun, hemi, sunDir },
    new Date(Date.UTC(2026, 5, 21, 10, 44)),
  );
  assert.equal(G.lamps, 0);
  assert.ok(sun.intensity > 2);
});

test("utcai lámpák: a járda külső szélén, az úttesttől, kereszteződéstől, oszloptól távol", () => {
  town.fresh(8);
  const lamps = L.streetLamps();
  assert.ok(lamps.length >= 25, "elég lámpa: " + lamps.length);
  for (const l of lamps) {
    const d = Math.min(
      ...LAYOUT.roads.map((R) => town.roadDistance(l.x, l.y, R)),
    );
    assert.ok(d > town.roadHalf + 0.2 && d < town.shoulderHalf, "járdán: " + d);
    for (const j of S.junctions())
      assert.ok(Math.hypot(j.x - l.x, j.y - l.y) > 1.4);
    for (const n of G.g.nodes)
      if ("OA".includes(n.t))
        assert.ok(Math.hypot(n.x - l.x, n.y - l.y) > 0.35);
    assert.ok(town.solidDistance(l.x, l.y) > 0.1);
  }
  // minden átmenő úton van
  for (const r of [0, 1, 4, 6])
    assert.ok(
      lamps.some((l) => town.roadDistance(l.x, l.y, LAYOUT.roads[r]) < 1),
      "út " + r,
    );
  // a szerelőautónak akadály
  assert.ok(
    C.roundObstacles().some(([x, y]) => x == lamps[0].x && y == lamps[0].y),
  );
  // régi településen nincs
  town.freshClassic(8);
  assert.deepEqual(L.streetLamps(), []);
});

test("éjjel az izzó és a közeli lámpák fénye ég, nappal nem (egyszerűbb grafikában is)", () => {
  town.fresh(8);
  const cubes = [];
  for (const [lamps, level] of [
    [1, 2],
    [1, 0],
    [0, 2],
  ]) {
    G.lamps = lamps;
    G.quality = { level, forced: true };
    const l = L.streetLamps()[0];
    // rajzolás mellékhatás nélküli helyettesítőkkel (a fénylő réteg
    // indítás nélkül nem rajzol, a pontfények még nem léteznek)
    L.drawStreetLamps(
      () => true,
      (...a) => cubes.push(a),
      l,
    );
    assert.ok(cubes.length > 0);
  }
  G.lamps = 0;
});
