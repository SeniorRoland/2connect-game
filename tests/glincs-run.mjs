// Glincs Titkos Akciója végigjátszása böngészőben: asztali (FPS és izometrikus, valódi
// billentyűkkel) és telefonos (valódi érintéssel) bejárás. A tests/browser.mjs
// hívja; önállóan is fut a kész dist/ mappán: node tests/glincs-run.mjs
// SHOTS=<mappa> képeket is ment.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const run = (page, body, arg) =>
  page.evaluate(
    ([code, a]) => {
      const g = window.__game;
      return new Function("g", "G", "arg", code)(g, g.G, a);
    },
    [body, arg],
  );
// Az eltérő mezők neve (a teljes mentés kiírása olvashatatlan lenne).
const changed = (a, b, at = "") => {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (!a || !b || typeof a != "object" || typeof b != "object")
    return [`${at}: ${a} → ${b}`];
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) =>
    changed(a[k], b[k], at + "." + k),
  );
};
const until = (page, code) =>
  page.waitForFunction(
    (c) => new Function("G", "return " + c)(window.__game.G),
    code,
  );
// Kész, könnyű pálya; a rendőrök és a kutyák a próba idejére a sarokba kerülnek.
const FINISH = `
  g.startGame("easy", true); g.endIntro(); g.stopTutor?.();
  g.applyPlan(G.g, g.ensurePlan(G.g).plan); g.trace();`;
const CALM = `
  G.people = G.people.filter((o) => !o.dog);
  for (const c of G.heist.cops) Object.assign(c, { x: -14, y: -14, a: Math.PI, path: [], pause: 99 });
  for (const c of G.heist.cars) Object.assign(c, { x: -14.4, y: -14.4, a: Math.PI });`;
// A következő munkához állás: a pont mellé, felé fordulva.
const GOTO = `
  const n = G.g.nodes.find((n) => g.nodeTask(G.g, n).kind == (arg || g.nodeTask(G.g, n).kind));
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * 6.283, p = { x: n.x + 0.3 * Math.cos(a), y: n.y + 0.3 * Math.sin(a) };
    if (g.solidDistance(p.x, p.y) < 0.12 && n.t != "H") continue;
    G.me = p; G.angle = Math.atan2(n.y - p.y, n.x - p.x); G.pitch = 0;
    if (g.pickNear(G.g.nodes, G.me, { angle: G.mode == 1 ? G.angle : null, reachOf: g.reach, lotDist: g.lotDistance })?.id == n.id) break;
  }
  return n.id;`;
const TO_VAN = `
  G.angle = G.van.a;
  G.me = { x: G.van.x - 0.75 * Math.cos(G.van.a), y: G.van.y - 0.75 * Math.sin(G.van.a) };`;
// A maradék bontás gyorsítva, a játék saját lépéseivel.
const REST = `
  G.keys.e = true;
  const h = G.heist;
  for (let k = 0; k < 20000 && G.heist; k++) {
    const n = G.g.nodes.find((n) => g.nodeTask(G.g, n).kind);
    if (h.sack.length == 3 || !n) { G.near = null; ${TO_VAN} }
    else { G.near = n; G.me = { x: n.x, y: n.y }; }
    ${CALM}
    g.stepHeist(0.2);
  }
  G.keys = {};`;

async function finished(page, url) {
  await page.goto(url + "?quality=low");
  await page.waitForFunction(() => window.__game?.G.view == "start");
  await run(page, FINISH);
  await page.waitForSelector('aside [data-action="heistOffer"]');
  return run(
    page,
    "g.save(); return [localStorage.field3, JSON.stringify(G.g)]",
  );
}

export async function heistRun(browser, url) {
  await Promise.all([desktop(browser, url), phone(browser, url)]);
}
async function desktop(browser, url) {
  const context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: 1280, height: 760 },
    }),
    page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name) =>
    process.env.SHOTS &&
    (await page.screenshot({
      path: `${process.env.SHOTS}/glincs-${name}.png`,
    }));
  await finished(page, url);
  // indítás a győzelmi panelről
  await shot("gyozelmi-panel");
  await page.click('aside [data-action="heistOffer"]');
  await shot("inditas");
  await page.click('aside [data-action="startHeist"]');
  await until(page, "G.heist && G.view == 'play' && G.heistFigures");
  // az indításkor elmentett eredeti pálya: a végén pontosan ez jön vissza
  const [saved, level] = await run(
    page,
    "return [localStorage.field3, JSON.stringify(G.heist.home.g)]",
  );
  await run(page, CALM);
  await page.waitForTimeout(500);
  // a Glincs az első pillanattól morog
  await until(page, "G.heist.mutter.mood == 'start' && G.heist.mutter.text");
  await shot("fps-kezdes");
  assert.match(
    await page.innerText("header"),
    /Glincs Titkos Akciója[\s\S]*Zsák: 0 \/ 3/,
  );
  // az építés billentyűi nem élnek
  for (const k of ["i", "t", "5", "j", "b"]) await page.keyboard.press(k);
  assert.deepEqual(await run(page, "return [G.view, G.hand]"), ["play", ""]);

  // kötésbontás valódi E-vel, FPS-ben
  const pole = await run(page, GOTO, "splice");
  await until(page, `G.near?.id == "${pole}"`);
  const count = `return G.g.nodes.find((n) => n.id == "${pole}").links.length`,
    before = await run(page, count);
  await page.keyboard.down("e");
  await until(page, "G.heist.work?.t > 0.3");
  await shot("fps-munka");
  // elengedve megszakad, semmi sem változik
  await page.keyboard.up("e");
  await until(page, "!G.heist.work");
  assert.equal(await run(page, count), before);
  await page.keyboard.down("e");
  await page.waitForFunction(
    ([id, n]) =>
      window.__game.G.g.nodes.find((o) => o.id == id).links.length < n,
    [pole, before],
  );
  await page.keyboard.up("e");

  // izometrikusan: kábel leszerelése, majd pakolás az autóba
  await page.keyboard.press("v");
  await run(page, GOTO, "cable");
  await until(page, "G.mode == 2 && G.near");
  await page.keyboard.down("e");
  await until(page, "G.heist.work?.t > 0.5");
  await shot("izo-munka");
  await until(page, "G.heist.sack.length == 1");
  await page.keyboard.up("e");
  await run(page, TO_VAN);
  await page.waitForTimeout(1500); // a kamera utoléri
  await shot("izo-auto");
  await page.keyboard.down("e");
  await until(page, "G.heist.loot.length == 1");
  await page.keyboard.up("e");

  // guggolás, futás, beszállás
  await page.keyboard.press("c");
  assert.equal(await run(page, "return G.heist.crouch"), true);
  await page.waitForTimeout(700);
  await shot("izo-guggolas");
  await page.keyboard.press("c");
  await run(page, "G.me = { x: G.van.x + 0.4, y: G.van.y };");
  await page.keyboard.press("f");
  assert.equal(await run(page, "return G.ride"), true);
  await until(page, "G.heist.mutter.mood == 'parked'");
  await page.waitForTimeout(300);
  await shot("izo-kocsi");
  await page.keyboard.press("f");
  assert.equal(await run(page, "return G.ride"), false);

  // karácsonyfa-alak: a rendőr elől rejt, bontani közben nem lehet
  const WATCH = `
    const c = G.heist.cops[0];
    Object.assign(c, { x: G.me.x + 1.5, y: G.me.y, a: Math.PI, path: [], pause: 99, look: 0 });`;
  await run(page, `${CALM} G.me = { x: -5.2, y: 0.6 };`);
  await page.waitForTimeout(1200); // a kamera utoléri
  await page.keyboard.press("g");
  await until(page, "G.heist.tree.on && G.heist.tree.hid");
  await run(page, WATCH);
  await page.waitForTimeout(1500);
  await shot("izo-fa");
  assert.deepEqual(
    await run(page, "return [G.heist.wanted.spotted, G.heist.tree.hid]"),
    [0, true],
  );
  await page.keyboard.press("v");
  await page.waitForTimeout(700);
  await shot("fps-fa");
  await page.keyboard.press("v");
  await until(page, "G.mode == 2");
  await run(page, CALM);
  await page.keyboard.press("g");
  assert.equal(await run(page, "return G.heist.tree.on"), false);
  assert.ok(await run(page, "return G.heist.tree.left < 0.9"));

  // futás valódi billentyűkkel: a járőrautónál (1,2 egység/s) is gyorsabb
  await run(page, `${CALM} G.me = { x: -4, y: 7.6 }; G.camTurn = 0;`);
  await page.keyboard.down("Shift");
  await page.keyboard.down("d");
  await until(page, "G.walkSpeed > 2");
  await page.keyboard.up("d");
  await page.keyboard.up("Shift");

  // észlelés: rendőr áll előtte
  const COP = `
    const c = G.heist.cops[0];
    G.me = { x: -5.2, y: 0.6 };
    Object.assign(c, { x: G.me.x + (arg || 1.6), y: G.me.y, a: Math.PI, path: [], pause: 9 });`;
  await run(page, COP);
  await until(page, "G.heist.wanted.stars == 1");
  await page.waitForTimeout(900);
  await shot("izo-uldozes");
  await page.keyboard.press("m");
  await until(page, "G.view == 'map'");
  await page.waitForTimeout(200);
  await shot("terkep-uldozes");
  const ms = await run(page, "return G.heist.ms");
  await page.waitForTimeout(300);
  assert.equal(
    await run(page, "return G.heist.ms"),
    ms,
    "a térképnél áll az idő",
  );
  await page.keyboard.press("m");
  await page.keyboard.press("v");
  await run(page, COP);
  await page.waitForTimeout(150);
  await shot("fps-uldozes");
  // menekülés a körből: a körözés lecseng
  await run(page, `${CALM} G.me = { x: 3.4, y: 13.9 };`);
  await until(page, "G.heist.wanted.lost > 1 && G.heist.mutter.text");
  await shot("fps-lecsenges");
  await run(page, `for (let i = 0; i < 80; i++) { ${CALM} g.stepHeist(0.2); }`);
  assert.deepEqual(
    await run(page, "return [G.heist.wanted.stars, G.heist.wanted.spotted]"),
    [0, 1],
  );
  // elkapás, zsákmány a földön
  await run(page, "G.heist.sack = [{ kind: 'cable' }];");
  await run(page, COP, 0.5);
  await page.waitForSelector("aside h2:has-text('Elkaptak')");
  await shot("elkapas");
  assert.deepEqual(
    await run(
      page,
      "return [G.heist.caught, G.heist.piles.length, G.heist.sack.length]",
    ),
    [1, 1, 0],
  );
  await page.click('aside [data-action="hide"]');
  await run(
    page,
    `${CALM} G.me = { x: G.heist.piles[0].x, y: G.heist.piles[0].y };`,
  );
  await page.keyboard.down("e");
  await until(page, "G.heist.sack.length == 1");
  await page.keyboard.up("e");
  // szünet
  await page.keyboard.press("o");
  await page.waitForSelector('aside [data-action="quitHeist"]');
  await shot("szunet");
  await page.click('aside [data-action="hide"]');
  // újratöltés nélkül végig; közben a mentés érintetlen
  const kept = async () =>
    changed(
      JSON.parse(saved),
      JSON.parse(await run(page, "g.save(); return localStorage.field3")),
    );
  assert.deepEqual(await kept(), []);
  // a zsákba kézzel tett minta miatt a darabszám nem számít: üresre állítjuk
  await run(page, REST);
  await page.waitForSelector("aside h2:has-text('Tiszta munka')");
  await page.waitForTimeout(200);
  await shot("gyozelem");
  assert.deepEqual(
    changed(JSON.parse(level), await run(page, "return G.g")),
    [],
  );
  assert.deepEqual(await kept(), []);
  assert.equal(await run(page, "return g.readHeists().length"), 1);
  // feladás, majd újratöltés: az eredeti pálya
  await page.click('aside [data-action="heistOffer"]');
  await page.click('aside [data-action="startHeist"]');
  await until(page, "G.heist");
  // akció közben újratöltve az eredeti, kész pálya tölt be
  await page.reload();
  await page.waitForFunction(() => window.__game?.G.g?.won);
  assert.equal(await run(page, "return G.heist"), null);
  assert.equal(
    await run(page, "return G.g.edges.length"),
    JSON.parse(level).edges.length,
  );
  assert.deepEqual(errors, []);
  await context.close();
}

async function phone(browser, url) {
  const context = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      serviceWorkers: "block",
      viewport: { width: 844, height: 390 },
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
    }),
    page = await context.newPage(),
    cdp = await context.newCDPSession(page),
    errors = [];
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  const shot = async (name) =>
      process.env.SHOTS &&
      (await page.screenshot({
        path: `${process.env.SHOTS}/glincs-mobil-${name}.png`,
        scale: "css",
      })),
    touch = (type, ...touchPoints) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints }),
    press = async (id) => {
      const b = await page
        .locator(`#touch-acts [data-id="${id}"]`)
        .boundingBox();
      await touch("touchStart", {
        id: 1,
        x: b.x + b.width / 2,
        y: b.y + b.height / 2,
      });
    };
  await finished(page, url);
  await page.tap('aside [data-action="heistOffer"]');
  await shot("inditas");
  await page.tap('aside [data-action="startHeist"]');
  await until(page, "G.heist && G.view == 'play' && G.heistFigures");
  await run(page, CALM);
  await run(page, GOTO, "splice");
  await page.waitForSelector('#touch-acts [data-id="work"]');
  await shot("jatek");
  const links = "return G.g.nodes.reduce((s, n) => s + n.links.length, 0)",
    before = await run(page, links);
  await press("work");
  await until(page, "G.heist.work?.t > 0.4");
  await shot("munka");
  // elengedésre megszakad
  await touch("touchEnd");
  await until(page, "!G.heist.held && !G.heist.work");
  assert.equal(await run(page, links), before);
  await press("work");
  await page.waitForFunction(
    (n) => window.__game.G.g.nodes.reduce((s, o) => s + o.links.length, 0) < n,
    before,
  );
  await touch("touchEnd");
  await page.tap('#touch-acts [data-id="crouch"]');
  assert.equal(await run(page, "return G.heist.crouch"), true);
  await page.tap('#touch-acts [data-id="crouch"]');
  await page.tap('#touch-acts [data-id="tree"]');
  await until(page, "G.heist.tree.on && G.heist.tree.left < 0.95");
  assert.equal(
    await page.locator('#touch-acts [data-id="crouch"]').count(),
    0,
    "fa alakban nincs guggolás",
  );
  await shot("fa");
  await page.tap('#touch-acts [data-id="tree"]');
  assert.equal(await run(page, "return G.heist.tree.on"), false);
  await run(
    page,
    `const c = G.heist.cops[0]; G.me = { x: -5.2, y: 0.6 };
     Object.assign(c, { x: G.me.x + 1.6, y: G.me.y, a: Math.PI, path: [], pause: 9 });`,
  );
  await until(page, "G.heist.wanted.stars == 1");
  await shot("uldozes");
  await run(page, REST);
  await page.waitForSelector("aside h2");
  await shot("vege");
  assert.deepEqual(errors, []);
  await context.close();
}

if (import.meta.url == pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import("playwright-core"),
    { serve } = await import("./static-server.mjs"),
    browser = await chromium.launch(
      process.env.CHROME_PATH
        ? { executablePath: process.env.CHROME_PATH }
        : { channel: "chrome" },
    ),
    server = await serve("dist");
  try {
    await heistRun(browser, server.url);
    console.log("Glincs Titkos Akciója OK");
  } finally {
    await browser.close();
    await server.close();
  }
}
