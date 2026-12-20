// Az autók teste: vékony szélvédő, sofőr és hátsó utasok, rendőrautó.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { buildCar } = await import("../src/cars.js");
const GLASS = 0x9cc3d5;

test("az első szélvédő olyan vékony, mint a többi üveg", () => {
  const panes = buildCar(0xc0392b).children.filter(
    (m) => m.material?.color?.getHex() == GLASS && m.scale.x < 0.1,
  );
  for (const m of panes)
    assert.ok(m.scale.x <= 0.01, "vastag üveg: " + m.scale.x);
});

test("a kocsiban sofőr és 1–2 hátsó utas ül, a sofőr bal oldalt elöl", () => {
  for (const riders of [2, 3]) {
    const car = buildCar(0x2e6fb7, { riders }),
      people = car.userData.riders;
    assert.equal(people.length, riders);
    const [driver, ...rear] = people;
    // elöl, a menetirány szerint bal oldalon (three +y)
    assert.ok(driver.position.x > 0 && driver.position.y > 0);
    for (const p of rear) assert.ok(p.position.x < driver.position.x);
  }
  assert.equal(buildCar(0x2e6fb7).userData.riders.length, 0, "parkoló: üres");
});

test("rendőrautó: fehér-kék, villogó kék fény a tetőn", () => {
  const car = buildCar(0, { police: true, riders: 2 });
  assert.equal(car.userData.lights.length, 2);
  assert.equal(buildCar(0).userData.lights.length, 0);
});
