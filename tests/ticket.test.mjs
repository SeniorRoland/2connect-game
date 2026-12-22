// Hibajegyek (ticket.js): kérés, rejtett hiba, javítás, lezárás, mentés.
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
const { G, ui } = await import("../src/state.js");
const town = await import("../src/town.js");
const N = await import("../src/network.js");
const planner = await import("../src/planner.js");
const T = await import("../src/ticket.js");
const E = await import("../src/equipment.js");
const M = await import("../src/map.js");
const start = await import("../src/start.js");
const { menu, winPanel } = await import("../src/menu.js");
const { actions } = await import("../src/actions.js");

const homes = () => G.g.nodes.filter((n) => n.t == "H"),
  dark = () => homes().filter((n) => !G.active.has(n.id));
// kész pálya a referenciaterv szerint
function built(level = "easy") {
  town.freshLevel(level);
  planner.applyPlan(G.g, planner.ensurePlan(G.g).plan);
  N.trace();
  assert.ok(G.g.won && !dark().length);
}
// ismételhető véletlen; `first` a hibafajta választása: < 0,5 kötés, egyébként kábel
function random(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}
function ticket(kind, level = "easy") {
  for (let seed = 1; seed < 200; seed++) {
    built(level);
    const links = G.g.nodes.flatMap((n) => n.links.map((l) => [n, l])),
      t = T.openTicket(random(seed * 7919));
    const bad = G.g.edges.find((e) => e.bad),
      lost = links.find(([n, l]) => !n.links.includes(l));
    assert.ok(t && !!bad != !!lost, "pontosan egy hiba");
    if (kind == "cable" && bad) return { t, bad };
    if (kind == "link" && lost) return { t, lost };
  }
  assert.fail("nem jött ilyen hiba: " + kind);
}

test("jegy csak kész, élő pályán kérhető, és egyszerre egy", () => {
  town.freshLevel("easy");
  N.trace();
  assert.equal(T.canOpenTicket(), false);
  assert.equal(T.openTicket(), null);
  built();
  assert.ok(T.openTicket());
  assert.equal(T.openTicket(), null);
  // kész, de utólag megbontott hálózat
  built();
  G.g.edges.pop();
  N.trace();
  assert.equal(T.openTicket(), null);
});

test("a hiba mindig elsötétít egy házat, és a panaszos ház sötét", () => {
  for (const level of ["easy", "normal", "hard"])
    for (let i = 1; i <= 8; i++) {
      built(level);
      const t = T.openTicket(random(i * 104729));
      assert.ok(dark().some((n) => n.id == t.house));
      assert.ok(T.ticketText(t).startsWith(t.house + ": „"));
    }
});

test("szakadt kábel: javításra a jegy lezárul, XP és eredmény nem változik", () => {
  const { t, bad } = ticket("cable"),
    xp = G.g.progress.xp,
    won = G.g.won;
  let done = null;
  G.onTicketDone = (x) => (done = x);
  T.addTicketTime(G.g, 0.5);
  T.addTicketTime(G.g, 30); // megakadás: nem számít
  G.sel = bad.a;
  E.repair(bad.id);
  G.onTicketDone = undefined;
  assert.equal(done, t);
  assert.equal(G.g.ticket, undefined);
  assert.deepEqual(G.g.tickets, { done: 1, best: 500 });
  assert.equal(G.g.progress.xp, xp);
  assert.equal(G.g.won, won);
  // a következő jegy sorszáma nő, a legjobb idő a kisebb marad
  assert.equal(T.openTicket().no, 2);
});

test("kiesett kötés: az újrakötés zárja le; osztó bemenete nem esik ki", () => {
  const { lost } = ticket("link"),
    [n, link] = lost;
  assert.match(link[1], /^K\d+·/);
  n.links.push(link);
  N.trace();
  assert.equal(G.g.ticket, undefined);
  assert.equal(G.g.tickets.done, 1);
});

test("könnyű: a jel színe látszik, a szakadás csak a kábel végénél", () => {
  const { bad } = ticket("cable");
  assert.equal(T.signalHidden(), false);
  assert.equal(T.cableLook(bad), "dark");
  assert.equal(T.nodeLook(N.node(bad.b)), "dark");
  E.inspect(N.node(bad.a));
  assert.equal(T.cableLook(bad), "bad");
  assert.match(ui.innerHTML, /Szakadás javítása/);
});

test("normál és nehéz: csak a megvizsgált pont jele ismert", () => {
  for (const level of ["normal", "hard"]) {
    const { t, bad } = ticket("cable", level);
    assert.equal(T.signalHidden(), true);
    for (const n of G.g.nodes)
      assert.equal(
        T.nodeLook(n),
        n.t == "K" ? "live" : n.id == t.house ? "dark" : "unknown",
        n.id,
      );
    assert.ok(G.g.edges.every((e) => T.cableLook(e) == "unknown"));
    assert.equal(M.color(N.node(bad.b)) == M.NODE.bad, false);
    // a panaszos ház panelje nem mondja meg a helyet
    const house = N.node(t.house);
    if (N.incoming(house)[0] != bad) {
      E.inspect(house);
      assert.doesNotMatch(ui.innerHTML, /elakadási pontja|szakadt/);
      assert.match(ui.innerHTML, /Vizsgáld meg a jelút pontjait/);
    }
  }
});

test("a pont panelje a mért jelet a hiba előttihez méri", () => {
  const { lost } = ticket("link", "normal"),
    [n, link] = lost,
    e = G.g.edges.find((x) => x.id == +/^K(\d+)/.exec(link[1])[1]),
    m = T.measured(e, n.id);
  assert.ok(m.now < m.before);
  E.inspect(n);
  assert.ok(
    ui.innerHTML
      .replace(/<[^>]+>/g, "")
      .includes(m.now + " szálon jel, a hiba előtt " + m.before + " szálon"),
  );
});

test("tipp: két pont közé szűkít", () => {
  const { bad } = ticket("cable"),
    text = T.ticketHint();
  assert.ok(text.includes(bad.a) && text.includes(bad.b));
  const { lost } = ticket("link");
  assert.ok(T.ticketHint().includes(lost[0].id));
});

test("mentés: a nyitott jegy visszatölthető, a régi kész mentés jegy nélküli", () => {
  const { t } = ticket("cable", "normal"),
    data = (g) =>
      JSON.stringify({
        g,
        me: G.me,
        van: G.van,
        angle: 0,
        hand: "",
        start: null,
        mode: 1,
      }),
    copy = JSON.parse(JSON.stringify(t));
  assert.ok(start.loadSaved(data(G.g)));
  assert.deepEqual(G.g.ticket, copy);
  assert.ok(T.signalHidden());
  built();
  assert.ok(start.loadSaved(data(G.g)));
  assert.equal(G.g.ticket, undefined);
  assert.equal(T.canOpenTicket(), true);
  // jegy nélküli régi szakadás továbbra is látszik
  G.g.edges[0].bad = true;
  N.trace();
  assert.equal(T.cableLook(G.g.edges[0]), "bad");
});

test("győzelmi panel, menü és folytatás", () => {
  built();
  winPanel();
  assert.match(ui.innerHTML, /requestTicket/);
  menu();
  assert.match(ui.innerHTML, /requestTicket/);
  assert.match(start.startHtml(start.currentResume(), []), /kész pálya/);
  actions.requestTicket();
  assert.ok(G.g.ticket);
  assert.ok(ui.innerHTML.includes(T.COMPLAINTS[G.g.ticket.text]));
  menu();
  assert.doesNotMatch(ui.innerHTML, /requestTicket/);
  assert.ok(ui.innerHTML.includes(T.COMPLAINTS[G.g.ticket.text]));
  assert.match(
    start.startHtml(start.currentResume(), []),
    new RegExp("hibajegy: " + G.g.ticket.house),
  );
  town.freshLevel("easy");
  menu();
  assert.doesNotMatch(ui.innerHTML, /requestTicket/);
});
