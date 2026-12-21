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
