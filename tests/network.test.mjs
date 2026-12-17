import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
function setup() {
  const code = ["state", "town", "network"]
    .map((f) => readFileSync("src/" + f + ".js", "utf8"))
    .join("\n");
  return runInNewContext(
    code + "\nfresh(20);({g,node,fib,trace,activeAt:id=>active.has(id)})",
    { document: { querySelector: () => ({ getContext() {} }) }, init() {} },
  );
}
test("20 igényhely és egy központ", () => {
  let { g } = setup();
  assert.equal(g.nodes.filter((n) => n.t === "H").length, 20);
  assert.equal(g.nodes.filter((n) => n.t === "K").length, 1);
});
test("pászmahatár és egyedi szálazonosítók", () => {
  let { fib } = setup();
  let f = fib({ k: 3, id: 7 });
  assert.equal(new Set(f).size, 24);
  assert.equal(f[6], "C7·P2·Sz1");
});
test("1:2 osztás, ághiba, betáphiba és helyreállítás", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "K", b: "O1", k: 2 },
    { id: 2, a: "O1", b: "H1", k: 0 },
    { id: 3, a: "O1", b: "H2", k: 0 },
  ];
  Object.assign(node("O1"), {
    box: true,
    sp: [2],
    links: [
      ["C1·P2·Sz1", "D1"],
      ["D1·1", "C2·P1·Sz1"],
      ["D1·2", "C3·P1·Sz1"],
    ],
  });
  function check(a, b) {
    trace();
    assert.deepEqual(["H1", "H2"].map(activeAt), [a, b]);
  }
  check(true, true);
  g.edges[1].bad = true;
  check(false, true);
  g.edges[0].bad = true;
  check(false, false);
  g.edges.forEach((e) => (e.bad = false));
  check(true, true);
  node("O1").links.shift();
  check(false, false);
});
test("Külön dobozok D1 kimenetei nem adnak át jelet egymásnak", () => {
  const { g, node, trace, activeAt } = setup();
  g.edges = [
    { id: 1, a: "K", b: "O1", k: 0 },
    { id: 2, a: "K", b: "O2", k: 0, bad: true },
    { id: 3, a: "O1", b: "H1", k: 0 },
    { id: 4, a: "O2", b: "H2", k: 0 },
  ];
  for (let i of [1, 2])
    Object.assign(node("O" + i), {
      box: true,
      sp: [2],
      links: [
        ["C" + i + "·P1·Sz1", "D1"],
        ["D1·1", "C" + (i + 2) + "·P1·Sz1"],
      ],
    });
  for (let i = 0; i < 2; i++) {
    trace();
    assert.equal(activeAt("H1"), true);
    assert.equal(activeAt("H2"), false);
    g.nodes.reverse();
  }
  g.edges[1].bad = false;
  trace();
  assert.ok(activeAt("H2"));
});
