import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const start = await import("../src/start.js");

const memory = (init = {}) => {
  const data = { ...init };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => (data[k] = String(v)),
    data,
  };
};
const throwing = {
  getItem() {
    throw new Error("tiltva");
  },
  setItem() {
    throw new Error("tiltva");
  },
};

test("eredmények: a legújabb elöl, legfeljebb 10, a bemenet változatlan", () => {
  let list = [];
  for (let i = 0; i < 11; i++) list = start.addResult(list, { xp: i });
  assert.equal(list.length, 10);
  assert.equal(list[0].xp, 10);
  const before = [{ xp: 1 }];
  start.addResult(before, { xp: 2 });
  assert.deepEqual(before, [{ xp: 1 }]);
});

test("eredmények olvasása: sérült érték és tiltott tár üres listát ad", () => {
  assert.equal(start.RESULTS_KEY, "2connect.eredmenyek");
  for (const bad of ["x{", "{}", '"szöveg"'])
    assert.deepEqual(
      start.readResults(memory({ [start.RESULTS_KEY]: bad })),
      [],
    );
  assert.deepEqual(start.readResults(memory()), []);
  assert.deepEqual(start.readResults(throwing), []);
  // beágyazott oldal: már a localStorage olvasása kivételt dob
  const saved = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    get() {
      throw new Error("SecurityError");
    },
  });
  try {
    assert.deepEqual(start.readResults(), []);
    assert.doesNotThrow(() => start.writeResults([]));
  } finally {
    if (saved) Object.defineProperty(globalThis, "localStorage", saved);
    else delete globalThis.localStorage;
  }
  assert.doesNotThrow(() => start.writeResults([{ xp: 1 }], throwing));
  const store = memory();
  start.writeResults([{ xp: 3 }], store);
  assert.deepEqual(start.readResults(store), [{ xp: 3 }]);
});

test("szintenként a legkisebb költség % a legjobb, holtversenyben a régebbi", () => {
  assert.deepEqual(
    start.bestByLevel([
      { level: "easy", percent: 120 },
      { level: "easy", percent: 105 },
      { level: "hard", percent: 130 },
    ]),
    { easy: 1, hard: 2 },
  );
  assert.deepEqual(
    start.bestByLevel([
      { level: "normal", percent: 110 },
      { level: "normal", percent: 110 },
    ]),
    { normal: 1 },
  );
});

test("folytatás: kész vagy hiányzó mentésnél nincs, egyébként összegzés", () => {
  assert.equal(start.resumeInfo(null), null);
  assert.equal(start.resumeInfo({}), null);
  assert.equal(start.resumeInfo({ g: { won: true, nodes: [] } }), null);
  assert.deepEqual(
    start.resumeInfo(
      {
        g: {
          town: "Alsó",
          difficulty: "normal",
          nodes: [{ t: "H" }, { t: "H" }, { t: "O" }],
          progress: { xp: 40 },
        },
      },
      1,
    ),
    { town: "Alsó", level: "normal", active: 1, total: 2, xp: 40 },
  );
});

test("játékidő formázása", () => {
  assert.equal(start.formatTime(null), "–");
  assert.equal(start.formatTime(undefined), "–");
  assert.equal(start.formatTime(725000), "12:05");
  assert.equal(start.formatTime(3723000), "1:02:03");
});

test("győzelemkor egyszer íródik eredmény, a költség % a tervhez mérve", async () => {
  const { G } = await import("../src/state.js");
  const { freshLevel } = await import("../src/town.js");
  const planner = await import("../src/planner.js");
  const { trace } = await import("../src/network.js");
  const { costPercent } = await import("../src/menu.js");
  freshLevel("normal");
  G.g = planner.buildPlan(G.g, G.g.plan);
  trace();
  assert.equal(costPercent(), 100);
  G.g.progress = { xp: 77 };
  G.g.playMs = 61000;
  const store = memory();
  start.recordWin(store);
  start.recordWin(store);
  const list = start.readResults(store);
  assert.equal(list.length, 1);
  assert.equal(list[0].level, "normal");
  assert.equal(list[0].town, G.g.town);
  assert.equal(list[0].xp, 77);
  assert.equal(list[0].percent, 100);
  assert.equal(list[0].playMs, 61000);
  assert.ok(!isNaN(Date.parse(list[0].date)));
});

test("kezdőképernyő: szintkártyák, folytatás, eredménytábla, escape", async () => {
  const { G } = await import("../src/state.js");
  const store = memory({
    [start.RESULTS_KEY]: JSON.stringify([
      {
        date: "2026-12-20T10:00:00.000Z",
        level: "easy",
        town: "<b>Rossz</b>",
        xp: 10,
        percent: 104,
        playMs: null,
      },
    ]),
  });
  const html = start.startHtml(
    { town: "Alsó", level: "normal", active: 3, total: 12, xp: 40 },
    start.readResults(store),
  );
  for (const level of ["easy", "normal", "hard"])
    assert.match(html, new RegExp(`data-action="startGame"[^>]*${level}`));
  assert.match(html, /data-action="resumeGame"/);
  assert.match(html, /3 \/ 12 ház/);
  assert.match(html, /&lt;b&gt;Rossz/);
  assert.doesNotMatch(html, /<b>Rossz/);
  assert.match(html, /104%/);
  const empty = start.startHtml(null, []);
  assert.doesNotMatch(empty, /resumeGame/);
  assert.match(empty, /Még nincs befejezett játék/);
  // félbehagyott játék mellett az új játék megerősítést kér
  assert.match(
    start.confirmHtml("hard", { town: "Alsó" }),
    /startGame[^>]*hard[^>]*true/,
  );
  G.view = "play";
});

test("eredmények: a nem objektum elemek kimaradnak, a kezdőképernyő nem áll le", () => {
  const store = memory({ [start.RESULTS_KEY]: '[null, 5, "x", {"xp": 1}]' });
  assert.deepEqual(start.readResults(store), [{ xp: 1 }]);
  assert.doesNotThrow(() => start.startHtml(null, start.readResults(store)));
});

test("játékidő: csak az új (playMs-es) mentésnél nő, a régi „–” marad", () => {
  const old = {};
  start.addPlayTime(old, 0.5);
  assert.equal(old.playMs, undefined);
  const fresh = { playMs: 1000 };
  start.addPlayTime(fresh, 0.5);
  assert.equal(fresh.playMs, 1500);
  // hosszú szünet (rejtett lap) nem számít
  start.addPlayTime(fresh, 5);
  assert.equal(fresh.playMs, 1500);
});

test("kezdőképernyő: a verziószám látszik, ismeretlen verziónál kimarad", () => {
  assert.match(
    start.startHtml(null, [], false, "1.2.3"),
    /<span class="version"[^>]*>v1\.2\.3<\/span>/,
  );
  assert.doesNotMatch(start.startHtml(null, [], false, ""), /class="version"/);
});

test("kezdőképernyő: a szintkártyán a nehézséget 1–3 házikó-ikon jelzi, egy sorban", () => {
  const html = start.startHtml(null, []),
    cards = html.split('<div class="level-card">').slice(1);
  assert.equal(cards.length, 3);
  cards.forEach((card, i) => {
    const icon = card.match(/<svg class="level-icon"[^]*?<\/svg>/);
    assert.ok(icon, "ikon a " + (i + 1) + ". kártyán");
    assert.match(icon[0], /aria-hidden="true"/);
    assert.equal(icon[0].match(/class="hz"/g).length, i + 1, "házak száma");
    // a házszám, a tartalék és a légkábel korlátja tömören
    assert.match(
      card,
      /<small>\d+ ház · (\+\d+% tartalék|pontos készlet) · légkábel \d+ m<\/small>/,
    );
  });
});

test("kezdőképernyő: a Folytatás egyetlen gomb a játék adataival, a település neve escape-elve", () => {
  const html = start.startHtml(
      { town: "<i>Alsó</i>", level: "normal", active: 3, total: 12, xp: 40 },
      [],
    ),
    button = html.match(/<button data-action="resumeGame"[^]*?<\/button>/)[0];
  assert.match(button, /Folytatás/);
  assert.match(
    button,
    /&lt;i&gt;Alsó&lt;\/i&gt; · Normál · 3 \/ 12 ház · 40 XP/,
  );
});

test("kezdőképernyő: évszakhoz illő szlogen, minden szinten egy félmondat", () => {
  const winter = start.startHtml(null, [], true),
    summer = start.startHtml(null, [], false),
    slogan = (html) => html.match(/<p class="joke">([^<]+)<\/p>/)[1];
  assert.match(slogan(winter), /Rudolf/);
  assert.doesNotMatch(summer, /Rudolf/);
  assert.notEqual(slogan(winter), slogan(summer));
  for (const html of [winter, summer])
    assert.equal(html.match(/<span class="quip">[^<]+<\/span>/g).length, 3);
});

test("kezdőképernyő: a kép az évszakhoz igazodik, relatív címmel", () => {
  assert.equal(start.startImage(true), "./images/start-winter.webp");
  assert.equal(start.startImage(false), "./images/start-summer.webp");
});
