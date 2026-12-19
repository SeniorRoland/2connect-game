import test from "node:test";
import assert from "node:assert/strict";
import { trayLayout, layoutBounds } from "../src/tray3dlayout.js";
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
test("párhuzamos kivezetés: a pászma szálai egy oszlopban, sorban, egyenlő közzel, a cső végéből", () => {
  const l = L();
  const es = l.ends.filter((e) => e.side == 0 && e.p == 1);
  const tube = l.tubes.find((t) => t.side == 0 && t.p == 1);
  assert.equal(new Set(es.map((e) => e.x.toFixed(4))).size, 1, "egy oszlop");
  assert.ok(es.every((e) => e.z == 0));
  const ys = es.map((e) => e.y);
  for (let i = 1; i < ys.length; i++) {
    assert.ok(ys[i] < ys[i - 1], "Sz1 felül, sorban lefelé");
    assert.ok(
      Math.abs(ys[i - 1] - ys[i] - (ys[0] - ys[1])) < 1e-9,
      "egyenlő köz",
    );
  }
  assert.ok(ys[0] - ys[1] > 0.03, "jól elválnak");
  assert.ok(
    es.every((e) => e.x > tube.to[0]),
    "befelé vezetve",
  );
  assert.ok(es.every((e) => e.root && e.root[0] == tube.to[0]));
  // a szomszéd pászma szálai nem lógnak bele
  const p2 = l.ends.filter((e) => e.side == 0 && e.p == 2);
  assert.ok(Math.min(...ys) > Math.max(...p2.map((e) => e.y)));
});
test("függőlegesen középre rendezett, az osztók is", () => {
  const l = L({ splitters: [{ id: "S1", size: 4, tech: "PLC", level: 1 }] });
  const b = layoutBounds(l);
  assert.ok(Math.abs(b.minY + b.maxY) < 0.05, `közép: ${b.minY}..${b.maxY}`);
  const ys = l.ports.map((p) => p.y);
  assert.ok(Math.abs(Math.min(...ys) + Math.max(...ys)) < 1e-9);
  assert.ok(b.minX < -1 && b.maxX > 1);
});
test("a kötések végpontjai másolatok, nem a cső tömbjei", () => {
  const l = L({
    collapsed: ["0-P2"],
    links: [["K1·P2·Sz3", "K2·P1·Sz1", "Átmenő"]],
  });
  const tube = l.tubes.find((t) => t.side == 0 && t.p == 2);
  assert.notEqual(l.links[0].a, tube.to);
  l.links[0].a[0] = 99;
  assert.notEqual(tube.to[0], 99);
});
test("osztó teste: felirat és a portok közé eső doboz", () => {
  const l = L({ splitters: [{ id: "S1", size: 4, tech: "PLC", level: 1 }] });
  assert.equal(l.splitters.length, 1);
  const s = l.splitters[0],
    ps = l.ports.filter((p) => p.splitter == "S1");
  assert.equal(s.label, "PLC 1:4");
  assert.ok(ps.every((p) => p.y <= s.top && p.y >= s.bottom));
  const inX = ps.find((p) => p.kind == "in").x,
    outX = ps.find((p) => p.kind == "out").x;
  assert.ok(s.x0 > inX && s.x1 < outX);
});

test("kijelölt osztóport kiemelve, a többi nem", () => {
  const l = L({
    splitters: [{ id: "S1", size: 4, tech: "PLC", level: 1 }],
    chosen: "S1·2",
  });
  assert.deepEqual(
    l.ports.filter((p) => p.chosen).map((p) => p.id),
    ["S1·2"],
  );
});

// --- osztók: hely, magasság, kerülés ---
const two = {
  splitters: [
    { id: "S1", size: 4, tech: "PLC", level: 1 },
    { id: "S2", size: 4, tech: "PLC", level: 2 },
  ],
  links: [
    ["K1·P1·Sz5", "S1", "Csatlakozó"],
    ["S1·3", "S2", "Csatlakozó"],
  ],
};
const portOf = (l, id) => l.ports.find((p) => p.id == id);
const xs = (l, side) => l.ends.filter((e) => e.side == side).map((e) => e.x);
test("kétszintű osztónál a két kábel automatikusan távolodik, az osztók nem lógnak a szálvégekbe", () => {
  const one = L({ splitters: [two.splitters[0]], links: [two.links[0]] });
  assert.deepEqual(
    one.cables.map((c) => c.x),
    [-1, 1],
    "egy szintnél marad a régi távolság",
  );
  const l = L(two);
  assert.ok(l.cables[0].x < -1 && l.cables[1].x > 1, "kétszintűnél szélesebb");
  const leftEnd = Math.max(...xs(l, 0)),
    rightEnd = Math.min(...xs(l, 1)),
    s1in = portOf(l, "S1").x,
    s1out = portOf(l, "S1·1").x,
    s2in = portOf(l, "S2").x,
    s2out = portOf(l, "S2·1").x;
  assert.ok(
    s1in - leftEnd >= 0.18,
    "hely a bal szálvégek és az 1. szint között",
  );
  assert.ok(s2in - s1out >= 0.25, "hely a két szint között");
  assert.ok(
    rightEnd - s2out >= 0.18,
    "hely a 2. szint és a jobb szálvégek között",
  );
  // a pászmacsövek és a szálvégek a kábellel együtt mozdulnak
  const t = l.tubes.find((x) => x.side == 1);
  assert.ok(t.from[0] == l.cables[1].x && t.to[0] > 0.75);
});
test("az osztó bemenete a kiinduló szál (illetve osztókimenet) magasságában áll", () => {
  const l = L(two);
  const src = l.ends.find((e) => e.id == "K1·P1·Sz5");
  assert.ok(Math.abs(portOf(l, "S1").y - src.y) < 1e-9, "1. szint a szálhoz");
  assert.ok(
    Math.abs(portOf(l, "S2").y - portOf(l, "S1·3").y) < 1e-9,
    "2. szint a kimenethez",
  );
});
test("egymáshoz közeli forrású osztók nem fedik egymást", () => {
  const l = L({
    splitters: [
      { id: "S1", size: 8, tech: "PLC", level: 1 },
      { id: "S2", size: 8, tech: "PLC", level: 1 },
    ],
    links: [
      ["K1·P1·Sz1", "S1", "Csatlakozó"],
      ["K1·P1·Sz2", "S2", "Csatlakozó"],
    ],
  });
  const [a, b] = l.splitters;
  const upper = a.top > b.top ? a : b,
    lower = upper == a ? b : a;
  assert.ok(upper.bottom > lower.top, "átfedés nélkül egymás alatt");
});
test("a kötés kikerüli az útjába eső osztót, a szabad út egyenes marad", () => {
  const l = L({
    ...two,
    links: [
      ...two.links,
      ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
      ["K1·P2·Sz12", "K2·P1·Sz12", "Átmenő"],
    ],
  });
  const boxes = l.splitters;
  const through = l.links.find((k) => k.index == 2);
  // a kötés útvonala (végpontok + kerülőpontok) egyik osztót sem metszi
  const pts = [through.a, ...through.via, through.b];
  for (const s of boxes)
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]];
      if (Math.max(p[0], q[0]) < s.x0 || Math.min(p[0], q[0]) > s.x1) continue;
      // a dobozon átmenő szakasz vízszintes és a dobozon kívül fut
      // a dobozon áthaladó szakasz teljes magassága a dobozon kívül esik
      if (p[0] <= s.x0 && q[0] >= s.x1)
        assert.ok(
          Math.min(p[1], q[1]) > s.top || Math.max(p[1], q[1]) < s.bottom,
          s.id + " kikerülve",
        );
    }
  assert.ok(through.via.length >= 2, "kerülőpontok");
  const far = l.links.find((k) => k.index == 3);
  assert.equal(far.via.length, 0, "távoli kötésnél nincs kerülés");
});
test("ugyanazt az osztót kerülő kötések külön sávon futnak, nem fedik egymást", () => {
  const l = L({
    ...two,
    links: [
      ...two.links,
      ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
      ["K1·P1·Sz2", "K2·P1·Sz2", "Átmenő"],
      ["K1·P1·Sz3", "K2·P1·Sz3", "Átmenő"],
    ],
  });
  const ks = [2, 3, 4].map((i) => l.links.find((k) => k.index == i));
  assert.ok(ks.every((k) => k.via.length >= 2));
  // az S1 fölötti szakaszok magassága páronként legalább egy sávnyi távolságra
  const s1 = l.splitters.find((s) => s.id == "S1");
  const yAt = (k) =>
    k.via.find((p) => p[0] >= s1.x0 - 0.2 && p[0] <= s1.x1 + 0.2)[1];
  const ys = ks.map(yAt).sort((a, b) => a - b);
  for (let i = 1; i < ys.length; i++)
    assert.ok(ys[i] - ys[i - 1] >= 0.025, "külön sáv: " + ys.join(", "));
});
test("a nézet befoglalója a kerülő kötéseket is tartalmazza", () => {
  const l = L({
    ...two,
    links: [...two.links, ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"]],
  });
  const b = layoutBounds(l),
    k = l.links.find((x) => x.index == 2);
  for (const p of k.via) assert.ok(p[1] <= b.maxY && p[1] >= b.minY);
});
test("a sávok sorrendje a kiindulási magasságot követi (nem keresztezik egymást)", () => {
  const l = L({
    ...two,
    links: [
      ...two.links,
      ["K1·P1·Sz3", "K2·P1·Sz3", "Átmenő"],
      ["K1·P1·Sz1", "K2·P1·Sz1", "Átmenő"],
    ],
  });
  const s1 = l.splitters.find((s) => s.id == "S1");
  const yAt = (i) =>
    l.links
      .find((k) => k.index == i)
      .via.find((p) => p[0] >= s1.x0 - 0.2 && p[0] <= s1.x1 + 0.2)[1];
  // Sz1 magasabbról jön, mint Sz3: felül a külsőbb (magasabb) sávon fut
  assert.ok(yAt(3) > yAt(2));
});
