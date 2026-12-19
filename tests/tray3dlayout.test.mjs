import test from "node:test";
import assert from "node:assert/strict";
import { trayLayout } from "../src/tray3dlayout.js";
import { fiberColor } from "../src/traydraw.js";

const fibers = (c, ps, per) => {
  const a = [];
  for (let p = 1; p <= ps; p++)
    for (let s = 1; s <= per; s++) a.push(`K${c}·P${p}·Sz${s}`);
  return a;
};
const L = (over = {}) =>
  trayLayout({
    left: { id: "1", fibers: fibers("1", 2, 12) },
    right: { id: "2", fibers: fibers("2", 1, 12) },
    splitters: [],
    links: [],
    collapsed: [],
    chosen: "",
    ...over,
  });

test("minden látható szálnak van vége, a szabvány színével, oldalanként", () => {
  const l = L();
  assert.equal(l.ends.filter((e) => e.side == 0).length, 24);
  assert.equal(l.ends.filter((e) => e.side == 1).length, 12);
  const e = l.ends.find((e) => e.id == "K1·P1·Sz2");
  assert.equal(e.color, fiberColor("K1·P1·Sz2"));
  assert.ok(l.ends.filter((e) => e.side == 0).every((e) => e.x < 0));
  assert.ok(l.ends.filter((e) => e.side == 1).every((e) => e.x > 0));
});
test("két szálvég nem fedi egymást", () => {
  const es = L().ends;
  for (const a of es)
    for (const b of es)
      if (a !== b)
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > 0.02);
});
test("összecsukott pászma: nincs szálvége, a cső zárt, a hozzá futó kötés a cső végéhez fut", () => {
  const l = L({
    collapsed: ["0-P2"],
    links: [["K1·P2·Sz3", "K2·P1·Sz1", "Átmenő"]],
  });
  assert.equal(l.ends.filter((e) => e.side == 0 && e.p == 2).length, 0);
  const tube = l.tubes.find((t) => t.side == 0 && t.p == 2);
  assert.equal(tube.collapsed, true);
  assert.deepEqual(l.links[0].a, tube.to);
});
test("állapot: kötött, vágott, szabad; kijelölt", () => {
  const l = L({
    links: [
      ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
      ["K1·P1·Sz2", "CUT", "Vágott"],
    ],
    chosen: "K1·P1·Sz3",
  });
  const st = (id) => l.ends.find((e) => e.id == id);
  assert.equal(st("K1·P1·Sz1").state, "bound");
  assert.equal(st("K1·P1·Sz2").state, "cut");
  assert.equal(st("K1·P1·Sz4").state, "free");
  assert.equal(st("K1·P1·Sz3").chosen, true);
  assert.equal(l.links.length, 1, "a vágott nem kötésvonal");
  assert.equal(l.links[0].index, 0);
});
test("osztó: 1 bemenet balra, N kimenet jobbra, a két kábel között; 2. szint jobbrább", () => {
  const l = L({
    splitters: [
      { id: "S1", size: 4, tech: "PLC", level: 1 },
      { id: "S2", size: 2, tech: "PLC", level: 2 },
    ],
    links: [
      ["K1·P1·Sz1", "S1", "Csatlakozó"],
      ["S1·1", "S2", "Csatlakozó"],
    ],
  });
  const ins = l.ports.filter((p) => p.kind == "in"),
    outs = l.ports.filter((p) => p.splitter == "S1" && p.kind == "out");
  assert.equal(ins.length, 2);
  assert.equal(outs.length, 4);
  assert.ok(outs.every((o) => o.x > ins.find((i) => i.splitter == "S1").x));
  assert.ok(
    ins.find((i) => i.splitter == "S2").x >
      ins.find((i) => i.splitter == "S1").x,
  );
  assert.ok(l.ports.every((p) => p.x > -1 && p.x < 1));
  assert.equal(l.links.length, 2, "a Csatlakozó kötések is vonalak");
});
test("üres oldal: nincs kábel, nincs szálvég, nem dob hibát", () => {
  const l = L({ right: null });
  assert.equal(l.ends.filter((e) => e.side == 1).length, 0);
  assert.equal(l.cables.length, 1);
});
test("nem látható végű kötés kimarad", () => {
  const l = L({
    right: null,
    links: [["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"]],
  });
  assert.equal(l.links.length, 0);
});
