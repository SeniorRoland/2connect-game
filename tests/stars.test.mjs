// Csillagos esti égbolt: valódi égi koordináták, a magyarországi
// szélességről látott állás a valós (injektált) idő szerint, csillagképek.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const S = await import("../src/stars.js");
const { LAT } = await import("../src/daytime.js");

const deg = (r) => (r * 180) / Math.PI;
const altitude = (v) => deg(Math.asin(v.z));

test("csillagidő: a J2000 epochán 280,46° + a földrajzi hosszúság", () => {
  const lst = S.siderealDeg(new Date(Date.UTC(2000, 0, 1, 12)));
  assert.ok(Math.abs(lst - (280.46 + 19)) < 0.01, "" + lst);
  // egy csillagnap (23 ó 56 p 4 mp) múlva ugyanott
  const day = S.siderealDeg(new Date(Date.UTC(2000, 0, 2, 11, 56, 4)));
  assert.ok(Math.abs(day - lst) < 0.05);
});

test("a Sarkcsillag mindig északon, a szélességnek megfelelő magasan áll", () => {
  const polaris = S.CONSTELLATIONS[1].stars[0];
  for (const h of [0, 6, 12, 18]) {
    const v = S.starDirection(
      polaris[1],
      polaris[2],
      new Date(Date.UTC(2026, 11, 20, h)),
    );
    assert.ok(Math.abs(altitude(v) - deg(LAT)) < 1, "magasság: " + altitude(v));
    assert.ok(v.y > 0 && Math.abs(v.x) < 0.02, "észak felé");
    assert.ok(Math.abs(Math.hypot(v.x, v.y, v.z) - 1) < 1e-9);
  }
});

test("téli estén az Orion fent van, nyári estén a horizont alatt", () => {
  const rigel = S.CONSTELLATIONS[3].stars[6],
    winter = S.starDirection(
      rigel[1],
      rigel[2],
      new Date(Date.UTC(2026, 0, 15, 21)),
    ),
    summer = S.starDirection(
      rigel[1],
      rigel[2],
      new Date(Date.UTC(2026, 6, 15, 21)),
    );
  assert.ok(altitude(winter) > 15, "télen: " + altitude(winter));
  assert.ok(altitude(summer) < 0, "nyáron: " + altitude(summer));
});

test("csillagképek: érvényes vonalak, ismert nevek, halvány háttércsillagok", () => {
  const names = S.CONSTELLATIONS.map((c) => c.name);
  for (const n of ["Göncölszekér", "Kis Göncöl", "Kassziopeia", "Orion"])
    assert.ok(names.includes(n));
  for (const c of S.CONSTELLATIONS)
    for (const [i, j] of c.lines)
      assert.ok(c.stars[i] && c.stars[j] && i != j, c.name);
  const bg = S.backgroundStars();
  assert.deepEqual(bg, S.backgroundStars(), "determinisztikus");
  assert.ok(
    bg.every(
      ([, ra, dec, mag]) =>
        ra >= 0 && ra < 24 && Math.abs(dec) <= 90 && mag > 3.5,
    ),
  );
});

test("láthatóság: sötétben teljes, szürkületben halványodik, nappal nincs", () => {
  assert.equal(S.starAlpha(0), 1);
  assert.ok(S.starAlpha(0.2) > 0 && S.starAlpha(0.2) < 1);
  assert.equal(S.starAlpha(0.5), 0);
  assert.equal(S.starAlpha(1), 0);
});

test("hullócsillag: sötétben 1–3 percenként, kb. 1 másodpercig, determinisztikusan", () => {
  let count = 0,
    was = false,
    run = 0,
    longest = 0;
  for (let t = 0; t < 3600; t += 0.05) {
    const m = S.meteorAt(t, 1);
    if (m && !was) count++;
    run = m ? run + 0.05 : 0;
    longest = Math.max(longest, run);
    was = !!m;
    if (m) {
      assert.ok(m.fade >= 0 && m.fade <= 1);
      assert.ok(
        m.head.z > 0.2 && m.tail.z > m.head.z - 0.01,
        "fentről lefelé, a horizont fölött",
      );
      assert.deepEqual(S.meteorAt(t, 1), m);
    }
  }
  assert.ok(count >= 20 && count <= 60, "" + count);
  assert.ok(longest <= 1.2, "" + longest);
});

test("hullócsillag: nappal (sötétség 0) nincs", () => {
  for (let t = 0; t < 600; t += 0.1) assert.equal(S.meteorAt(t, 0), null);
});
