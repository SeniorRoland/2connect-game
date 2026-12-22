// Térképes tervezés (draft.js): szabályok, összesítő, elkészült szakaszok, mentés.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";
installDom();
const { G, sizes } = await import("../src/state.js");
const town = await import("../src/town.js");
const N = await import("../src/network.js");
const E = await import("../src/equipment.js");
const tray = await import("../src/tray.js");
const D = await import("../src/draft.js");
const F = await import("../src/savefile.js");
await import("../src/actions.js");

function fresh(level = "normal") {
  town.freshLevel(level);
  Object.assign(G, { draftFrom: null, draftType: 0, near: null, view: "map" });
}
// A referenciaterv útvonala a központtól egy házig.
function route() {
  const plan = G.g.plan,
    h = G.g.nodes.find((n) => n.t == "H" && N.apartmentCount(n) == 1),
    out = [];
  for (let id = h.id; id != "KP"; ) {
    const e = plan.edges.find((x) => x.b == id);
    out.unshift(e);
    id = e.a;
  }
  return out;
}
const click = (id) => D.draftClick(N.node(id));
function drawRoute() {
  const r = route();
  assert.equal(click("KP"), "");
  for (const e of r) assert.equal(click(e.b), "", e.a + "→" + e.b);
  return r;
}

test("lánc a központtól a házig; anyagot nem fogyaszt és nem épít", () => {
  fresh();
  const before = JSON.stringify({ ...G.g, draft: undefined }),
    r = drawRoute();
  assert.deepEqual(
    G.g.draft.edges.map((e) => [e.a, e.b, e.k]),
    r.map((e) => [e.a, e.b, 0]),
  );
  // a ház után az utolsó pont marad kijelölve
  assert.equal(G.draftFrom, r.at(-1).a);
  assert.equal(JSON.stringify({ ...G.g, draft: undefined }), before);
  const s = D.draftSummary();
  assert.equal(s.count, r.length);
  assert.ok(s.length > 0);
  assert.equal(s.rows.find((x) => x.name == "1×1 kábel").need, r.length);
  assert.equal(s.rows.find((x) => x.name == "Kötődoboz").need, r.length - 1);
});

test("elutasítás: betáplálatlan kezdet, foglalt cél, távolság, kevés szál", () => {
  fresh("hard");
  const house = G.g.nodes.find((n) => n.t == "H");
  assert.match(click(house.id), /központból/);
  assert.equal(G.draftFrom, null);
  // túl messze levő oszlop
  const kp = N.node("KP"),
    far = G.g.nodes.find(
      (n) => n.t == "O" && Math.hypot(n.x - kp.x, n.y - kp.y) > G.g.span + 0.1,
    );
  click("KP");
  assert.match(click(far.id), /Túl messze/);
  assert.equal(D.draftReach(far).ok, false);
  assert.equal(D.draftEmpty(), true);
  // központból ház közvetlenül nem köthető
  assert.match(click(house.id), /nem vezethet/);
  // sok lakás, egyszálas kábel
  const big = G.g.nodes.find((n) => n.t == "H" && N.apartmentCount(n) > 1),
    near = G.g.nodes
      .filter((n) => n.t == "A")
      .sort(
        (a, b) =>
          Math.hypot(a.x - big.x, a.y - big.y) -
          Math.hypot(b.x - big.x, b.y - big.y),
      )[0];
  assert.equal(click(near.id), "");
  assert.match(click(big.id), /szálas kábel kell/);
  G.draftType = 3;
  assert.equal(click(big.id), "");
  // a már ellátott ház nem kap második kábelt
  assert.match(click(big.id), /már kap/);
});

test("törlés után maradt ág: nem zárható körbe, újraköthető", () => {
  fresh("easy");
  G.g.span = undefined;
  const [a, b, c] = G.g.nodes.filter((n) => n.t == "A").map((n) => n.id);
  for (const id of ["KP", a, b, c]) assert.equal(click(id), "");
  D.draftRemove(G.g.draft.edges[0]);
  // c kijelölve: vissza a-ra kör lenne, ezért ez csak kijelölés
  assert.equal(click(a), "");
  assert.equal(G.g.draft.edges.length, 2);
  assert.equal(G.draftFrom, a);
  G.draftFrom = null;
  click("KP");
  click(a);
  assert.equal(G.g.draft.edges.length, 3);
});

test("osztók: hozzáadás, elvétel, készlet; kijelölés ki- és bekapcsolása", () => {
  fresh();
  const r = drawRoute(),
    id = r[0].b;
  D.addSplitter(id, 4);
  D.addSplitter(id, 4);
  D.addSplitter("KP", 4);
  D.addSplitter(id, 3);
  assert.deepEqual(G.g.draft.splitters, { [id]: [4, 4] });
  const row = D.draftSummary().rows.find((x) => x.name == "1:4 osztó");
  assert.equal(row.need, 2);
  assert.equal(
    row.have,
    G.g.split[sizes.indexOf(4)] + G.g.splitFBT[sizes.indexOf(4)],
  );
  D.dropSplitter(id, 4);
  D.dropSplitter(id, 4);
  assert.deepEqual(G.g.draft.splitters, {});
  G.draftFrom = null;
  click(id);
  click(id);
  assert.equal(G.draftFrom, null);
  D.draftClear();
  assert.equal(G.g.draft, undefined);
});

test("az elkészült szakasz és osztó kikerül a tervből", () => {
  fresh();
  const r = drawRoute(),
    id = r[0].b;
  D.addSplitter(id, 2);
  E.ensureInventory();
  G.g.carried.cables = [5, 5, 5, 5];
  G.g.carried.boxes = [5];
  G.g.carried.splitters[0] = [2, 2, 2];
  G.view = "play";
  E.equip("cable", 0);
  for (const n of [r[0].a, id]) {
    G.near = N.node(n);
    E.act();
  }
  assert.equal(G.g.draft.edges.length, r.length - 1);
  E.equip("box", 0);
  E.act();
  assert.ok(!D.draftBoxes().includes(id));
  G.sel = id;
  tray.trayInstall(1, "K1·P1·Sz1", 0, 0);
  assert.equal(N.node(id).sp.length, 1);
  assert.deepEqual(G.g.draft.splitters, {});
});

test("mentés: a terv megmarad, hibás tervű fájl nem tölthető be", () => {
  fresh();
  drawRoute();
  D.addSplitter(G.g.draft.edges[0].b, 8);
  const data = () => ({
      g: structuredClone(G.g),
      me: { x: 0, y: 0 },
      van: { x: 1, y: 1, a: 0 },
      angle: 0,
    }),
    base = F.checkSave(data());
  assert.equal(base, true);
  for (const spoil of [
    (d) => (d.edges[0].b = "O999"),
    (d) => (d.edges[0].k = 9),
    (d) => d.edges.push({ ...d.edges[0] }),
    (d) => (d.splitters.X1 = [2]),
    (d) => (d.splitters[d.edges[0].b] = [3]),
    (d) => delete d.splitters,
  ]) {
    const x = data();
    spoil(x.g.draft);
    assert.equal(F.checkSave(x), false, String(spoil));
  }
  const old = data();
  delete old.g.draft;
  assert.equal(F.checkSave(old), true);
});
