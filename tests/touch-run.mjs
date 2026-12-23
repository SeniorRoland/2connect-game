// Telefonos bejárás valódi (CDP-s, többujjas) érintéssel: a tests/browser.mjs
// hívja. SHOTS=<mappa> képeket is ment.
import assert from "node:assert/strict";

const PHONE = {
  hasTouch: true,
  isMobile: true,
  serviceWorkers: "block",
  userAgent:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36",
};
export async function touchRun(browser, url) {
  const context = await browser.newContext({
      ...PHONE,
      viewport: { width: 844, height: 390 },
    }),
    page = await context.newPage(),
    cdp = await context.newCDPSession(page),
    errors = [];
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  const send = (type, ...points) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: points.map(([id, x, y]) => ({ id, x, y })),
      }),
    state = (fn) =>
      page.evaluate((code) => {
        const g = window.__game;
        return new Function("g", "G", "return " + code)(g, g.G);
      }, fn),
    shot = async (name) =>
      process.env.SHOTS &&
      (await page.screenshot({
        path: `${process.env.SHOTS}/mobil-${name}.png`,
        scale: "css",
      })),
    middle = async (selector) => {
      const b = await page.locator(selector).boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    },
    act = (id) => page.tap(`#touch-acts [data-id="${id}"]`),
    wait = (code) =>
      page.waitForFunction(
        (c) => new Function("G", "return " + c)(window.__game.G),
        code,
      );

  // telepítés felajánlása a kezdőképernyőn
  await page.goto(url + "?quality=low");
  await page.waitForSelector("#start [data-args='[\"easy\"]']");
  assert.equal(await page.locator("#install").isVisible(), false);
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = async () => (window.__asked = true);
    window.dispatchEvent(e);
  });
  await page.waitForSelector("#install", { state: "visible" });
  await shot("telepites");
  await page.tap("#install button >> nth=0");
  assert.equal(await page.evaluate(() => window.__asked), true);
  await page.waitForSelector("#install", { state: "hidden" });

  // elforgatás kérése álló képernyőn: a bevezető addig áll
  await page.setViewportSize({ width: 390, height: 844 });
  await shot("kezdo-allo");
  await page.tap("#start [data-args='[\"easy\"]']");
  await page.waitForSelector("#rotate", { state: "visible" });
  await shot("forgatas");
  const phase = await state("G.view + G.van.x");
  await page.waitForTimeout(300);
  assert.equal(
    (await state("G.view + G.van.x")).slice(0, 8),
    phase.slice(0, 8),
  );
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForSelector("#rotate", { state: "hidden" });
  await page.waitForTimeout(400);
  await page.touchscreen.tap(420, 200);
  await wait('G.view == "play"');
  await page.waitForTimeout(500);
  await shot("fps");

  // két kar egyszerre: mozgás és nézelődés; elengedve megáll
  assert.equal(await page.locator("footer").isVisible(), false);
  const [mx, my] = await middle("#stick-move"),
    [lx, ly] = await middle("#stick-look"),
    before = await state("({ x: G.me.x, y: G.me.y, a: G.angle, p: G.pitch })");
  await send("touchStart", [1, mx, my]);
  await send("touchStart", [1, mx, my], [2, lx, ly]);
  await send("touchMove", [1, mx, my + 70], [2, lx + 40, ly - 20]);
  await wait("G.stick.run && G.lookStick.x > 0.4");
  await page.waitForTimeout(400);
  await shot("fps-karok");
  const after = await state(
    "({ x: G.me.x, y: G.me.y, a: G.angle, p: G.pitch })",
  );
  assert.ok(Math.hypot(after.x - before.x, after.y - before.y) > 0.05, "áll");
  assert.ok(after.a > before.a + 0.2 && after.p < before.p, "nem fordul");
  // egyik kar tartása közben a gomb is működik
  await send("touchEnd");
  await wait("G.lookStick.x == 0 && G.stick.x == 0 && G.stick.y == 0");
  await send("touchStart", [1, mx, my]);
  await send("touchMove", [1, mx, my + 70]);
  await wait("G.stick.run");
  const [rx, ry] = await middle('#touch-acts [data-id="ring"]');
  await send("touchStart", [1, mx, my + 70], [3, rx, ry]);
  await wait("G.radial");
  await send("touchEnd");
  await wait("G.stick.x == 0 && G.stick.y == 0");
  await shot("gyorsmenu");
  // a gyűrűn kívüli koppintás bezár, nem választ
  await page.touchscreen.tap(30, 30);
  await wait("!G.radial");
  assert.equal(await state("document.pointerLockElement == null"), true);
  await page.waitForTimeout(300); // a záró koppintás utáni elnyelés (radial.js)

  // izometrikus nézet: egy kar, húzás, kétujjas nagyítás, forgatás
  await page.tap('#tools [data-action="switchView"]');
  await wait("G.mode == 2");
  await page.waitForSelector("#stick-look", { state: "hidden" });
  await page.waitForTimeout(400);
  await shot("iso");
  await act("right");
  assert.equal(await state("G.turn"), 1);
  await act("left");
  const zoom = await state("G.scaleWant");
  await send("touchStart", [1, 400, 200]);
  await send("touchMove", [1, 440, 200]);
  assert.ok(await state("Math.hypot(G.pan.x, G.pan.y) > 0"));
  await send("touchStart", [1, 440, 200], [2, 500, 200]);
  await send("touchMove", [1, 400, 200], [2, 540, 200]);
  await send("touchEnd");
  assert.ok((await state("G.scaleWant")) < zoom, "nem nagyít");
  const at = await state("({ x: G.me.x, y: G.me.y })");
  await send("touchStart", [1, mx, my]);
  await send("touchMove", [1, mx + 60, my]);
  await page.waitForTimeout(500);
  await send("touchEnd");
  assert.ok(
    await state(`Math.hypot(G.me.x - ${at.x}, G.me.y - ${at.y}) > 0.05`),
  );

  // raktér: koppintás egy darab, hosszú nyomás az összes
  await page.evaluate(() => {
    const { G } = window.__game;
    G.me = {
      x: G.van.x - Math.cos(G.van.a) * 0.62,
      y: G.van.y - Math.sin(G.van.a) * 0.62,
    };
  });
  await act("act");
  await wait('G.view == "bag"');
  await shot("rakter");
  const slot = '[data-store="stock"] .slot[data-action="transfer"] >> nth=0',
    all = await state("G.g.stock[0] + G.g.carried.cables[0]");
  await page.tap(slot);
  assert.equal(await state("G.g.carried.cables[0]"), 1);
  const [sx, sy] = await middle(slot);
  await send("touchStart", [1, sx, sy]);
  await page.waitForTimeout(650);
  await send("touchEnd");
  await page.waitForTimeout(200);
  assert.equal(await state("G.g.carried.cables[0]"), all);
  await page.tap('aside [data-action="showCarried"]');
  await shot("inventori");
  await page.tap('aside .slot[data-action="equipSlot"] >> nth=0');
  await wait('G.view == "play" && G.hand');

  // autó: be, gáz a karral, meg, ki
  await act("board");
  await wait("G.ride");
  await send("touchStart", [1, mx, my]);
  await send("touchMove", [1, mx + 20, my - 60]);
  await wait("G.vehicleSpeed > 0.2 && G.wheelTurn > 0.05");
  await shot("auto");
  await send("touchEnd");
  await wait("G.vehicleSpeed == 0");
  await act("board");
  await wait("!G.ride");

  // térkép és menü
  await page.tap('#tools [data-action="toggleMap"]');
  await wait('G.view == "map"');
  await page.tap('#draft [data-action="toggleDraft"]');
  await shot("terkep");
  assert.equal(await state("G.draftOn"), true);
  await page.tap('#tools [data-action="toggleMap"]');
  await page.tap('#tools [data-action="menu"]');
  await wait('G.view == "menu"');
  await shot("menu");
  await page.tap("aside [data-args='[\"off\"]'][data-action=setTouch]");
  await page.waitForSelector("#touch", { state: "hidden" });
  await page.tap("aside [data-args='[\"auto\"]'][data-action=setTouch]");
  await page.tap("aside .panel-head [data-action=hide]");
  await page.waitForSelector("#touch", { state: "visible" });
  await page.tap('#tools [data-action="toggleHelpButton"]');
  await shot("sugo");
  await page.tap('#tools [data-action="toggleHelpButton"]');

  // kötéstálca: 3D-ben két ujjal nagyít, 2D-ben koppintással köt
  await page.evaluate(() => {
    const g = window.__game,
      { G } = g;
    g.applyPlan(G.g, g.ensurePlan(G.g).plan);
    G.g.won = true;
    const n = G.g.nodes.find(
      (n) => n.box && "OA".includes(n.t) && n.links.length,
    );
    n.links = [];
    G.sel = n.id;
    G.chosen = "";
    g.trace();
    g.tray();
    g.trayView("3d");
  });
  await page.waitForTimeout(600);
  await shot("talca3d");
  const canvas = await page.locator(".tray3d canvas").boundingBox();
  assert.ok(canvas.y + canvas.height <= 390, "a 3D-s vászon kilóg");
  const look = () => page.locator(".tray3d canvas").screenshot(),
    wide = await look(),
    [cx, cy] = [canvas.x + canvas.width / 2, canvas.y + canvas.height / 2];
  await send("touchStart", [1, cx - 40, cy], [2, cx + 40, cy]);
  await send("touchMove", [1, cx - 110, cy], [2, cx + 110, cy]);
  await send("touchEnd");
  await page.waitForTimeout(200);
  assert.ok(!wide.equals(await look()), "a két ujj nem nagyít");
  assert.equal(await state("g.node(G.sel).links.length"), 0);
  await page.evaluate(() => window.__game.trayView("2d"));
  await shot("talca2d");
  const ports = page.locator("aside [data-action=trayPort]");
  assert.ok((await ports.count()) > 1);
  await ports.first().tap();
  await ports.last().tap();
  assert.equal(await state("g.node(G.sel).links.length"), 1);
  await page.evaluate(() => window.__game.hide());

  // állva is használható: a gombok és a karok a képen belül vannak
  await page.setViewportSize({ width: 390, height: 844 });
  await page.tap("#rotate button >> text=Folytatom állva");
  await page.waitForSelector("#rotate", { state: "hidden" });
  await page.waitForTimeout(300);
  await shot("allo");
  for (const size of [
    { width: 390, height: 844 },
    { width: 667, height: 375 },
  ])
    for (const mode of [1, 2]) {
      await page.setViewportSize(size);
      await page.evaluate((m) => void (window.__game.G.mode = m), mode);
      await page.waitForTimeout(150);
      const bad = await page.evaluate(() => {
        const list = [
            ...document.querySelectorAll(
              ".stick > div, #touch-acts button, #tools button, header",
            ),
          ].filter((e) => e.offsetParent !== null || e.closest("header")),
          rects = list
            .map((e) => [
              e.dataset.id || e.dataset.action || e.tagName,
              e.getBoundingClientRect(),
            ])
            .filter(([, r]) => r.width),
          out = [];
        rects.forEach(([a, r], i) => {
          if (
            r.left < 0 ||
            r.top < 0 ||
            r.right > innerWidth ||
            r.bottom > innerHeight
          )
            out.push(a + " kilóg");
          for (const [b, q] of rects.slice(i + 1))
            if (
              r.left < q.right &&
              q.left < r.right &&
              r.top < q.bottom &&
              q.top < r.bottom
            )
              out.push(a + " × " + b);
        });
        return out;
      });
      assert.deepEqual(bad, [], JSON.stringify(size) + " " + mode);
    }
  assert.deepEqual(errors, []);
  await context.close();
}
