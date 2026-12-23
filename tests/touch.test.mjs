// Érintéses mód: karok, gomblista, szövegek, telepítés és elforgatás döntései.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";

installDom();
const { G } = await import("../src/state.js");
const T = await import("../src/touch.js");
const M = await import("../src/touchmode.js");
const I = await import("../src/install.js");
const { touchEntries } = await import("../src/help.js");
const { guideSections } = await import("../src/guide.js");
const { actions } = await import("../src/actions.js");
const { vehicleStep } = await import("../src/vehicle-physics.js");
const { swSource } = await import("../tools/pwa/plugin.mjs");

test("kar: holttér, folyamatos erő, a peremen futás", () => {
  assert.deepEqual(T.stickVector(4, 3, 58), { x: 0, y: 0, run: false });
  const half = T.stickVector(29, 0, 58);
  assert.ok(half.x > 0.3 && half.x < 0.5 && half.y == 0 && !half.run);
  const far = T.stickVector(0, -200, 58);
  assert.ok(Math.abs(far.y + 1) < 1e-9 && far.run);
});
test("billentyű és kar együtt, a határon belül", () => {
  assert.deepEqual(T.moveInput({ w: true, d: true, shift: true }), {
    forward: 1,
    side: 1,
    run: true,
  });
  const s = T.moveInput({ w: true }, { x: 0.5, y: -0.8, run: false });
  assert.deepEqual(s, { forward: 1, side: 0.5, run: false });
  // autóban a kormányzás közbeni kis kitérés nem gáz, és nincs futás
  assert.equal(T.moveInput({}, { x: 1, y: 0.2, run: true }, true).forward, 0);
  assert.equal(T.moveInput({}, { x: 1, y: 0.2, run: true }, true).run, false);
});
test("félig kitolt kar: kisebb végsebesség az autónál, billentyűvel a régi", () => {
  const top = (t) => {
    let v = 0;
    for (let i = 0; i < 400; i++) v = vehicleStep(v, 0, t, 0, 0.02).speed;
    return v;
  };
  assert.ok(Math.abs(top(1) - 1.35) < 1e-9);
  assert.ok(Math.abs(top(-1) + 0.65) < 1e-9);
  assert.ok(Math.abs(top(0.5) - 0.675) < 1e-9);
});
const base = { view: "play", mode: 1, click: null, e: null };
const ids = (s) => T.touchButtons({ ...base, ...s }).map((b) => b.id);
test("csak a végrehajtható gombok látszanak", () => {
  assert.deepEqual(ids({}), ["ring", "bag"]);
  assert.deepEqual(ids({ ride: true }), ["board"]);
  assert.deepEqual(ids({ mode: 2 }), ["ring", "bag", "right", "left"]);
  assert.deepEqual(ids({ click: "Rögzítés", e: "A1 kezelése", tray: true }), [
    "act",
    "use",
    "tray",
    "ring",
    "bag",
  ]);
  assert.deepEqual(ids({ start: "A1", van: true, rear: true }), [
    "cancel",
    "ring",
    "bag",
  ]);
  // a zárt ajtó nyitása már a fő gomb: nincs kétszer
  assert.deepEqual(ids({ rear: true, click: "Hátsó ajtó nyitása" }), [
    "act",
    "ring",
    "bag",
  ]);
  assert.deepEqual(ids({ panel: true, click: "x" }), []);
  assert.deepEqual(ids({ view: "map", won: true }), ["plan"]);
  assert.deepEqual(ids({ view: "map" }), []);
});
test("minden gombnak van művelete és ikonja", () => {
  for (const s of [
    { mode: 2, click: "a", e: "b", tray: 1, rear: 1, van: 1, tip: 1 },
    { start: 1 },
    { ride: 1 },
    { view: "map", won: 1 },
  ])
    for (const b of T.touchButtons({ ...base, ...s })) {
      assert.equal(typeof actions[b.action], "function", b.action);
      assert.ok(M.TOUCH_ICON[b.icon], b.icon);
    }
});
test("a mód a mutatóból jön, a menü felülírja", () => {
  assert.equal(M.touchWanted("auto", true), true);
  assert.equal(M.touchWanted("auto", false), false);
  assert.equal(M.touchWanted("on", false), true);
  assert.equal(M.touchWanted("off", true), false);
});
test("érintéssel a szövegek nem említenek billentyűt vagy egeret", () => {
  const words = JSON.stringify(
    guideSections(true).map((p) => [p.title, p.text, p.steps, p.rules]),
  );
  const out = M.touchWords(words, true);
  assert.doesNotMatch(
    out,
    /[Kk]attint|Shift|\([EIJMOPRTU]\)|\b[MOPJU] (men|tér)/,
  );
  assert.doesNotMatch(out, /\b[Aa] J |P-vel|vagy E /);
  assert.equal(M.touchWords(words, false), words);
  assert.equal(M.withoutKey("Térkép · M", true), "Térkép");
  assert.equal(
    M.withoutKey("Tervezés · P (3 szakasz)", true),
    "Tervezés (3 szakasz)",
  );
  assert.equal(M.withoutKey("Térkép · M", false), "Térkép · M");
  assert.match(M.controlIcon("E", true), /touch-key/);
  assert.match(M.controlIcon("E", false), /<kbd/);
  for (const s of [{}, { mode: 2 }, { ride: true }, { view: "map" }])
    for (const [k] of touchEntries({ view: "play", mode: 1, ...s }))
      assert.doesNotMatch(M.controlIcon(k, true), /<kbd|class="mouse/, k);
});
test("telepítés: csak ahol lehet, és a Most nem után egy hétig nem kérdez", () => {
  assert.equal(I.installWay({ prompt: {}, ios: false }), "prompt");
  assert.equal(I.installWay({ prompt: null, ios: true }), "ios");
  assert.equal(I.installWay({ prompt: null, ios: false }), null);
  assert.equal(I.installWay({ prompt: {}, standalone: true }), null);
  const s = { way: "ios", touch: true, view: "start", now: 100, later: 0 };
  assert.equal(I.offerDue(s), true);
  assert.equal(I.offerDue({ ...s, later: 200 }), false);
  assert.equal(I.offerDue({ ...s, view: "play" }), false);
  assert.equal(I.offerDue({ ...s, touch: false }), false);
});
test("elforgatás: játék közben, álló érintőképernyőn, elhárításig", () => {
  const s = { touch: true, view: "intro", width: 390, height: 844 };
  assert.equal(I.rotateDue(s), true);
  assert.equal(I.rotateDue({ ...s, view: "start" }), false);
  assert.equal(I.rotateDue({ ...s, width: 844, height: 390 }), false);
  assert.equal(I.rotateDue({ ...s, upright: true }), false);
  assert.equal(I.rotateDue({ ...s, touch: false }), false);
});
// Androidon a kötelező tájolással telepített alkalmazás ablaka meg sem nyílt
// (a petike-a-parkban projektben is); a fekvő zárolást az indítógomb kéri.
test("manifest: nincs kötelező tájolás, önálló ablak, külön maskable ikon", () => {
  const m = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  assert.equal("orientation" in m, false);
  assert.equal("display_override" in m, false);
  assert.equal(m.display, "standalone");
  assert.ok(m.icons.some((i) => i.purpose == "maskable"));
  assert.ok(m.icons.some((i) => (i.purpose || "any") == "any"));
});
test("indításkor csak a telepített, érintéses játék kér teljes képernyőt", () => {
  assert.equal(I.landscapeDue({ touch: true, standalone: true }), true);
  assert.equal(I.landscapeDue({ touch: true, standalone: false }), false);
  assert.equal(I.landscapeDue({ touch: false, standalone: true }), false);
});
test("a service worker érvényes, és a fájllistát tartalmazza", () => {
  const code = swSource("abc", ["index.html", "assets/a.js"]);
  assert.doesNotThrow(() => new Function(code));
  assert.match(code, /gtmr-abc/);
  assert.match(code, /assets\/a\.js/);
});
test("Node-ban nincs érintéses mód", () => assert.equal(G.touch, false));
