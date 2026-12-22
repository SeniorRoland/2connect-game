// Első lépések (tutor.js): a kártyát követve az első ház bekötődik.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const store = {};
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: Object.assign(store, {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => (store[k] = String(v)),
  }),
});
const { G, sizes } = await import("../src/state.js");
const town = await import("../src/town.js");
const N = await import("../src/network.js");
const E = await import("../src/equipment.js");
const tray = await import("../src/tray.js");
const T = await import("../src/tutor.js");
const start = await import("../src/start.js");
const { menu } = await import("../src/menu.js");
const { actions } = await import("../src/actions.js");
const { ui } = await import("../src/state.js");

function fresh(level = "easy") {
  town.freshLevel(level);
  G.near = null;
  G.view = "play";
  T.startTutor();
}
// A kártya utasításának végrehajtása a játék saját műveleteivel.
function obey(step) {
  const { text, at } = step;
  if (at == "van" || /Mindent felvesz/.test(text)) {
    for (const [kind, n] of [
      ["cables", 4],
      ["boxes", 1],
    ])
      for (let i = 0; i < n; i++) {
        const stock = kind == "cables" ? G.g.stock : null;
        G.g.carried[kind][i] += stock ? stock[i] : G.g.boxes;
        if (stock) stock[i] = 0;
        else G.g.boxes = 0;
      }
    sizes.forEach((_, i) => {
      G.g.carried.splitters[0][i] += G.g.split[i];
      G.g.split[i] = 0;
    });
    return;
  }
  let m;
  if ((m = /Vedd kézbe.*\[(\d)\]/.exec(text)))
    return m[1] == 5 ? E.equip("box", 0) : E.equip("cable", m[1] - 1);
  if (/^(Menj ide|Húzd el)/.test(text)) return (G.near = N.node(at));
  if (/Innen indul|másik végét|Szereld fel/.test(text)) return E.act();
  if (/Nyisd ki a kötéstálcát/.test(text)) {
    G.sel = at;
    G.chosen = "";
    return tray.tray();
  }
  const n = N.node(at),
    source = /bejövő K(\d+)/.test(text)
      ? "K" + /bejövő K(\d+)/.exec(text)[1] + "·P1·Sz1"
      : /az (S\d+) osztó/.exec(text)[1] + "·1";
  if ((m = /tegyél rá 1:(\d) osztót/.exec(text)))
    return tray.trayInstall(
      source[0] == "K" ? 1 : 2,
      source,
      sizes.indexOf(+m[1]),
      0,
    );
  if ((m = /kimenő K(\d+)/.exec(text))) {
    tray.trayPort(source, source[0] == "K" ? 0 : 2);
    return tray.trayPort("K" + m[1] + "·P1·Sz1", 1);
  }
  assert.fail("ismeretlen utasítás: " + text + " " + n?.id);
}

test("a kártyát követve az első ház él, minden pályán", () => {
  for (let i = 0; i < 12; i++) {
    fresh();
    const house = G.g.tutor,
      seen = [];
    for (let k = 0; k < 120; k++) {
      const step = T.tutorStep();
      if (step.finished) break;
      seen.push(step.text);
      assert.ok(step.done < step.total);
      assert.notEqual(seen.at(-1), seen.at(-2), "elakadt: " + step.text);
      obey(step);
    }
    assert.ok(G.active.has(house), seen.slice(-3).join("\n"));
    assert.equal(N.apartmentCount(N.node(house)), 1);
  }
});

test("eltérés: rossz kezdőpont, autó, elrontott kötés", () => {
  fresh();
  const hops = T.tutorRoute(G.g.tutor);
  assert.equal(hops[0].a, "KP");
  G.start = hops[2].a;
  assert.match(T.tutorStep().text, /Szakítsd meg: \[X\]/);
  G.start = null;
  G.ride = true;
  assert.match(T.tutorStep().text, /Szállj ki/);
  G.ride = false;
  // a kézben levő más eszköz
  G.g.carried.cables = [5, 5, 5, 5];
  G.hand = "Doboz";
  assert.match(T.tutorStep().text, /Vedd kézbe: 1×1 kábel \[1\]/);
  // a terv helyett a játékos meglévő kábele számít
  G.g.edges.push({ id: 90, a: "KP", b: hops[1].b, k: 2 });
  assert.equal(T.tutorRoute(G.g.tutor).length, hops.length - 1);
});

test("magától csak az első könnyű játékban indul; leállítás és menü", () => {
  delete store["2connect.elsolepesek"];
  town.freshLevel("normal");
  T.firstTutor("normal");
  assert.equal(G.g.tutor, undefined);
  G.view = "start";
  G.g = undefined;
  start.startGame("easy");
  assert.ok(G.g.tutor);
  T.stopTutor();
  assert.equal(G.g.tutor, undefined);
  assert.equal(T.tutorStep(), null);
  town.freshLevel("easy");
  T.firstTutor("easy");
  assert.equal(G.g.tutor, undefined);
  menu();
  assert.match(ui.innerHTML, /toggleTutor/);
  actions.toggleTutor();
  assert.ok(G.g.tutor);
  actions.toggleTutor();
  assert.equal(G.g.tutor, undefined);
});

test("nyíl: belső nézetben a nézési irányhoz, kártyaszöveg ikonokkal", () => {
  G.mode = 1;
  G.me = { x: 0, y: 0 };
  G.angle = 0;
  assert.ok(Math.abs(T.tutorArrow({ x: 2, y: 0 })) < 1e-9);
  // y lefelé nő: ez jobbra van
  assert.ok(Math.abs(T.tutorArrow({ x: 0, y: 2 }) - Math.PI / 2) < 1e-9);
  const html = T.tutorHtml("Menj ide: {A3}. Nyomd: [E].");
  assert.match(html, /<b class="at">A3<\/b>/);
  assert.match(html, /kbd/);
});
