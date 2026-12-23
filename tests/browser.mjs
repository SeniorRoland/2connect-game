import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { serve } from "./static-server.mjs";
import { touchRun } from "./touch-run.mjs";
import { heistRun } from "./glincs-run.mjs";
import { WALK_SPEED } from "../src/movement.js";

const close = (a, b, eps = 1e-6) =>
  assert.ok(Math.abs(a - b) < eps, a + " ≉ " + b);

await build({ logLevel: "warn" });
const server = await serve("dist");

// A játék ES-modulokból áll, ezért a nevei nem globálisak. A tesztek kódja a
// window.__game (és a közös G állapot) hatókörében fut, így a régi törzsek
// (g, me, turn = t, fresh(8) …) változatlanok maradhatnak. A felülírható
// rajzolófüggvények a renderer testHooks objektumába kerülnek.
const scopeScript = () => {
  const hookable = ["cube", "tag", "cableSegment", "drawCable"];
  Object.defineProperty(window, "__scope", {
    get() {
      const game = window.__game;
      if (!game) return {};
      return (window.__scopeProxy ??= new Proxy(
        {},
        {
          has: (_, k) => typeof k == "string" && (k in game.G || k in game),
          get: (_, k) =>
            k === Symbol.unscopables
              ? undefined
              : k in game.G
                ? game.G[k]
                : game[k],
          set: (_, k, v) => {
            if (k in game.G) game.G[k] = v;
            else if (hookable.includes(k)) {
              if (v === game[k]) delete game.testHooks[k];
              else game.testHooks[k] = v;
            } else game[k] = v;
            return true;
          },
        },
      ));
    },
  });
};
const inGame = (fn, arg) =>
  "(() => { with (window.__scope) { return (" +
  fn +
  ")(" +
  (arg === undefined ? "" : JSON.stringify(arg)) +
  "); } })()";
function bridge(target) {
  const evaluate = target.evaluate.bind(target),
    waitForFunction = target.waitForFunction.bind(target);
  target.evaluate = (fn, arg) =>
    typeof fn == "function" ? evaluate(inGame(fn, arg)) : evaluate(fn, arg);
  target.waitForFunction = (fn, arg, options) =>
    typeof fn == "function"
      ? waitForFunction(inGame(fn, arg), undefined, options)
      : waitForFunction(fn, arg, options);
  return target;
}
const launched = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
// A tesztlapokon nincs service worker (a hálózati elfogást megkerülné); a
// telepítés tesztje a `launched` böngészőből nyit lapot.
const browser = {
  newPage: (options) =>
    launched.newPage({ serviceWorkers: "block", ...options }),
  newContext: (options) => launched.newContext(options),
  close: () => launched.close(),
};
// A kezdőképernyőt a tesztlapok maguktól átlépik (mentés nélkül Normál
// játékot indítanak, félbehagyott mentésnél folytatnak), hogy a régi
// szakaszok változatlanul fussanak; a `manualStart` lap ezt nem teszi.
const autoStartScript = () => {
  const timer = setInterval(() => {
    const game = window.__game;
    if (!game) return;
    clearInterval(timer);
    if (game.G.view != "start") return;
    if (game.G.g && !game.G.g.won) game.resumeGame();
    else {
      game.startGame("normal", true);
      game.endIntro();
    }
  }, 5);
};
const newPage = async ({ manualStart = false, ...options } = {}) => {
  const page = await browser.newPage(options);
  await page.addInitScript(scopeScript);
  // A régi esetek a karácsonyi téma nélkül futnak decemberben is (a téli
  // eset maga kapcsolja be). A tesztlap saját, ideiglenes címen fut.
  await page.addInitScript(() => {
    try {
      localStorage.setItem("2connect.tema", "off");
    } catch {}
  });
  if (!manualStart) await page.addInitScript(autoStartScript);
  return bridge(page);
};
try {
  // A kezdőképernyő elrendezése: minden méretben kitölti a képet, semmi nem
  // lóg ki, a szövegek a képen is olvashatók; kép nélkül is használható.
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [844, 390],
    [390, 844],
  ]) {
    const page = await newPage({
        viewport: { width, height },
        manualStart: true,
      }),
      at = width + "×" + height + ": ";
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(() => window.__game && view == "start");
    await page.evaluate(() => {
      localStorage.setItem(
        "2connect.eredmenyek",
        JSON.stringify(
          Array.from({ length: 10 }, (_, i) => ({
            date: "2026-12-20T10:00:00.000Z",
            level: ["easy", "normal", "hard"][i % 3],
            town: "Homokdomb",
            xp: 1460,
            percent: 121,
            playMs: 3725000,
          })),
        ),
      );
      startGame("normal", true);
      toStart();
    });
    const image = () =>
      page.evaluate(() => {
        const img = document.querySelector("#start .start-image");
        return img.complete && img.naturalWidth;
      });
    await page.waitForFunction(
      () => document.querySelector("#start .start-image").complete,
    );
    assert.equal(await image(), 1920, at + "a kép betölt");
    const look = await page.evaluate(() => {
      const start = document.querySelector("#start"),
        card = document.querySelector(".start-card"),
        box = (el) => el.getBoundingClientRect(),
        rgba = (c) => c.match(/[\d.]+/g).map(Number),
        over = ([r, g, b, a = 1], under) =>
          [r, g, b].map((v, i) => v * a + under[i] * (1 - a)),
        lum = (c) =>
          c
            .map((v) =>
              v / 255 <= 0.03928
                ? v / 255 / 12.92
                : ((v / 255 + 0.055) / 1.055) ** 2.4,
            )
            .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0),
        // a legrosszabb eset: a kártya mögött a kép fehér
        behind = (el) => {
          const chain = [];
          for (let e = el; e != start; e = e.parentElement) chain.unshift(e);
          return chain.reduce(
            (under, e) =>
              over(rgba(getComputedStyle(e).backgroundColor), under),
            [255, 255, 255],
          );
        },
        worst = [...card.querySelectorAll("*")]
          .filter(
            (el) =>
              !el.closest("svg") &&
              el.checkVisibility() &&
              [...el.childNodes].some(
                (n) => n.nodeType == 3 && n.textContent.trim(),
              ),
          )
          .map((el) => {
            const bg = behind(el),
              [a, b] = [
                lum(over(rgba(getComputedStyle(el).color), bg)),
                lum(bg),
              ].sort((p, q) => q - p);
            return [(a + 0.05) / (b + 0.05), el.textContent];
          })
          .sort((p, q) => p[0] - q[0])[0],
        results = card.querySelector(".results");
      return {
        overflowX: start.scrollWidth - start.clientWidth,
        overflowY: start.scrollHeight - start.clientHeight,
        out: [...card.querySelectorAll("button, h1, h2, p, table")]
          .filter(
            (el) =>
              el.checkVisibility() &&
              (box(el).left < box(card).left - 1 ||
                box(el).right > box(card).right + 1),
          )
          .map((el) => el.textContent),
        clipped: results.scrollWidth - results.clientWidth,
        resultsHeight: box(results).height,
        imageWidth: box(document.querySelector(".start-image")).width,
        imageHeight: box(document.querySelector(".start-image")).height,
        worst,
      };
    });
    assert.ok(look.overflowX <= 0, at + "vízszintes görgetés");
    assert.deepEqual(look.out, [], at + "kilógó elem");
    assert.ok(look.clipped <= 0, at + "az eredménytábla nem fér ki");
    assert.ok(
      look.resultsHeight >= 90,
      at + "eredmények: " + look.resultsHeight,
    );
    assert.ok(look.imageWidth >= width - 20, at + "a kép szélessége");
    assert.ok(look.worst[0] >= 4.5, at + "kontraszt: " + look.worst);
    // asztali és fekvő nézetben görgetés nélkül minden látszik
    if (width > height) {
      assert.ok(look.overflowY <= 0, at + "függőleges görgetés");
      assert.ok(look.imageHeight >= height - 1, at + "a kép magassága");
    }
    await page.close();
  }
  // nem betöltő kép: a képernyő ugyanúgy használható, törött kép nem látszik
  {
    const page = await newPage({ manualStart: true });
    await page.route("**/images/*", (route) => route.abort());
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(() => window.__game && view == "start");
    await page.waitForFunction(
      () => document.querySelector("#start .start-image").hidden,
    );
    await page.click("#start [data-args='[\"easy\"]']");
    await page.waitForFunction(() => view == "play" && cursor > 0);
    await page.close();
  }
  // a kép az évszak témáját követi, az O menüben átállítva is
  {
    const page = await newPage({ manualStart: true }),
      src = () =>
        page.evaluate(() =>
          document.querySelector("#start .start-image").getAttribute("src"),
        );
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(() => window.__game && view == "start");
    assert.match(await src(), /^\.\/images\/start-summer\.webp$/);
    await page.evaluate(() => {
      setTheme("on");
      toStart();
    });
    assert.match(await src(), /start-winter/);
    await page.close();
  }
  // Kezdőképernyő: mentés nélkül nincs település; szintválasztás, folytatás,
  // kész mentés, régi mentés, eredmények.
  {
    const startPage = await newPage({
        viewport: { width: 1000, height: 760 },
        manualStart: true,
      }),
      startErrors = [];
    startPage.on("pageerror", (e) => startErrors.push(e.message));
    await startPage.goto(server.url + "?quality=low");
    await startPage.waitForFunction(() => window.__game && view == "start");
    const first = await startPage.evaluate(() => ({
      g: G.g === undefined,
      shown: !document.querySelector("#start").hidden,
      saved: localStorage.field3 ?? null,
      levels: document.querySelectorAll('#start [data-action="startGame"]')
        .length,
      resume: !!document.querySelector('#start [data-action="resumeGame"]'),
    }));
    assert.deepEqual(first, {
      g: true,
      shown: true,
      saved: null,
      levels: 3,
      resume: false,
    });
    assert.equal(
      await startPage.title(),
      "GTMR – Gigabites Türelmet Megkövetelő Rendszer",
    );
    assert.equal(
      await startPage.textContent("#start .version"),
      "v" + JSON.parse(readFileSync("package.json", "utf8")).version,
    );
    // a szintgomb felirata rámutatva és billentyűvel kijelölve is jól olvasható
    const contrastOf = () =>
      startPage.evaluate(() => {
        const lum = (c) => {
            const [r, g, b] = c.match(/\d+(\.\d+)?/g).map(Number);
            const f = (v) => {
              v /= 255;
              return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
            };
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
          },
          ratio = (a, b) => {
            const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
            return (x + 0.05) / (y + 0.05);
          },
          el = document.querySelector("#start [data-args='[\"normal\"]']"),
          bg = getComputedStyle(el).backgroundColor;
        return Math.min(
          ratio(getComputedStyle(el.querySelector("b")).color, bg),
          ratio(getComputedStyle(el.querySelector("small")).color, bg),
        );
      });
    await startPage.hover("#start [data-args='[\"normal\"]']");
    const hoverContrast = await contrastOf();
    assert.ok(hoverContrast >= 4.5, "szintgomb rámutatva: " + hoverContrast);
    await startPage.mouse.move(2, 2);
    await startPage.evaluate(() => document.activeElement?.blur());
    for (let i = 0; i < 8; i++) {
      await startPage.keyboard.press("Tab");
      if (
        await startPage.evaluate(
          () => document.activeElement?.dataset?.args == '["normal"]',
        )
      )
        break;
    }
    const focusContrast = await contrastOf();
    assert.ok(focusContrast >= 4.5, "szintgomb kijelölve: " + focusContrast);
    await startPage.click("#start [data-args='[\"normal\"]']");
    // új játék előtt a bevezető fut, a felület nélkül; a Szóköz kihagyja
    await startPage.waitForFunction(() => view == "intro" && cursor > 0);
    assert.deepEqual(
      await startPage.evaluate(() => [
        ride,
        getComputedStyle(document.querySelector("header")).display,
        JSON.parse(localStorage.field3).van,
      ]),
      [true, "none", await startPage.evaluate(() => LAYOUT.spawn.van)],
    );
    await startPage.keyboard.press("Space");
    await startPage.waitForFunction(() => view == "play" && cursor > 0);
    assert.deepEqual(
      await startPage.evaluate(() => [me, van, ride]),
      await startPage.evaluate(() => [
        LAYOUT.spawn.me,
        LAYOUT.spawn.van,
        false,
      ]),
    );
    const started = await startPage.evaluate(() => ({
      level: g.difficulty,
      hidden: document.querySelector("#start").hidden,
      saved: JSON.parse(localStorage.field3).g.town == g.town,
      mode,
      town: g.town,
    }));
    assert.deepEqual(
      { ...started, town: undefined },
      { level: "normal", hidden: true, saved: true, mode: 1, town: undefined },
    );
    assert.equal(
      await startPage.textContent("header strong"),
      "GTMR",
      "a fejlécben is az új név áll",
    );
    // újratöltve a félbehagyott játék folytatható
    await startPage.reload();
    await startPage.waitForFunction(() => window.__game && view == "start");
    assert.ok(
      await startPage.evaluate(
        () =>
          !!document.querySelector('#start [data-action="resumeGame"]') &&
          document.querySelector("#start").textContent.includes(g.town),
      ),
    );
    // új szint választása megerősítést kér; Mégse után a mentés megmarad
    await startPage.click("#start [data-args='[\"hard\"]']");
    await startPage.waitForSelector("#start .confirm");
    await startPage.click('#start [data-action="toStart"]');
    await startPage.click('#start [data-action="resumeGame"]');
    await startPage.waitForFunction(() => view == "play" && cursor > 0);
    assert.equal(await startPage.evaluate(() => g.town), started.town);
    // az O menü „Új játék…” gombja a kezdőképernyőre visz
    await startPage.evaluate(() => menu());
    await startPage.click('aside [data-action="toStart"]');
    assert.equal(await startPage.evaluate(() => view), "start");
    // győzelem: egy eredmény íródik, a kész mentés kezdőképernyő nélkül tölt be
    await startPage.evaluate(() => {
      resumeGame();
      G.g = buildPlan(G.g, G.g.plan);
      trace();
    });
    await startPage.waitForFunction(() => !ui.hidden);
    const results = await startPage.evaluate(() =>
      JSON.parse(localStorage.getItem("2connect.eredmenyek")),
    );
    assert.equal(results.length, 1);
    assert.equal(results[0].level, "normal");
    assert.equal(results[0].percent, 100);
    await startPage.evaluate(() => save());
    await startPage.reload();
    await startPage.waitForFunction(() => window.__game && cursor > 0);
    assert.equal(await startPage.evaluate(() => view), "play");
    assert.equal(
      await startPage.evaluate(
        () => JSON.parse(localStorage.getItem("2connect.eredmenyek")).length,
      ),
      1,
    );
    // a kezdőképernyő eredménytáblája
    await startPage.evaluate(() => toStart());
    assert.match(
      await startPage.evaluate(
        () => document.querySelector("#start .results").textContent,
      ),
      /Normál.*100%/,
    );
    // régi (terv nélküli) mintamentés: betölt, folytatásként jelenik meg
    const old = readFileSync(
      new URL("./fixtures/field3-noplan.json", import.meta.url),
      "utf8",
    );
    await startPage.evaluate((json) => {
      localStorage.field3 = json;
    }, old);
    await startPage.reload();
    await startPage.waitForFunction(() => window.__game && view == "start");
    assert.ok(
      await startPage.evaluate(() =>
        document
          .querySelector("#start .resume")
          .textContent.includes("Kőpatak"),
      ),
    );
    await startPage.click('#start [data-action="resumeGame"]');
    await startPage.waitForFunction(() => view == "play" && cursor > 0);
    assert.ok(await startPage.evaluate(() => !!g.plan));
    // kompakt inventori: keskeny panel, egy kattintásra kézbe vétel és
    // bezárás; az elfogyott elemre kattintva csak leírás
    await startPage.evaluate(() => {
      G.start = null;
      g.carried.cables = [2, 3, 0, 1];
      g.carried.boxes = [1];
      equip("cable", 1);
      showCarried();
    });
    const inv = await startPage.evaluate(() => ({
      width: ui.getBoundingClientRect().width,
      scroll: ui.scrollWidth <= ui.clientWidth,
      hand: document.querySelector("aside .slot.in-hand")?.dataset.code,
    }));
    assert.ok(inv.width <= 320, "inventori szélesség: " + inv.width);
    assert.deepEqual(
      { ...inv, width: 0 },
      { width: 0, scroll: true, hand: "1×4" },
    );
    await startPage.click('aside .slot[data-code="2×6"]');
    assert.equal(
      await startPage.evaluate(
        () => document.querySelector("aside .slot.selected")?.dataset.code,
      ),
      "2×6",
    );
    assert.match(
      await startPage.evaluate(
        () => document.querySelector("aside .inv-info").textContent,
      ),
      /Kábel 2×6 · 0 db · elfogyott/,
    );
    await startPage.click('aside .slot[data-code="4×6"]');
    assert.deepEqual(await startPage.evaluate(() => [hand, ui.hidden]), [
      "Kábel 4×6",
      true,
    ]);
    // kétszintű gyorsmenü: E nyomva tartva nyílik, WASD léptet, az E
    // elengedése választ
    await startPage.evaluate(() => {
      hide();
      G.ride = false;
      G.start = null;
      G.mode = 2;
      g.carried.cables = [2, 3, 0, 1];
      g.carried.boxes = [1];
      equip("none", 0);
    });
    const before = await startPage.evaluate(() => ({ ...G.me }));
    await startPage.keyboard.down("e");
    await startPage.waitForFunction(() => !!G.radial, null, { timeout: 2000 });
    const ring = await startPage.evaluate(() => ({
      ids: G.radial.items.map((x) => x.id),
      shown: !document.querySelector("#radial").hidden,
      sectors: document.querySelectorAll("#radial .sector").length,
    }));
    assert.deepEqual(ring.ids, ["cable", "box", "empty", "inspect", "tray"]);
    assert.equal(ring.shown, true);
    assert.equal(ring.sectors, ring.ids.length);
    // kijelölés nélkül az elengedés nyitva hagyja
    await startPage.keyboard.up("e");
    assert.ok(await startPage.evaluate(() => !!G.radial), "felengedve nyitva");
    await startPage.keyboard.press("Escape");
    await startPage.keyboard.down("e");
    await startPage.waitForFunction(() => !!G.radial, null, { timeout: 2000 });
    // W: Kábel, W: kifelé az első típusra, D: a következő
    for (const k of ["w", "w", "d"]) await startPage.keyboard.press(k);
    await startPage.waitForTimeout(250);
    assert.deepEqual(
      await startPage.evaluate(() => [
        G.radial.sel,
        G.radial.sub,
        document.querySelectorAll("#radial .fan").length,
        document.querySelector("#radial .fan.selected").dataset.id,
      ]),
      [0, 1, 4, "cable1"],
    );
    assert.deepEqual(await startPage.evaluate(() => ({ ...G.me })), before);
    await startPage.keyboard.up("e");
    assert.deepEqual(
      await startPage.evaluate(() => [
        hand,
        G.radial,
        document.querySelector("#radial").hidden,
      ]),
      ["Kábel 1×4", null, true],
    );
    // rövid E: nincs gyűrű
    await startPage.keyboard.down("e");
    await startPage.waitForTimeout(60);
    await startPage.keyboard.up("e");
    await startPage.waitForTimeout(450);
    assert.equal(await startPage.evaluate(() => G.radial), null);
    // Esc bezárja
    await startPage.keyboard.down("e");
    await startPage.waitForFunction(() => !!G.radial, null, { timeout: 2000 });
    await startPage.keyboard.up("e");
    await startPage.keyboard.press("Escape");
    assert.equal(await startPage.evaluate(() => G.radial), null);
    // FPS: az egér elmozdulása választ (rögzített egérnél is), a nézet nem fordul
    await startPage.evaluate(() => (G.mode = 1));
    await startPage.keyboard.down("e");
    await startPage.waitForFunction(() => !!G.radial, null, { timeout: 2000 });
    const angle0 = await startPage.evaluate(() => G.angle);
    await startPage.evaluate(() =>
      window.dispatchEvent(
        new MouseEvent("mousemove", { movementX: 80, movementY: 0 }),
      ),
    );
    const fpsSel = await startPage.evaluate(() => ({
      sel: G.radial.sel,
      n: G.radial.items.length,
      angle: G.angle,
    }));
    assert.equal(fpsSel.sel, Math.round(fpsSel.n / 4) % fpsSel.n);
    assert.equal(fpsSel.angle, angle0);
    // fel, ki a legyezőre: a harmadik kábeltípus (0 db) nem választható
    const move = (x, y) =>
      startPage.evaluate(
        ([movementX, movementY]) =>
          window.dispatchEvent(
            new MouseEvent("mousemove", { movementX, movementY }),
          ),
        [x, y],
      );
    await move(-80, -100);
    await move(45, -80);
    assert.deepEqual(
      await startPage.evaluate(() => [
        G.radial.sel,
        G.radial.sub,
        document
          .querySelector("#radial .fan.selected")
          .classList.contains("off"),
      ]),
      [0, 2, true],
    );
    await startPage.keyboard.up("e");
    assert.ok(await startPage.evaluate(() => !!G.radial), "tiltottnál nyitva");
    // egy cikkel balra: 1×4, E-re kézbe (a kéz előtte üres)
    await startPage.evaluate(() => equip("none", 0));
    await move(-90, 0);
    await startPage.keyboard.press("e");
    assert.deepEqual(await startPage.evaluate(() => [hand, G.radial]), [
      "Kábel 1×4",
      null,
    ]);
    await startPage.evaluate(() => equip("none", 0));
    // autóban nincs gyűrű
    await startPage.evaluate(() => (G.ride = true));
    await startPage.keyboard.down("e");
    await startPage.waitForTimeout(450);
    await startPage.keyboard.up("e");
    assert.equal(await startPage.evaluate(() => G.radial), null);
    await startPage.evaluate(() => (G.ride = false));
    assert.deepEqual(startErrors, []);
    await startPage.close();
  }
  const page = await newPage({ viewport: { width: 800, height: 600 } });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // A tesztek alacsony minőségen (napárnyék nélkül) futnak, hogy az
  // időzítéses mérések a géptől függetlenek legyenek; az árnyékot külön lap
  // ellenőrzi teljes minőségen.
  await page.goto(server.url + "?quality=low");
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
  // a játék FPS nézetben indul; a tesztek izometrikusan folytatódnak
  assert.equal(await page.evaluate(() => mode), 1);
  // FPS-ben a panel miatt elengedett rögzítést kattintásos bezárás után a
  // játék visszakéri, és az Esc-es bezárás után is (a rögzítést itt álcázzuk).
  await page.evaluate(() => {
    let fake = cv;
    window.__lock = { asked: 0, exit: document.exitPointerLock };
    Object.defineProperty(document, "pointerLockElement", {
      configurable: true,
      get: () => fake,
    });
    document.exitPointerLock = () => (fake = null);
    cv.requestPointerLock = () => {
      __lock.asked++;
      fake = cv;
      return Promise.resolve();
    };
    Object.assign(G, { ride: false, view: "play", lockExit: null });
    hide();
  });
  await page.keyboard.press("i");
  await page.waitForTimeout(200);
  const opened = await page.evaluate(() => ({
    relock: G.relock,
    locked: document.pointerLockElement === cv,
    asked: __lock.asked,
  }));
  assert.deepEqual(opened, { relock: true, locked: false, asked: 0 });
  await page.click('aside [data-action="hide"]');
  await page.waitForTimeout(1300);
  assert.equal(await page.evaluate(() => __lock.asked), 1, "× után visszaáll");
  await page.keyboard.press("i");
  await page.waitForTimeout(200);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(1300);
  assert.equal(await page.evaluate(() => __lock.asked), 2, "Esc után is");
  await page.evaluate(() => {
    delete document.pointerLockElement;
    document.exitPointerLock = __lock.exit;
    delete cv.requestPointerLock;
  });
  await page.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  // Mentés nélkül az új (3-as) település indul, és hiba nélkül kirajzolódik.
  const newTown = await page.evaluate(() => ({
    geometry: g.townGeometry,
    me: { ...me },
    spawn: layoutModule.LAYOUT.spawn.me,
    metrics: [roadHalf, shoulderHalf, mapHalf],
    cursor,
  }));
  assert.equal(newTown.geometry, 3);
  assert.deepEqual(newTown.me, newTown.spawn);
  assert.deepEqual(newTown.metrics, [0.55, 0.91, 14.8]);
  assert.ok(newTown.cursor > 0 && newTown.cursor < 16000);
  assert.deepEqual(errors, []);
  // Régi rajz változatlan: a régi (2-es) település rajzolási hívásai rögzített
  // véletlenmag, szerelőhely és nézet mellett egyeznek a változtatás előtt
  // rögzített mintával (a mintát a teszt első futása írta a régi kódból).
  const classicCubes = await page.evaluate(() => {
    const saved = {
        random: Math.random,
        people: G.people,
        figuresFailed: G.figuresFailed,
      },
      original = cube,
      calls = [];
    let seed = 12345;
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    try {
      freshClassic(8);
      Object.assign(G, {
        me: { x: -1.2, y: 0.4 },
        mode: 2,
        turn: 0,
        camTurn: 0,
        scale: 2.05,
        look: { x: -1.2, y: 0.4 },
        camAt: { x: -1.2, y: 0.4 },
        ride: false,
        start: null,
        people: [],
        figuresFailed: false,
        last: 0,
        W: 800,
        H: 600,
      });
      cube = (...args) => calls.push(args);
      scene();
      return calls;
    } finally {
      cube = original;
      Math.random = saved.random;
      G.people = saved.people;
      G.figuresFailed = saved.figuresFailed;
    }
  });
  {
    const text = JSON.stringify(classicCubes);
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++)
      hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0;
    const sample = {
        count: classicCubes.length,
        hash,
        first: classicCubes.slice(0, 50),
      },
      file = new URL("./fixtures/classic-cubes.json", import.meta.url);
    // A minta csak UPDATE_FIXTURES=1 mellett íródik (újra); hiánya hiba.
    if (process.env.UPDATE_FIXTURES == "1") {
      mkdirSync(new URL("./fixtures/", import.meta.url), { recursive: true });
      writeFileSync(file, JSON.stringify(sample) + "\n");
      console.log(
        "régi rajz mintája rögzítve: tests/fixtures/classic-cubes.json",
      );
    }
    assert.ok(
      existsSync(file),
      "hiányzik a tests/fixtures/classic-cubes.json (UPDATE_FIXTURES=1 írja)",
    );
    const fixture = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(sample.count, fixture.count, "régi rajz: kockaszám");
    assert.deepEqual(sample.first, fixture.first, "régi rajz: első 50 kocka");
    assert.equal(sample.hash, fixture.hash, "régi rajz: összes kocka");
  }
  // Takarás: az ajtó előtt álló szerelőnél a mögötte levő ház nem halványul;
  // amelyik kameraállásból a ház a szerelő elé kerül, onnan igen.
  const doorFade = await page.evaluate(() => {
    const original = cube,
      L = layoutModule.LAYOUT;
    try {
      fresh(8);
      const i = L.lots.findIndex((l) => l.kind == "house"),
        lot = L.lots[i],
        a = lotFacing(i),
        hu = layoutModule.BUILDING_FOOTPRINT.house[0],
        at = {
          x: lot.x + Math.cos(a) * (hu + 0.2),
          y: lot.y + Math.sin(a) * (hu + 0.2),
        };
      return [0, 1, 2, 3].map((turn) => {
        const calls = [];
        Object.assign(G, {
          me: { ...at },
          look: { ...at },
          camAt: { ...at },
          mode: 2,
          turn,
          camTurn: turn,
          scale: 2.05,
          ride: false,
          start: null,
          people: [],
        });
        cube = (...args) => calls.push([...args, G.fading]);
        try {
          scene();
        } finally {
          cube = original;
        }
        const view = Math.PI / 4 + (turn * Math.PI) / 2;
        return {
          // a kamera az ajtó felőli oldalon (a szerelő a ház előtt)
          front:
            -Math.cos(view) * Math.cos(a) - Math.sin(view) * Math.sin(a) > 0,
          faded: calls.filter(
            (c) =>
              c.at(-1) &&
              Math.abs(c[0] - lot.x) < 0.9 &&
              Math.abs(c[1] - lot.y) < 0.9 &&
              c[2] + c[5] > groundH(lot.x, lot.y) + 0.3,
          ).length,
        };
      });
    } finally {
      cube = original;
    }
  });
  for (const d of doorFade)
    assert.equal(
      d.faded > 0,
      !d.front,
      "ajtó előtti takarás: " + JSON.stringify(doorFade),
    );
  // Árnyék és felhők (petike mintájára): teljes minőségen a napfény árnyékot
  // vet, csak a nem lapos kockák (és a szereplők, az autó) vetnek árnyékot; a
  // felhők FPS-ben az égen látszanak (izometrikusan átlátszók), árnyékot nem
  // vetnek; a lapos álárnyék
  // megszűnt. Alacsony minőségen (?quality=low, a többi teszt így fut) nincs
  // napárnyék, és árnyékvető másolat sem készül.
  const skyState = (target) =>
    target.evaluate(() => {
      const L = layoutModule.LAYOUT,
        at = L.spawn.me,
        original = cube,
        calls = [];
      fresh(8);
      Object.assign(G, {
        me: { ...at },
        look: { ...at },
        camAt: { ...at },
        mode: 2,
        ride: false,
      });
      scene();
      const casters = G.casters,
        cubes = G.cursor,
        frame = { ...sun.target.position };
      cube = (...args) => calls.push(args);
      try {
        scene();
      } finally {
        cube = original;
      }
      const clouds = cloudMeshList();
      return {
        quality: { ...G.quality },
        enabled: renderer.shadowMap.enabled,
        sun: sun.castShadow,
        mapSize: sun.shadow.mapSize.x,
        casters,
        cubes,
        frame,
        at,
        plates: calls.filter((c) => c[6] == 0x4b6068).length,
        clouds: clouds.length,
        cloudSeen: clouds.every(
          (m) => ortho.layers.test(m.layers) && fps.layers.test(m.layers),
        ),
        cloudShadow: clouds.some(
          (m) => m.castShadow || sun.shadow.camera.layers.test(m.layers),
        ),
        groundShadow: sun.shadow.camera.layers.test(mesh.layers),
      };
    });
  const low = await skyState(page);
  assert.deepEqual(low.quality, { level: 0, forced: true });
  assert.deepEqual(
    [low.sun, low.casters, low.plates, low.cloudSeen, low.cloudShadow],
    [false, 0, 0, true, false],
    "alacsony minőség: " + JSON.stringify(low),
  );
  const skyPage = await newPage({ viewport: { width: 800, height: 600 } });
  await skyPage.goto(server.url + "?quality=high");
  await skyPage.waitForFunction(
    () => typeof cursor !== "undefined" && cursor > 0,
  );
  await skyPage.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  const sky = await skyState(skyPage);
  await skyPage.close();
  assert.deepEqual(sky.quality, { level: 2, forced: true });
  assert.ok(sky.enabled && sky.sun && sky.mapSize == 2048, "árnyéktérkép");
  assert.ok(
    sky.casters > 0 && sky.casters < sky.cubes,
    "árnyékvetők: " + sky.casters + " / " + sky.cubes,
  );
  assert.ok(
    Math.abs(sky.frame.x - sky.at.x) < 0.01 &&
      Math.abs(sky.frame.y + sky.at.y) < 0.01,
    "az árnyékkeret a szerelőt követi",
  );
  assert.equal(sky.plates, 0, "nincs lapos álárnyék");
  assert.ok(sky.clouds >= 6, "felhők");
  assert.deepEqual(
    [sky.cloudSeen, sky.cloudShadow, sky.groundShadow],
    [true, false, false],
  );
  // Oszlop és passzív doboz: vékony oszlop, a doboz kicsi, az oszlop
  // oldalán, a régi helyénél magasabban áll (nem öleli körbe az oszlopot).
  const poleParts = await page.evaluate(() => {
    const original = cube,
      calls = [];
    try {
      freshClassic(8);
      const pole = G.g.nodes.find((n) => n.t == "O");
      pole.box = true;
      Object.assign(G, {
        me: { x: pole.x + 0.5, y: pole.y },
        look: { x: pole.x, y: pole.y },
        camAt: { x: pole.x, y: pole.y },
        mode: 2,
        ride: false,
        people: [],
      });
      cube = (...args) => calls.push(args);
      scene();
      const near = (c) => Math.hypot(c[0] - pole.x, c[1] - pole.y) < 0.2;
      return {
        pole: calls.filter((c) => c[6] == 0x976541 && near(c)),
        box: calls.filter((c) => c[6] == 0x14b8ac && near(c)),
        at: { x: pole.x, y: pole.y },
      };
    } finally {
      cube = original;
    }
  });
  assert.equal(poleParts.pole.length, 1, "egy oszloptörzs");
  assert.ok(
    poleParts.pole[0][3] <= 0.026 && poleParts.pole[0][4] <= 0.026,
    "vékony oszlop",
  );
  assert.equal(poleParts.box.length, 1, "egy doboz");
  {
    const [bx, by, bh, ba, bb, bl] = poleParts.box[0],
      off = Math.hypot(bx - poleParts.at.x, by - poleParts.at.y);
    assert.ok(Math.max(ba, bb) <= 0.05 && bl <= 0.13, "kisebb doboz");
    assert.ok(bh >= 0.6 && bh + bl <= 0.85, "magasabban, a keresztkar alatt");
    assert.ok(
      off >= 0.025 + Math.min(ba, bb) - 1e-6,
      "az oszlop oldalán, kiállva",
    );
  }
  // Karácsonyi téma: bekapcsolva havas a talaj, a főtéren fenyő és bódék,
  // a kockaszám a keret alatt marad; kikapcsolva nincs téli kocka.
  const winterDrawing = await page.evaluate(() => {
    const original = cube,
      plaza = { x: -5.2, y: 1.0 },
      saved = G.people;
    function frame(theme, extra = {}) {
      const colors = new Set();
      let count = 0;
      Object.assign(G, {
        theme,
        me: { ...plaza },
        look: { ...plaza },
        camAt: { ...plaza },
        mode: 2,
        turn: 0,
        camTurn: 0,
        scale: CAM.ZOOM_MAX,
        ride: false,
        start: null,
        people: [],
        ...extra,
      });
      stepSnowfall(0.016);
      cube = (...args) => {
        count++;
        colors.add(args[6]);
      };
      try {
        scene();
      } finally {
        cube = original;
      }
      return {
        count,
        snow: colors.has(0xeef2f6),
        pine: colors.has(0x2f6b3a),
        grass: colors.has(0x91c972),
        awning: colors.has(0xd23a3a),
      };
    }
    try {
      fresh(8);
      const on = frame("on"),
        fps = frame("on", { mode: 1, angle: 0, pitch: 0 }),
        off = frame("off");
      return { on, fps, off };
    } finally {
      G.people = saved;
      G.theme = "off";
    }
  });
  assert.ok(
    winterDrawing.on.snow && winterDrawing.on.pine,
    "téli talaj és fenyő",
  );
  assert.ok(
    winterDrawing.on.awning && !winterDrawing.on.grass,
    "bódé, fű nélkül",
  );
  assert.ok(
    winterDrawing.on.count < 16000 && winterDrawing.fps.count < 16000,
    "kockakeret",
  );
  assert.ok(
    !winterDrawing.off.snow &&
      !winterDrawing.off.pine &&
      !winterDrawing.off.awning,
    "kikapcsolva nincs tél",
  );
  assert.ok(winterDrawing.off.grass);

  // Új település rajza: a hívásokat a testHooks.cube gyűjti (az áttetszőséggel).
  const townDrawing = await page.evaluate(() => {
    const original = cube,
      L = layoutModule.LAYOUT,
      saved = G.people;
    function frame(at, extra = {}) {
      const calls = [];
      Object.assign(G, {
        me: { ...at },
        look: { ...at },
        camAt: { ...at },
        mode: 2,
        turn: 0,
        camTurn: 0,
        scale: 2.05,
        ride: false,
        start: null,
        people: [],
        ...extra,
      });
      cube = (...args) => calls.push([...args, G.fading]);
      try {
        scene();
      } finally {
        cube = original;
      }
      return calls;
    }
    // A telek (középpont ± fél) körüli, nem talajlap méretű kockák.
    const within = (calls, x, y, hx, hy) =>
      calls.filter(
        (c) =>
          Math.abs(c[0] - x) < hx &&
          Math.abs(c[1] - y) < hy &&
          c[3] < 3 &&
          c[4] < 3,
      );
    try {
      fresh(8);
      const chosen = new Set(
        G.g.nodes.filter((n) => n.t == "H").map((n) => n.lot),
      );
      // Kertvárosi telek a felső teraszon: van épületkocka a terasz szintjén.
      const house = L.lots.find((l) => l.kind == "house"),
        terrace = within(frame(house), house.x, house.y, 0.4, 0.4).filter(
          (c) => c[2] >= 1.08 - 1e-6 && c[2] < 1.5,
        ).length;
      // Díszletház: nem választott panelház telkén a szerelő; a ház áttetsző.
      const idle = L.lots.findIndex(
          (l, i) => l.kind == "panel" && !chosen.has(i),
        ),
        lot = L.lots[idle],
        ghosts = within(frame(lot), lot.x, lot.y, 2, 0.5).filter(
          (c) => c.at(-1) && c[2] + c[5] > 1,
        ).length;
      // Kiválogatás: a (14, 14) sarokból 25-nél messzebbi telkeken nincs kocka.
      const corner = { x: 14, y: 14 },
        calls = frame(corner),
        far = L.lots.filter(
          (l) => Math.hypot(l.x - corner.x, l.y - corner.y) >= 25,
        ),
        farCubes = far.reduce(
          (sum, l) => sum + within(calls, l.x, l.y, 0.9, 0.9).length,
          0,
        );
      // Kockaszám a legnagyobb izometrikus nagyításnál és FPS-ben, négy
      // irányban, a település több pontján.
      const counts = [];
      for (const at of [
        { x: -4, y: 1 },
        { x: 2, y: -1.4 },
        { x: -6, y: 9 },
        { x: 2, y: -8 },
      ]) {
        counts.push(frame(at, { scale: CAM.ZOOM_MAX }).length);
        for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2])
          counts.push(frame(at, { mode: 1, angle, pitch: 0 }).length);
      }
      // FPS-ben a távoli (9-nél messzebbi) előfizetői épület is látszik, és
      // csak a kirajzolt épületnek van felirata.
      const tags = [],
        originalTag = tag;
      tag = (n) => tags.push(n.id);
      let fpsCalls;
      try {
        fpsCalls = frame(L.spawn.me, {
          mode: 1,
          angle: -Math.PI / 2,
          pitch: 0,
        });
      } finally {
        tag = originalTag;
      }
      const fpsHouses = G.g.nodes
        .filter((n) => n.t == "H")
        .map((n) => {
          const h = terrainModule.groundH(n.x, n.y),
            d = Math.hypot(n.x - L.spawn.me.x, n.y - L.spawn.me.y);
          return {
            far: d > 9,
            labelled: d <= 12,
            drawn: within(fpsCalls, n.x, n.y, 0.5, 0.5).some(
              (c) => c[2] >= h - 1e-6 && c[2] < h + 0.2 && c[5] >= 0.4,
            ),
            tagged: tags.includes(n.id),
          };
        });
      // Panelház: 20 előfizetőnél a panel H fölött a legmagasabb kocka
      // eléri a szintszám × 0,54-et.
      fresh(20);
      // FPS-ben a 12-nél távolabbi csomópontnak (O, A, K, H) nincs felirata.
      const fpsTags = [];
      tag = (n) => fpsTags.push(n);
      try {
        frame(L.spawn.me, { mode: 1, angle: -Math.PI / 2, pitch: 0 });
      } finally {
        tag = originalTag;
      }
      const tagFar = fpsTags
        .filter((n) => G.g.nodes.includes(n))
        .map((n) => Math.hypot(n.x - L.spawn.me.x, n.y - L.spawn.me.y));
      const panel = G.g.nodes.find((n) => n.t == "H" && n.kind == "panel"),
        top = Math.max(
          ...within(
            frame({ x: panel.x, y: panel.y + 1.2 }),
            panel.x,
            panel.y,
            2.5,
            0.8,
          ).map((c) => c[2] + c[5]),
        );
      // Kis házszám: 3 előfizetőnél nincs panel H, mégis minden panelház áll
      // (legalább 4 szint magasan) és takar, ha a szerelő mögötte van.
      fresh(3);
      const smallTown = {
        panelNodes: G.g.nodes.filter((n) => n.kind == "panel").length,
        standing: L.lots
          .filter((l) => l.kind == "panel")
          .map((l) => {
            const calls = within(frame(l), l.x, l.y, 2.5, 0.8);
            return [
              Math.max(...calls.map((c) => c[2] + c[5])) >= 4 * 0.54,
              calls.some((c) => c.at(-1)),
            ];
          }),
      };
      return {
        maxCount: Math.max(...counts),
        fpsHouses,
        tagFar,
        smallTown,
        terrace,
        ghosts,
        far: far.length,
        farCubes,
        count: calls.length,
        panelTop: top,
        panelWant:
          terrainModule.groundH(panel.x, panel.y) + houseFloors(panel) * 0.54,
      };
    } finally {
      G.people = saved;
    }
  });
  assert.ok(townDrawing.terrace > 0, "új település terasza");
  assert.equal(townDrawing.smallTown.panelNodes, 0);
  assert.ok(townDrawing.smallTown.standing.length >= 3);
  assert.ok(
    townDrawing.smallTown.standing.every(([tall, ghost]) => tall && ghost),
    "kis házszám: panelházak díszletként",
  );
  assert.ok(
    townDrawing.panelTop >= townDrawing.panelWant - 1e-9,
    "panelház magassága: " + townDrawing.panelTop,
  );
  assert.ok(townDrawing.ghosts > 0, "díszletház takar");
  assert.ok(townDrawing.far > 5, "kiválogatás: távoli telkek");
  assert.equal(townDrawing.farCubes, 0, "kiválogatás: távoli telek kockái");
  assert.ok(townDrawing.count < 16000, "kiválogatás: " + townDrawing.count);
  assert.ok(
    townDrawing.maxCount < 16000,
    "kockaszám nagyításnál és FPS-ben: " + townDrawing.maxCount,
  );
  assert.ok(
    townDrawing.fpsHouses.some((h) => h.far && h.drawn),
    "FPS: távoli épület látszik",
  );
  for (const h of townDrawing.fpsHouses)
    assert.equal(
      h.tagged,
      h.drawn && h.labelled,
      "FPS: felirat csak kirajzolt, 12-n belüli épületen",
    );
  assert.ok(townDrawing.tagFar.length > 0, "FPS: van felirat a közelben");
  assert.ok(
    townDrawing.tagFar.every((d) => d <= 12),
    "FPS: távoli csomópont felirata: " + Math.max(...townDrawing.tagFar),
  );
  // A további esetek a régi rács koordinátáira épülnek.
  await page.evaluate(() => freshClassic(8));
  const npcCollision = await page.evaluate(() => ({
    roadside: personBlocksMovement(
      { x: 0.1, y: 0.62 },
      { x: 0, y: 0 },
      { x: 0.02, y: 0 },
      true,
      0,
    ),
    ahead: personBlocksMovement(
      { x: 0.52, y: 0 },
      { x: 0, y: 0 },
      { x: 0.02, y: 0 },
      true,
      0,
    ),
    walking: personBlocksMovement(
      { x: 0.1, y: 0 },
      { x: 0, y: 0 },
      { x: 0.02, y: 0 },
      false,
      0,
    ),
    retreat: personBlocksMovement(
      { x: 0.5, y: 0 },
      { x: 0, y: 0 },
      { x: -0.02, y: 0 },
      true,
      0,
    ),
    rotatedAhead: personBlocksMovement(
      { x: 0, y: 0.52 },
      { x: 0, y: 0 },
      { x: 0, y: 0.02 },
      true,
      Math.PI / 2,
    ),
    rotatedSide: personBlocksMovement(
      { x: 0.62, y: 0.1 },
      { x: 0, y: 0 },
      { x: 0, y: 0.02 },
      true,
      Math.PI / 2,
    ),
  }));
  assert.deepEqual(npcCollision, {
    roadside: false,
    ahead: true,
    walking: true,
    retreat: false,
    rotatedAhead: true,
    rotatedSide: false,
  });
  const isoMoves = await page.evaluate(async () => {
    let spot = null;
    for (let x = -4; x <= 4 && !spot; x += 0.25)
      for (let y = -4; y <= 4 && !spot; y += 0.25)
        if (
          !g.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 0.9) &&
          Math.hypot(van.x - x, van.y - y) > 1.2
        )
          spot = { x, y };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
      project = (x, y) => {
        let v = new THREE.Vector3(x, -y, 0).project(ortho);
        return [(v.x * W) / 2, (-v.y * H) / 2];
      },
      result = [],
      saved = {
        me: { ...me },
        angle,
        people: people.map((p) => ({ x: p.x, y: p.y })),
      };
    for (let t of [0, 1, 2, 3, 0.37]) {
      turn = camTurn = t;
      let row = [];
      for (let key of ["w", "d", "s", "a"]) {
        people.forEach((p) => Object.assign(p, { x: 9, y: 9 }));
        Object.assign(me, spot);
        await wait(60);
        let before = { ...me };
        dispatchEvent(new KeyboardEvent("keydown", { key }));
        // gyorsulással 400 ms alatt kb. 0,1 (a küszöb 0,05); ha a gép közben
        // megakadt, legfeljebb 2 mp-ig vár az elmozdulásra
        await wait(400);
        const until = performance.now() + 1600;
        while (
          Math.hypot(me.x - before.x, me.y - before.y) <= 0.05 &&
          performance.now() < until
        )
          await wait(30);
        dispatchEvent(new KeyboardEvent("keyup", { key }));
        await wait(60);
        let a = project(before.x, before.y),
          b = project(me.x, me.y);
        let quarter = Math.round(
          (Math.atan2(a[1] - b[1], b[0] - a[0]) * 2) / Math.PI,
        );
        row.push(
          Math.hypot(me.x - before.x, me.y - before.y) > 0.05
            ? (quarter + 4) % 4
            : null,
        );
      }
      result.push(row);
    }
    turn = camTurn = 0;
    Object.assign(me, saved.me);
    angle = saved.angle;
    people.forEach((p, i) => Object.assign(p, saved.people[i]));
    return result;
  });
  // Képernyőn: W fel (1), D jobbra (0), S le (3), A balra (2) minden kameraállásban.
  assert.deepEqual(isoMoves, Array(5).fill([1, 0, 3, 2]));
  // a figura finoman fordul be, a haladás iránya azonnal a képernyő szerinti
  const facing = await page.evaluate(async () => {
    people.forEach((p) => Object.assign(p, { x: 9, y: 9 }));
    angle = facing = isoView(camTurn);
    dispatchEvent(new KeyboardEvent("keydown", { key: "d" }));
    await new Promise((r) => setTimeout(r, 60));
    const mid = facing - isoView(camTurn),
      move = angle - isoView(camTurn);
    await new Promise((r) => setTimeout(r, 700));
    dispatchEvent(new KeyboardEvent("keyup", { key: "d" }));
    return [mid, move, facing - isoView(camTurn)];
  });
  assert.ok(
    facing[0] > 0.05 && facing[0] < 1.4,
    "fordulás közben: " + facing[0],
  );
  close(facing[1], Math.PI / 2, 1e-6);
  close(facing[2], Math.PI / 2, 0.03);
  // → áttűnéssel érkezik; szabad szögből a következő sarokra
  await page.evaluate(() => {
    turn = camTurn = 0;
  });
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(40);
  const mid = await page.evaluate(() => camTurn);
  assert.ok(mid > 0 && mid < 1, "áttűnés közben: " + mid);
  await page.waitForTimeout(900);
  assert.ok(await page.evaluate(() => Math.abs(camTurn - 1) < 0.01));
  await page.evaluate(() => {
    turn = camTurn = 0.37;
  });
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.evaluate(() => turn), 0);
  // nagyítás: + − Z
  await page.keyboard.press("+");
  close(await page.evaluate(() => scaleWant), 1.87);
  await page.keyboard.press("-");
  await page.keyboard.press("-");
  close(await page.evaluate(() => scaleWant), 2.23);
  await page.keyboard.press("z");
  assert.equal(await page.evaluate(() => scaleWant), 2.05);
  // körülnézés bal gombbal: a szerelő képe a kézzel mozog, nincs egérrögzítés
  await page.waitForTimeout(1200);
  const screenX = () =>
    page.evaluate(
      () => (new THREE.Vector3(me.x, -me.y, 0).project(ortho).x * W) / 2,
    );
  const x0 = await screenX();
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(500, 300, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const shift = (await screenX()) - x0;
  assert.ok(Math.abs(shift - 100) < 20, "húzás eltolása: " + shift);
  assert.equal(await page.evaluate(() => document.pointerLockElement), null);
  assert.ok(await page.evaluate(() => ui.hidden));
  await page.waitForTimeout(6000);
  assert.ok(await page.evaluate(() => Math.hypot(pan.x, pan.y) < 0.02));
  // középső gombbal húzás: azonnali szabad forgatás
  const t0 = await page.evaluate(() => turn);
  await page.mouse.move(400, 300);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(500, 300, { steps: 5 });
  await page.mouse.up({ button: "middle" });
  close(
    (await page.evaluate(() => turn)) - t0,
    (100 * 0.008) / (Math.PI / 2),
    0.02,
  );
  // V: FPS-ben a húzás nem csúsztat, vissza izometrikusba a szög megmarad
  const keep = await page.evaluate(() => turn);
  await page.keyboard.press("v");
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(480, 300, { steps: 4 });
  await page.mouse.up();
  assert.ok(await page.evaluate(() => Math.hypot(pan.x, pan.y) < 0.02));
  await page.keyboard.press("Escape");
  await page.keyboard.press("v");
  assert.equal(await page.evaluate(() => turn), keep);
  // térkép nyitva: a nagyítóbillentyű nem hat
  await page.keyboard.press("m");
  await page.keyboard.press("+");
  assert.equal(await page.evaluate(() => scaleWant), 2.05);
  await page.keyboard.press("m");
  await page.evaluate(() => {
    turn = camTurn = 0;
  });
  // körülnézés után a feliratrejtés a szerelőhöz igazodik, nem a képközéphez
  await page.evaluate(() => {
    pan.x = 1.5;
    pan.y = 0;
    pan.t = 0;
  });
  await page.waitForTimeout(150);
  assert.deepEqual(
    await page.evaluate(() => [
      hidesLabel(...project(look.x, look.y, 0.29)),
      hidesLabel(...project(me.x, me.y, 0.29)),
    ]),
    [false, true],
  );
  // gomb nélküli egérmozgás (pl. ablakváltás után) nem folytatja a húzást
  const stuck = await page.evaluate(() => {
    const down = () =>
        cv.dispatchEvent(
          new MouseEvent("mousedown", {
            button: 0,
            buttons: 1,
            clientX: 400,
            clientY: 300,
          }),
        ),
      move = (buttons, x) =>
        dispatchEvent(
          new MouseEvent("mousemove", { buttons, clientX: x, clientY: 300 }),
        ),
      size = () => Math.hypot(pan.x, pan.y);
    pan.x = pan.y = 0;
    down();
    move(1, 480);
    const held = size();
    pan.x = pan.y = 0;
    move(0, 560);
    const released = size();
    down();
    dispatchEvent(new Event("blur"));
    move(1, 480);
    return [held > 0, released, size()];
  });
  assert.deepEqual(stuck, [true, 0, 0]);
  await page.evaluate(() => {
    pan.t = 99;
  });
  // súgó és HUD az új irányítással: a teljes billentyűlista a H súgóban,
  // az alsó sáv csak a végrehajtható funkciókat mutatja (11. szakasz)
  // a billentyűk ikonként (keyicons.js): a felirat az aria-labelben
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#help dt")].some(
      (dt) =>
        dt.querySelector('[aria-label="Bal gombbal húzva"] .b.left.on') &&
        /körülnézés/.test(dt.nextElementSibling.textContent),
    ),
  );
  assert.ok(
    await page.evaluate(
      () =>
        !!document.querySelector('#help [aria-label="E nyomva"] .cap.hold') &&
        !!document.querySelector(
          '#help [aria-label="Középső gombbal húzva"] .b.mid.on',
        ),
    ),
    "súgó: nyomva tartás és középső egérgomb ikonja",
  );
  assert.doesNotMatch(
    await page.locator("footer").textContent(),
    /Körülnézés|Inventori|Menü/,
    "az alsó sávban nincs statikus billentyűlista",
  );
  // a bal felső sarokban a valós helyi idő (óó:pp)
  const clock = await page.locator("header .clock").innerText(),
    hhmm = await page.evaluate(() => window.__game.clockText());
  assert.match(clock, /^\d\d:\d\d$/);
  assert.equal(clock, hhmm);
  // súgó (petike mintájára): H kapcsolja, a helyzethez illő billentyűkkel
  const helpBox = page.locator("#help");
  assert.ok(await helpBox.isVisible(), "a súgó alapból látszik");
  assert.match(await helpBox.innerText(), /Shift\s*futás/);
  assert.match(await helpBox.innerText(), /O\s*menü/);
  assert.match(await helpBox.innerText(), /U\s*útmutató/);
  await page.keyboard.press("h");
  await helpBox.waitFor({ state: "hidden", timeout: 2000 }); // H elrejti
  await page.keyboard.press("h");
  await helpBox.waitFor({ state: "visible", timeout: 2000 }); // H újra mutatja
  // jobb felső ikonsor a régi infópanel helyén; az üzenet felül középen
  await page.evaluate(() => document.exitPointerLock?.());
  assert.equal(await page.locator("#tip").count(), 0, "nincs infópanel");
  const tools = page.locator("#tools button.tool");
  // hatodik ikon: teljes képernyő (K), csak ahol a böngésző engedi (az U útmutatóval együtt)
  const fsOk = await page.evaluate(() => document.fullscreenEnabled);
  assert.equal(await tools.count(), fsOk ? 6 : 5);
  if (fsOk) {
    const fsBtn = page.locator('#tools [data-action="toggleFullscreen"]');
    assert.equal(await fsBtn.getAttribute("title"), "Teljes képernyő · K");
    await fsBtn.click();
    await page.waitForFunction(() => __game.G.fullscreen, undefined, {
      timeout: 3000,
    });
    assert.ok(await page.evaluate(() => !!document.fullscreenElement));
    await page.waitForFunction(
      () =>
        document
          .querySelector('#tools [data-action="toggleFullscreen"]')
          ?.getAttribute("aria-pressed") == "true",
      undefined,
      { timeout: 2000 },
    );
    // kilépés ugyanazzal az ikonnal; kilépéskor a billentyűzár is megszűnik
    await page.locator('#tools [data-action="toggleFullscreen"]').click();
    await page.waitForFunction(() => !__game.G.fullscreen, undefined, {
      timeout: 3000,
    });
    assert.equal(await page.evaluate(() => __game.G.escLocked), false);
  }
  const toolBox = await page.locator("#tools").boundingBox();
  assert.ok(
    toolBox.x + toolBox.width > 800 - 30 && toolBox.y < 30,
    "jobb felső sarok",
  );
  const modeBefore = await page.evaluate(() => mode);
  await page.locator('#tools [data-action="switchView"]').click();
  assert.notEqual(await page.evaluate(() => mode), modeBefore);
  await page.locator('#tools [data-action="switchView"]').click();
  assert.equal(await page.evaluate(() => mode), modeBefore);
  await page.locator('#tools [data-action="toggleHelpButton"]').click();
  await helpBox.waitFor({ state: "hidden", timeout: 2000 });
  await page.locator('#tools [data-action="toggleHelpButton"]').click();
  await helpBox.waitFor({ state: "visible", timeout: 2000 });
  // egérikon: a kitöltött gomb a rajz színével (nem a globális .on sötétje)
  const mouseFills = await page.evaluate(() =>
    [...document.querySelectorAll(".keys .mouse .on")].map(
      (e) =>
        getComputedStyle(e).fill == getComputedStyle(e.closest(".keys")).color,
    ),
  );
  assert.ok(
    mouseFills.length > 0 && mouseFills.every(Boolean),
    "egérikon kitöltése",
  );
  const mutedBefore = await page.evaluate(() => !!sound.muted);
  await page.locator('#tools [data-action="toggleSound"]').click();
  assert.equal(await page.evaluate(() => !!sound.muted), !mutedBefore);
  await page.locator("#toast").waitFor({ state: "visible", timeout: 2000 });
  assert.match(
    await page.locator("#toast").innerText(),
    /Hang (némítva|bekapcsolva)/,
  );
  await page.locator('#tools [data-action="toggleSound"]').click();
  assert.equal(await page.evaluate(() => !!sound.muted), mutedBefore);
  await page.locator('#tools [data-action="toggleMap"]').click();
  assert.equal(await page.evaluate(() => view), "map");
  await page.waitForFunction(
    () =>
      document
        .querySelector('#tools [data-action="toggleMap"]')
        ?.getAttribute("aria-pressed") == "true",
    undefined,
    { timeout: 2000 },
  );
  // térkép: jelmagyarázat jobb felül, az alsó sávon csak az M
  const legend = await page.evaluate(() => {
    const l = document.getElementById("legend");
    return {
      shown: !l.hidden,
      right: innerWidth - l.getBoundingClientRect().right,
      text: l.textContent,
      foot: document.querySelector("footer").textContent,
    };
  });
  assert.ok(legend.shown && legend.right < 40, "jelmagyarázat jobb felül");
  assert.match(legend.text, /központ[\s\S]*szakadás/);
  assert.match(legend.foot, /^P\s*Tervezés\s*M\s*Vissza$/);
  await page.locator('#tools [data-action="toggleMap"]').click();
  assert.equal(await page.evaluate(() => view), "play");
  // a jelmagyarázat a következő képkockán tűnik el
  await page.waitForFunction(
    () => document.getElementById("legend").hidden,
    undefined,
    { timeout: 2000 },
  );
  // O: menü; a panel fejléce ragadós, benne a bezárógomb
  await page.keyboard.press("o");
  await helpBox.waitFor({ state: "hidden", timeout: 2000 }); // panel alatt nincs súgó
  const head = await page.evaluate(() => {
    const h = document.querySelector("aside .panel-head");
    return {
      sticky: getComputedStyle(h).position,
      title: h.querySelector("h2").textContent,
      close: h.querySelector("button[data-action=hide]")?.textContent,
    };
  });
  assert.deepEqual(head, {
    sticky: "sticky",
    title: "Menü",
    close: "×Bezárás · Esc",
  });
  // a menü szűk: hangerő, téma három opciógombbal (az aktív kiemelve), új játék, bezárás
  const menuText = await page.locator("aside").innerText();
  assert.doesNotMatch(menuText, /Izometrikus nézetben|kötéstálcában/);
  const themeBefore = await page.evaluate(() => G.theme),
    themeButton = (v) =>
      page.locator(`aside [data-action="setTheme"][data-args='["${v}"]']`),
    pressedTheme = () =>
      page
        .locator('aside [aria-pressed="true"][data-action="setTheme"]')
        .innerText();
  assert.deepEqual(
    (await page.locator('aside [data-action="setTheme"]').allInnerTexts()).map(
      (t) => t.replace("✓ ", ""),
    ),
    ["Automatikus", "Mindig karácsony", "Soha"],
  );
  await themeButton(themeBefore == "off" ? "on" : "off").click();
  assert.equal(
    await pressedTheme(),
    themeBefore == "off" ? "Mindig karácsony" : "Soha",
  );
  await themeButton(themeBefore).click(); // vissza az eredeti témára
  assert.equal(await page.evaluate(() => G.theme), themeBefore);
  await page.click('aside .menu-actions [data-action="hide"]');
  assert.equal(await page.evaluate(() => view), "play");
  // U: útmutató, Esc zárja; az ikonsor gombja is nyitja
  await page.keyboard.press("u");
  await page.waitForFunction(() => view == "guide");
  const help = await page.locator("aside").innerText();
  assert.match(help, /A cél/);
  assert.match(help, /Így működik/);
  assert.match(help, /Szabályok/);
  assert.match(help, /Irányítás/);
  assert.match(help, /futás/);
  assert.ok(
    (await page.locator("aside .guide .keys").count()) > 15,
    "a billentyűk ikonként",
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => view == "play");
  await page.locator('#tools [data-action="guide"]').click();
  await page.waitForFunction(() => view == "guide");
  await page.locator('#tools [data-action="guide"]').click();
  await page.waitForFunction(() => view == "play");
  // betűtípus: a Patrick Hand helyben betöltődik
  assert.ok(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return document.fonts.check('16px "Patrick Hand"', "ő");
    }),
    "Patrick Hand betöltve",
  );
  assert.match(
    await page.evaluate(() => getComputedStyle(document.body).fontFamily),
    /Patrick Hand/,
  );
  assert.doesNotMatch(
    (await page.locator("footer").textContent()) || "",
    /Shift/,
    "a futás a súgóban, nem az alsó sávban",
  );
  await page.keyboard.press("Escape");
  const drivingPage = await newPage({
    viewport: { width: 800, height: 600 },
  });
  await drivingPage.goto(server.url + "?quality=low");
  await drivingPage.waitForFunction(
    () => typeof cursor !== "undefined" && cursor > 0,
  );
  await drivingPage.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  const pedestrianRoutes = await drivingPage.evaluate(() => {
    freshClassic(8);
    g.nodes = [];
    g.trees = [];
    me = { x: 5, y: 5 };
    van = { x: 5, y: 5 };
    populationMap = null;
    view = "play";
    walk(0);
    let before = people.map((p) => ({ x: p.x, y: p.y }));
    walk(0.5);
    return {
      count: people.length,
      moved: people.filter(
        (p, i) => Math.hypot(p.x - before[i].x, p.y - before[i].y) > 0.01,
      ).length,
      distances: people.map((p) => roadDistance(p.x, p.y, roads()[p.road])),
    };
  });
  assert.equal(pedestrianRoutes.count, 6);
  assert.ok(pedestrianRoutes.moved >= 3);
  assert.ok(
    pedestrianRoutes.distances.every((d) => Math.abs(d - 0.605) < 0.01),
  );
  await drivingPage.evaluate(() => {
    freshClassic(8);
    view = "play";
    mode = 2;
    ride = true;
    angle = 0;
    vehicleSpeed = 0;
    me = { x: 0, y: 0 };
    Object.assign(van, me, { a: 0 });
    populationMap = g;
    people = [{ x: 0.5, y: 0.61, pause: 10000 }];
  });
  await drivingPage.keyboard.down("w");
  await drivingPage.waitForTimeout(1000);
  await drivingPage.keyboard.up("w");
  assert.ok(await drivingPage.evaluate(() => me.x > 0.2));
  await drivingPage.evaluate(() => {
    me = { x: 0, y: 0 };
    Object.assign(van, me);
    vehicleSpeed = 0;
    people = [{ x: 0.52, y: 0, pause: 10000 }];
  });
  await drivingPage.keyboard.down("w");
  await drivingPage.waitForTimeout(700);
  await drivingPage.keyboard.up("w");
  assert.ok(await drivingPage.evaluate(() => me.x < 0.02));
  await drivingPage.keyboard.down("s");
  await drivingPage.waitForTimeout(700);
  await drivingPage.keyboard.up("s");
  assert.ok(await drivingPage.evaluate(() => me.x < -0.1));
  // autóban a kamera az autót követi, és a húzás működik
  await drivingPage.evaluate(() => {
    me = { x: 1, y: 0 };
    Object.assign(van, me);
  });
  // feltételre vár, nem rögzített ideig: lassú képkockáknál a kamera is lassabb
  await drivingPage.waitForFunction(
    () => Math.hypot(camAt.x - van.x, camAt.y - van.y) < 0.05,
    undefined,
    { timeout: 8000 },
  );
  await drivingPage.mouse.move(400, 300);
  await drivingPage.mouse.down();
  await drivingPage.mouse.move(460, 300, { steps: 3 });
  await drivingPage.mouse.up();
  assert.ok(await drivingPage.evaluate(() => Math.hypot(pan.x, pan.y) > 0));
  await drivingPage.evaluate(() => {
    ride = false;
    g.carried.cables[0] = 1;
    equip("cable", 0);
    near = node("KP");
    act();
  });
  await drivingPage.waitForFunction(() =>
    document.querySelector("footer").textContent.includes("Kábel megszakítása"),
  );
  await drivingPage.keyboard.press("x");
  assert.deepEqual(
    await drivingPage.evaluate(() => ({
      start,
      hand,
      count: g.carried.cables[0],
      savedStart: JSON.parse(localStorage.field3).start,
    })),
    { start: null, hand: "Kábel 1×1", count: 1, savedStart: null },
  );
  await drivingPage.evaluate(() => {
    near = node("KP");
    act();
    showCarried();
  });
  await drivingPage
    .getByRole("button", { name: "Kábel lehelyezésének megszakítása · X" })
    .click();
  assert.equal(await drivingPage.evaluate(() => start), null);
  assert.equal(await drivingPage.evaluate(() => g.carried.cables[0]), 1);
  // helyzetfüggő E: üres kézzel a pont panelje nyílik, a kábel slotjára
  // kattintva rögtön indul a kábel
  await drivingPage.evaluate(() => {
    equip("none", 0);
    g.carried.cables[2] = 1;
    const k = node("KP");
    me = { x: k.x + 0.25, y: k.y };
    near = k;
    useKey();
  });
  assert.equal(await drivingPage.evaluate(() => view), "node");
  await drivingPage
    .getByRole("button", { name: "Kábel 2 × 6 indítása" })
    .click();
  assert.deepEqual(await drivingPage.evaluate(() => ({ start, hand })), {
    start: "KP",
    hand: "Kábel 2×6",
  });
  assert.equal(await drivingPage.locator("aside").isHidden(), true);
  // az inventoriból egy kattintással kézbe véve a használat a bal kattintás
  await drivingPage.evaluate(() => {
    cancelCable();
    equip("none", 0);
    showCarried();
  });
  await drivingPage.locator('aside .slot[data-code="2×6"]').click();
  assert.deepEqual(await drivingPage.evaluate(() => ({ start, hand })), {
    start: null,
    hand: "Kábel 2×6",
  });
  await drivingPage.waitForTimeout(400); // a dupla kattintás elleni védelem
  await drivingPage.evaluate(() => (near = node("KP")));
  await drivingPage.mouse.click(400, 300);
  assert.deepEqual(await drivingPage.evaluate(() => ({ start, hand })), {
    start: "KP",
    hand: "Kábel 2×6",
  });
  await drivingPage.evaluate(() => {
    cancelCable();
    equip("none", 0);
    g.carried.cables[2] = 0;
  });
  await drivingPage.reload();
  await drivingPage.waitForFunction(
    () => typeof cursor !== "undefined" && cursor > 0,
  );
  await drivingPage.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  assert.equal(await drivingPage.evaluate(() => start), null);
  await drivingPage.close();
  const apartmentLabel = await page.evaluate(() => {
    let original = tag,
      found = [];
    try {
      tag = (n, h, text, color, showNear) => {
        if (n.t == "H" && apartmentCount(n) > 1) found.push({ text, showNear });
      };
      scene();
      return found;
    } finally {
      tag = original;
    }
  });
  assert.ok(
    apartmentLabel.some(
      (item) => item.text.includes("(4 lakásos)") && item.showNear,
    ),
  );
  const scenery = await page.evaluate(() => {
    let original = cube;
    function model(n) {
      let parts = [];
      cube = (...args) => parts.push(args);
      try {
        cottage(n);
      } finally {
        cube = original;
      }
      return parts;
    }
    let base = { id: "H4", x: 0, y: 0, roof: "#c45538", houseSize: 1, t: "H" },
      family = model({ ...base, apartments: 1 }),
      two = model({ ...base, apartments: 4 }),
      three = model({ ...base, apartments: 6 }),
      four = model({ ...base, apartments: 8 }),
      trees = [];
    cube = (...args) => trees.push(args);
    try {
      garden(0, 0, 0.8, 1);
    } finally {
      cube = original;
    }
    return {
      widths: [family[1][3], two[0][3]],
      heights: [two[0][5], three[0][5], four[0][5]],
      grass: grassPoints().map(([x, y]) =>
        Math.min(...roads().map((r) => roadDistance(x, y, r))),
      ),
      treeParts: trees.length,
      instances: cursor + ghostCount,
    };
  });
  assert.ok(scenery.widths[1] > scenery.widths[0]);
  assert.deepEqual(scenery.heights, [0.72, 1.08, 1.44]);
  assert.ok(scenery.grass.length > 30);
  assert.ok(scenery.grass.every((d) => d >= 0.75 - 1e-8));
  assert.ok(scenery.treeParts > 50);
  assert.ok(scenery.instances < 16000);
  await page.evaluate(() =>
    inspect(g.nodes.find((n) => n.t == "H" && n.apartments > 1)),
  );
  assert.ok(
    await page
      .locator("aside")
      .getByText("4 lakás · 0 / 4 szükséges szálon van jel")
      .isVisible(),
  );
  await page.evaluate(() => hide());
  // Pontképernyő: kábellista, törlés ikon, saját megerősítő panel.
  const pole = await page.evaluate(() => {
    let o = g.nodes.find((n) => n.t == "O");
    g.edges.push({ id: 900, a: "KP", b: o.id, k: 0 });
    trace();
    inspect(o);
    return o.id;
  });
  const aside = page.locator("aside");
  assert.ok(await aside.locator(".panel-head .signal.on").isVisible());
  const row = aside.locator('.cable-row[data-cable="900"]');
  assert.match(await row.innerText(), new RegExp("központ → " + pole));
  const rowBox = await row.locator("svg").first().boundingBox();
  assert.ok(rowBox.width <= 40, "kis típusikon a sorban");
  await row.locator('[data-action="askCut"]').click();
  assert.match(await aside.innerText(), /Biztosan törlöd a K900/);
  await aside.getByRole("button", { name: "Mégse" }).click();
  assert.equal(
    await page.evaluate(() => g.edges.some((e) => e.id == 900)),
    true,
  );
  await row.locator('[data-action="askCut"]').click();
  await aside.getByRole("button", { name: "Törlés", exact: true }).click();
  assert.equal(
    await page.evaluate(() => g.edges.some((e) => e.id == 900)),
    false,
  );
  assert.ok(await aside.locator(".panel-head .signal.off").isVisible());
  await page.evaluate(() => hide());
  const cableGeometry = await page.evaluate(() => {
    let original = cableSegment;
    function sample(a, b, color, temporary = false) {
      let parts = [];
      cableSegment = (...args) => parts.push(args);
      try {
        drawCable(a, b, color, temporary);
      } finally {
        cableSegment = original;
      }
      return parts;
    }
    let pole = { t: "O", x: 0, y: 0 };
    return {
      forward: sample(pole, { t: "A", x: 2, y: 0 }, 0x142334),
      reverse: sample({ t: "A", x: 2, y: 0 }, pole, 0xff2929),
      otherSide: sample(pole, { t: "A", x: 0, y: -2 }, 0x142334),
      pits: sample({ t: "A", x: 0, y: 0 }, { t: "A", x: 2, y: 1 }, 0x142334),
      pitsReverse: sample(
        { t: "A", x: 2, y: 1 },
        { t: "A", x: 0, y: 0 },
        0xff2929,
      ),
      aerial: sample(pole, { t: "O", x: 2, y: 0 }, 0x142334),
      temporary: sample(pole, { t: "A", x: 2, y: 0 }, 0xffbc28, true),
    };
  });
  let [top, drop, underground] = cableGeometry.forward;
  assert.equal(top[1].x, 0.032);
  assert.equal(top[1].y, 0);
  assert.deepEqual(drop[0], top[1]);
  assert.equal(drop[0].h, 0.96);
  assert.equal(drop[1].h, -0.06);
  assert.deepEqual(underground[0], drop[1]);
  assert.equal(underground[1].x, 2);
  assert.equal(underground[1].h, -0.06);
  assert.deepEqual(
    cableGeometry.reverse.map((part) => part.slice(0, 2)),
    cableGeometry.forward.map((part) => part.slice(0, 2)),
  );
  assert.ok(cableGeometry.reverse.every((part) => part[2] === 0xff2929));
  assert.equal(cableGeometry.otherSide[0][1].y, -0.032);
  assert.deepEqual(cableGeometry.pits[0].slice(0, 2), [
    { x: 0, y: 0, h: -0.06 },
    { x: 2, y: 1, h: -0.06 },
  ]);
  assert.deepEqual(cableGeometry.pitsReverse[0].slice(0, 2), [
    { x: 2, y: 1, h: -0.06 },
    { x: 0, y: 0, h: -0.06 },
  ]);
  for (const route of [cableGeometry.aerial, cableGeometry.temporary]) {
    assert.ok(route.every((part) => part[0].h >= 0.03 && part[1].h >= 0.03));
    for (let i = 1; i < route.length; i++)
      assert.deepEqual(route[i - 1][1], route[i][0]);
  }
  const dimensions = await page.evaluate(() => {
    let originalMatrix = mesh.setMatrixAt,
      originalColor = mesh.setColorAt,
      savedCursor = cursor,
      matrix;
    try {
      mesh.setMatrixAt = (index, value) => (matrix = value.clone());
      mesh.setColorAt = () => {};
      cableSegment({ x: 0, y: 0, h: 1 }, { x: 1, y: 2, h: 0 }, 0);
      let scale = new THREE.Vector3();
      matrix.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
      return scale.toArray();
    } finally {
      mesh.setMatrixAt = originalMatrix;
      mesh.setColorAt = originalColor;
      cursor = savedCursor;
    }
  });
  assert.ok(dimensions[0] <= 0.01201 && dimensions[1] <= 0.01201);
  assert.ok(dimensions[2] >= Math.sqrt(6));
  const cubeOrientation = await page.evaluate(() => {
    let originalMatrix = mesh.setMatrixAt,
      originalColor = mesh.setColorAt,
      savedCursor = cursor,
      savedFading = fading,
      matrix;
    try {
      mesh.setMatrixAt = (index, value) => (matrix = value.clone());
      mesh.setColorAt = () => {};
      fading = false;
      cableSegment({ x: 0, y: 0, h: 1 }, { x: 1, y: 2, h: 0 }, 0);
      cube(0, 0, 0, 1, 1, 1, 0);
      let rotation = new THREE.Quaternion();
      matrix.decompose(new THREE.Vector3(), rotation, new THREE.Vector3());
      return rotation.toArray();
    } finally {
      mesh.setMatrixAt = originalMatrix;
      mesh.setColorAt = originalColor;
      cursor = savedCursor;
      fading = savedFading;
    }
  });
  assert.ok(cubeOrientation.slice(0, 3).every((v) => Math.abs(v) < 1e-10));
  assert.ok(Math.abs(cubeOrientation[3] - 1) < 1e-10);
  const pits = await page.evaluate(() => {
    let original = cube;
    function sample(box) {
      let parts = [];
      cube = (...args) => parts.push(args);
      try {
        drawPit({ x: 0, y: 0, box });
      } finally {
        cube = original;
      }
      return parts;
    }
    return { empty: sample(false), equipped: sample(true) };
  });
  assert.equal(pits.empty.length, 1);
  assert.deepEqual(pits.equipped[0], pits.empty[0]);
  assert.equal(pits.equipped.length, 3);
  const pitMarkers = await page.evaluate(() => {
    let original = cube,
      savedNodes = g.nodes,
      savedEdges = g.edges,
      parts = [];
    try {
      g.nodes = [
        { id: "A1", t: "A", x: 0, y: 0, box: true },
        { id: "A2", t: "A", x: 2, y: 1 },
        { id: "O1", t: "O", x: -1, y: 0 },
      ];
      g.edges = [
        { a: "A1", b: "A2" },
        { a: "O1", b: "A1" },
      ];
      cube = (...args) => parts.push(args);
      drawPit(g.nodes[0]);
      let a = parts;
      parts = [];
      drawPit(g.nodes[1]);
      let b = parts;
      parts = [];
      g.edges = [];
      drawPit(g.nodes[0]);
      return { a, b, removed: parts };
    } finally {
      cube = original;
      g.nodes = savedNodes;
      g.edges = savedEdges;
    }
  });
  // fedél, doboz (2), a bejövő O1 szürke jele, a kimenő sárga jel nyílheggyel (3)
  assert.equal(pitMarkers.a.length, 7);
  assert.equal(pitMarkers.b.length, 2);
  assert.equal(pitMarkers.removed.length, 3);
  assert.equal(pitMarkers.a[3][6], 0x9aa7b0);
  assert.deepEqual(
    pitMarkers.a.slice(4).map((part) => part[6]),
    [0xffc247, 0xffc247, 0xffc247],
  );
  assert.equal(pitMarkers.b[1][6], 0x9aa7b0);
  let markA = pitMarkers.a[4],
    markB = pitMarkers.b[1];
  assert.ok(markA[0] > 0 && markA[1] > 0);
  assert.ok(markB[0] < 2 && markB[1] < 1);
  assert.ok(Math.abs(markA[7] - Math.atan2(1, 2)) < 1e-10);
  assert.ok(Math.abs(Math.cos(markA[7] - markB[7]) + 1) < 1e-10);
  assert.ok(
    pits.equipped
      .slice(1)
      .every(
        (part) => part[2] === 0.025 && part[5] <= 0.002 && part[6] === 0x14b8ac,
      ),
  );
  const sceneEquipment = await page.evaluate(() => {
    let original = cube,
      savedNodes = g.nodes,
      savedEdges = g.edges,
      savedStart = start,
      parts = [];
    try {
      g.nodes = [
        { id: "Otest", t: "O", x: 1.234, y: 1.234, box: true },
        { id: "Atest", t: "A", x: 2.234, y: 2.234, box: true },
        { id: "Aempty", t: "A", x: 3.234, y: 3.234, box: false },
      ];
      g.edges = [];
      start = null;
      cube = (...args) => parts.push(args);
      scene();
      return parts.filter((p) => p[6] === 0x14b8ac);
    } finally {
      cube = original;
      g.nodes = savedNodes;
      g.edges = savedEdges;
      start = savedStart;
    }
  });
  assert.equal(
    sceneEquipment.filter((p) => p[0] === 1.234 && p[5] === 0.12).length,
    1,
  );
  assert.equal(
    sceneEquipment.filter((p) => p[0] === 2.234 && p[5] === 0.002).length,
    2,
  );
  assert.equal(sceneEquipment.filter((p) => p[0] === 3.234).length, 0);
  const renderedCable = await page.evaluate(() => {
    let previous = g.edges,
      previousStart = start,
      original = drawCable,
      calls = [];
    try {
      g.edges = [
        {
          id: 999,
          a: "O1",
          b: g.nodes.find((n) => n.t == "A").id,
          k: 0,
          bad: true,
        },
      ];
      start = null;
      drawCable = (...args) => calls.push(args);
      scene();
      return calls.map(([a, b, color, temporary]) => [
        a.t,
        b.t,
        color,
        temporary,
      ]);
    } finally {
      drawCable = original;
      g.edges = previous;
      start = previousStart;
    }
  });
  assert.deepEqual(renderedCable, [["O", "A", 0xff2929, false]]);
  await page.evaluate(() => {
    me.x = van.x + 0.5;
    me.y = van.y;
  });
  await page.keyboard.press("b");
  assert.equal(await page.evaluate(() => doorOpen), false);
  assert.equal(await page.locator("aside").isHidden(), true);
  await page.evaluate(() => {
    me.x = van.x - 0.5 * Math.cos(van.a);
    me.y = van.y - 0.5 * Math.sin(van.a);
  });
  // pont nélkül az E az autó hátulját nyitja (a közeli pont elsőbbséget
  // élvez, ezért itt ugyanabban a lépésben töröljük)
  await page.evaluate(() => {
    near = null;
    useKey();
  });
  assert.equal(await page.evaluate(() => doorOpen), true);
  await page.waitForFunction(() =>
    vehicleDoors.every(({ hinge }) => hinge.rotation.z !== 0),
  );
  // grafikus inventori: tárgytípusonként egy slot, rajzzal és darabszámmal
  const stockSlot = (code) =>
    page.locator('aside [data-store="stock"] .slot[data-code="' + code + '"]');
  const carriedSlot = (code) =>
    page.locator(
      'aside [data-store="carried"] .slot[data-code="' + code + '"]',
    );
  assert.equal(
    await page.locator('aside [data-store="stock"] .slot').count(),
    8,
  );
  assert.equal(await stockSlot("2×6").locator("svg").count(), 1);
  // Shift + kattintás: az összes 2×6 átkerül, a gombbal egyesével vissza
  const reels = await page.evaluate(() => g.stock[2]);
  assert.ok(reels > 1);
  await stockSlot("2×6").click({ modifiers: ["Shift"] });
  assert.deepEqual(
    await page.evaluate(() => [g.stock[2], g.carried.cables[2]]),
    [0, reels],
  );
  await carriedSlot("2×6").click({ modifiers: ["Shift"] });
  // kattintás magára a slotra: egy darab
  await stockSlot("2×6").click();
  assert.deepEqual(
    await page.evaluate(() => [g.stock[2], g.carried.cables[2]]),
    [reels - 1, 1],
  );
  // Mindent felvesz, majd vissza: csak a 2×6 marad az inventoriban
  await page.getByRole("button", { name: "Mindent felvesz" }).click();
  assert.equal(
    await page.evaluate(() =>
      [g.stock, g.boxes, g.split].flat(2).every((n) => n === 0),
    ),
    true,
  );
  await page.getByRole("button", { name: "Mindent visszatesz" }).click();
  await stockSlot("2×6").getByRole("button", { name: "Felvesz" }).click();
  // húzás a raktérből az inventoriba
  await stockSlot("1:4").dragTo(
    page.locator('aside [data-store="carried"] [data-group="splitter"]'),
  );
  assert.equal(await page.evaluate(() => g.carried.splitters[1]), 1);
  assert.equal(await carriedSlot("1:4").locator(".count").innerText(), "1");
  // vissza is húzható, aztán újra fel
  await carriedSlot("1:4").dragTo(
    page.locator('aside [data-store="stock"] [data-group="splitter"]'),
  );
  assert.equal(await page.evaluate(() => g.carried.splitters[1]), 0);
  await stockSlot("1:4").dragTo(
    page.locator('aside [data-store="carried"] [data-group="splitter"]'),
  );
  await page
    .locator("aside")
    .getByRole("button", { name: "Inventori megtekintése · I" })
    .click();
  // kiválasztás egy kattintással; a slot jelvényt kap
  await page.locator('aside .slot[data-code="2×6"]').click();
  assert.equal(await page.evaluate(() => hand), "Kábel 2×6");
  await page.evaluate(() => showCarried());
  assert.equal(
    await page.locator("aside .slot.in-hand").getAttribute("data-code"),
    "2×6",
  );
  assert.equal(await page.evaluate(() => g.carried.cables[2]), 1);
  const savedRoads = await page.evaluate(() => {
    save();
    return JSON.stringify({ roads: g.roads, trees: g.trees });
  });
  await page.reload();
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
  await page.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  assert.equal(
    await page.evaluate(() =>
      JSON.stringify({ roads: g.roads, trees: g.trees }),
    ),
    savedRoads,
  );
  assert.equal(await page.evaluate(() => g.carried.splitters[1]), 1);
  assert.equal(await page.evaluate(() => hand), "Kábel 2×6");
  // a tálca nézetválasztása ne szivárogjon át: a 2D tesztek 2D-ben futnak
  await page.evaluate(() => localStorage.removeItem("2connect.talca"));
  await page.evaluate(() => freshClassic(8));
  await page.keyboard.press("v");
  assert.equal(await page.evaluate(() => mode), 1);
  assert.ok(
    await page.evaluate(() => {
      me.x = van.x - 0.5 * Math.cos(van.a);
      me.y = van.y - 0.5 * Math.sin(van.a);
      doorOpen = true;
      take(2);
      near = node("KP");
      act();
      near = node("O2");
      act();
      take(4);
      act();
      take(0);
      act();
      near = node("H1");
      act();
      sel = "O2";
      tray();
      port("K1·P1·Sz1", 0);
      port("K2·P1·Sz1", 1);
      return active.has("H1");
    }),
  );
  assert.ok(await page.evaluate(() => g.progress.xp > 0));
  assert.match(
    await page.locator('[id="K1·P1·Sz1"] .bound-marker').innerText(),
    /Kötött.*K2/,
  );
  // grafikus tálca: spline kötés a két szál színének átmenetével
  const trayLink = () =>
    page.evaluate(() => {
      const path = document.querySelector(".tray > svg .tray-link"),
        grad = document.querySelector(".tray > svg linearGradient");
      return {
        d: path?.getAttribute("d"),
        folded: path?.classList.contains("folded"),
        stops: [...(grad?.querySelectorAll("stop") || [])].map((s) =>
          s.getAttribute("stop-color"),
        ),
      };
    });
  let link = await trayLink();
  assert.match(link.d, /^M[\d.]+ [\d.]+C/);
  assert.equal(link.folded, false);
  assert.equal(link.stops.length, 2);
  // összecsukott pászmánál a kötés a pászma fejlécéhez fut, szaggatottan
  await page.locator('[data-paszma="0-P1"] > summary').click();
  await page.waitForFunction(() =>
    document.querySelector(".tray > svg .tray-link.folded"),
  );
  await page.locator('[data-paszma="0-P1"] > summary').click();
  await page.waitForFunction(
    () => !document.querySelector(".tray > svg .tray-link.folded"),
  );
  // a kötés magán a vonalán bontható (kattintás), majd visszavonható
  const linkCount = () => page.evaluate(() => node("O2").links.length);
  const before = await linkCount();
  const hit = await page.evaluate(() => {
    const path = document.querySelector(".tray > svg .link-hit"),
      box = path.ownerSVGElement.getBoundingClientRect(),
      point = path.getPointAtLength(path.getTotalLength() / 2);
    return { x: box.left + point.x, y: box.top + point.y };
  });
  await page.mouse.click(hit.x, hit.y);
  assert.equal(await linkCount(), before - 1);
  await page
    .locator("aside")
    .getByRole("button", { name: "Visszavonás" })
    .click();
  assert.equal(await linkCount(), before);
  await page.evaluate(() => {
    transfer("splitter", 1, 1);
    sel = "O2";
    tray();
  });
  // 2D: a sor műveletei ikonok (nincs „vágott” / „+ osztó” felirat)
  const rowIcons = await page.evaluate(() => {
    const row = document.querySelector('[id="K1·P1·Sz2"]');
    return {
      cut: row.querySelectorAll(".cut-action svg").length,
      split: row.querySelectorAll(".splitter-toggle svg").length,
      text: [...row.querySelectorAll(".cut-action, .splitter-toggle")]
        .map((e) => e.textContent.trim())
        .join(""),
    };
  });
  assert.deepEqual(rowIcons, { cut: 1, split: 1, text: "" });
  // 2D: a kijelölt szál mellett helyzetérzékeny menü
  await page.locator('[id="K1·P1·Sz2"] .fiber-line').click();
  // a kijelölt sor háttere elüt az osztó ikon (türkiz) színétől, az ikon sötét
  const sel2d = await page.evaluate(() => {
    const row = document.querySelector('[id="K1·P1·Sz2"]'),
      icon = row.querySelector(".splitter-toggle");
    return {
      bg: getComputedStyle(row).backgroundColor,
      icon: getComputedStyle(icon).color,
    };
  });
  assert.notEqual(sel2d.bg, "rgb(99, 237, 204)", "nem türkiz a kijelölés");
  assert.notEqual(sel2d.bg, sel2d.icon, "az ikon elüt a háttértől");
  // rámutatáskor sem türkiz a sor (bal és jobb oldali lista)
  for (const id of ["K1·P1·Sz4", "K2·P1·Sz1"]) {
    await page.locator(`[id="${id}"] .fiber-line`).hover();
    assert.notEqual(
      await page.evaluate(
        (id) => getComputedStyle(document.getElementById(id)).backgroundColor,
        id,
      ),
      "rgb(99, 237, 204)",
      id + ": rámutatáskor nem türkiz",
    );
  }
  const menu2d = page.locator("aside .tray .tray-menu");
  assert.ok(await menu2d.isVisible(), "a kijelölt szálnak menüje van");
  assert.equal(
    await menu2d.getByRole("menuitem", { name: "Vágottként jelölés" }).count(),
    1,
  );
  assert.ok(
    (await menu2d.getByRole("menuitem", { name: /Osztó 1:4/ }).count()) == 1,
  );
  await page.locator('[id="K1·P1·Sz2"] .fiber-line').click();
  assert.equal(await page.locator("aside .tray-menu").count(), 0);
  await page.locator('[id="K1·P1·Sz2"] .splitter-toggle').click();
  await page
    .locator('aside .splitter-add[data-source="K1·P1·Sz2"]')
    .filter({ hasText: "1:4" })
    .click();
  assert.equal(await page.evaluate(() => node("O2").splitters[0].size), 4);
  // Az osztó beszerelése nem indít a szülő szálon is kötésválasztást.
  assert.equal(await page.evaluate(() => chosen), "");
  assert.equal(await page.evaluate(() => g.carried.splitters[1]), 0);
  await page.locator("aside .splitter .unlink").click();
  assert.equal(await page.evaluate(() => g.carried.splitters[1]), 1);
  await page
    .locator("aside")
    .getByRole("button", { name: "Visszavonás" })
    .click();
  assert.equal(await page.evaluate(() => g.carried.splitters[1]), 0);
  // 2D: a második szintű osztó külön oszlopban, nem az első szintűben; a
  // bemenetek a forrás magasságában; az osztó kompakt.
  const geo2d = await page.evaluate(() => {
    // a próba után pontosan visszaáll (a későbbi esetek erre építenek)
    window.__before2d = JSON.stringify({
      sp: node("O2").sp,
      splitters: node("O2").splitters,
      links: node("O2").links,
      carried: g.carried,
      stock: g.stock,
    });
    transfer("splitter", 1, 1);
    trayInstall(2, "S1·3", 1);
    const box = (id) => document.getElementById(id).getBoundingClientRect(),
      mid = (r) => (r.top + r.bottom) / 2,
      card = (id) =>
        document
          .getElementById(id)
          .closest(".splitter")
          .getBoundingClientRect();
    return {
      cols: document.querySelectorAll("aside .tray .split-col").length,
      nested: !!document
        .getElementById("S2")
        .closest(".splitter")
        .parentElement.closest(".splitter"),
      s1In: mid(box("S1")) - mid(box("K1·P1·Sz2")),
      s2In: mid(box("S2")) - mid(box("S1·3")),
      s2Right: box("S2").left - box("S1·3").right,
      w: card("S1").width,
      outH: box("S1·1").height,
      line: !!document.querySelector("aside .tray svg path.tray-link.split"),
      splitLines: document.querySelectorAll(
        "aside .tray svg path.tray-link.split",
      ).length,
    };
  });
  assert.equal(geo2d.cols, 2, "szintenként egy oszlop");
  assert.equal(geo2d.nested, false, "nem az első szintű osztón belül");
  assert.ok(Math.abs(geo2d.s1In) < 3, "S1 a forrásszál magasságában");
  assert.ok(Math.abs(geo2d.s2In) < 3, "S2 a forráskimenet magasságában");
  assert.ok(geo2d.s2Right > 10, "S2 jobbra, külön oszlopban");
  assert.ok(geo2d.w <= 130, "kompakt osztó: " + geo2d.w);
  assert.ok(geo2d.outH <= 20, "kompakt port: " + geo2d.outH);
  assert.equal(geo2d.splitLines, 2, "a két Csatlakozó kötés vonala");
  await page.evaluate(() => {
    const b = JSON.parse(window.__before2d);
    Object.assign(node("O2"), {
      sp: b.sp,
      splitters: b.splitters,
      links: b.links,
    });
    Object.assign(g, {
      carried: b.carried,
      stock: b.stock,
    });
    tray();
  });
  assert.equal(await page.locator("aside .split-col").count(), 1);
  // Kötés húzással és két kattintással, a delegált kezelőkön át.
  const linked = (a, b) =>
    page.evaluate(
      ([a, b]) =>
        node("O2").links.some(
          (l) => (l[0] == a && l[1] == b) || (l[0] == b && l[1] == a),
        ),
      [a, b],
    );
  // A házi kábel egyetlen szála felszabadul, majd újra kötjük.
  const freeDrop = () =>
    page.evaluate(() => {
      node("O2").links = node("O2").links.filter(
        (l) => !l.includes("K2·P1·Sz1"),
      );
      chosen = "";
      tray();
    });
  await freeDrop();
  await page.dragAndDrop('[id="K1·P1·Sz3"]', '[id="K2·P1·Sz1"]');
  assert.ok(await linked("K1·P1·Sz3", "K2·P1·Sz1"));
  assert.equal(await page.evaluate(() => chosen), "");
  await freeDrop();
  await page.locator('[id="K1·P1·Sz4"]').click();
  await page.locator('[id="K2·P1·Sz1"]').click();
  assert.ok(await linked("K1·P1·Sz4", "K2·P1·Sz1"));
  assert.equal(await page.evaluate(() => chosen), "");
  // Osztókimenetből és osztókimenetre húzás (az utóbbit korábban a böngésző eldobta).
  await freeDrop();
  await page.dragAndDrop('[id="S1·2"]', '[id="K2·P1·Sz1"]');
  assert.ok(await linked("S1·2", "K2·P1·Sz1"));
  await freeDrop();
  await page.dragAndDrop('[id="K2·P1·Sz1"]', '[id="S1·3"]');
  // Az osztókimenetre ejtés eljut a kötési szabályig (régen a böngésző eldobta);
  // ebben az irányban a szabály – a kattintáshoz hasonlóan – elutasítja.
  assert.match(
    await page.evaluate(() => notice),
    /Az osztóbemenetet bal oldali szálra vagy osztókimenetre kösd/,
  );
  assert.equal(await linked("S1·3", "K2·P1·Sz1"), false);
  // 3D tálca: kapcsoló, kattintásos kötés és bontás, felszabadítás.
  const view3d = () =>
    page.evaluate(() => ({
      canvases: document.querySelectorAll("canvas.tray3d-canvas").length,
      visible: !!document
        .querySelector("aside:not([hidden]) canvas.tray3d-canvas")
        ?.getBoundingClientRect().width,
      list: document.querySelectorAll("aside .tray .fiber").length,
      live: tray3dLive(),
      stored: localStorage.getItem("2connect.talca"),
    }));
  const viewBtn = (name) =>
    page
      .locator("aside .panel-head")
      .getByRole("button", { name, exact: true });
  // a végpont képernyőpontja a 3D vászon kamerájából vetítve
  // a 3D kattintás a dupla kattintás ablaka (DBL_MS) után hat
  const tap3d = async (p) => {
    await page.mouse.click(p.x, p.y);
    await page.waitForTimeout((await page.evaluate(() => DBL_MS)) + 120);
  };
  const click3d = async (id) => {
    // a panel görgetése: a vászon a látható részbe kerül
    const p = await page.evaluate((id) => {
      document
        .querySelector("canvas.tray3d-canvas")
        .scrollIntoView({ block: "nearest" });
      return tray3dHandle().screenPoint(id);
    }, id);
    assert.ok(p, "nincs 3D végpont: " + id);
    await tap3d(p);
  };
  await page.evaluate(() => {
    node("O2").links = node("O2").links.filter((l) => !l.includes("K2·P1·Sz1"));
    chosen = "";
    sel = "O2";
    tray();
  });
  assert.equal(await viewBtn("2D").getAttribute("class"), "on");
  assert.equal(await viewBtn("3D").isDisabled(), false);
  await viewBtn("3D").click();
  let v = await view3d();
  // a súgódoboz nem takarja a tálcapanelt
  await page.waitForTimeout(100);
  assert.equal(
    await page.evaluate(() => document.getElementById("help").hidden),
    true,
  );
  assert.deepEqual(
    [v.canvases, v.visible, v.list, v.live, v.stored],
    [1, true, 0, 1, "3d"],
  );
  // görgetett panelben is a vászon saját téglalapjából számol
  await click3d("K1·P1·Sz5");
  assert.ok(await page.evaluate(() => ui.scrollTop > 0), "görgetett panel");
  assert.equal(await page.evaluate(() => chosen), "K1·P1·Sz5");
  // a nézetváltás nem dobja el a kijelölést
  await viewBtn("2D").click();
  assert.match(
    await page.locator('[id="K1·P1·Sz5"]').getAttribute("class"),
    /\bon\b/,
  );
  v = await view3d();
  assert.deepEqual([v.canvases, v.live], [0, 0]);
  await viewBtn("3D").click();
  assert.equal(await page.evaluate(() => chosen), "K1·P1·Sz5");
  await click3d("K2·P1·Sz1");
  assert.ok(await linked("K1·P1·Sz5", "K2·P1·Sz1"));
  assert.equal(await page.evaluate(() => chosen), "");
  // foglalt végpont: üzenet, nincs új kötés
  const count3d = await linkCount();
  await page.evaluate(() => (notice = ""));
  await click3d("K1·P1·Sz5");
  assert.match(await page.evaluate(() => notice), /foglalt/);
  assert.equal(await linkCount(), count3d);
  assert.equal(await page.evaluate(() => chosen), "");
  // osztóport kijelölése és elengedése
  await click3d("S1·3");
  assert.equal(await page.evaluate(() => chosen), "S1·3");
  await click3d("S1·3");
  assert.equal(await page.evaluate(() => chosen), "");
  // a kötésre kattintva bontás, visszavonással vissza
  const linkAt = await page.evaluate(() => {
    const i = node("O2").links.findIndex(
      (l) => l[0] == "K1·P1·Sz5" && l[1] == "K2·P1·Sz1",
    );
    document
      .querySelector("canvas.tray3d-canvas")
      .scrollIntoView({ block: "nearest" });
    return tray3dHandle().screenPointOfLink(i);
  });
  // dupla kattintás a kötésen: csak a nézet áll alaphelyzetbe, nincs bontás
  await page.evaluate(() => {
    const h = tray3dHandle();
    h.resetView();
    document
      .querySelector("canvas.tray3d-canvas")
      .dispatchEvent(
        new WheelEvent("wheel", { deltaY: 300, cancelable: true }),
      );
  });
  assert.notEqual(
    await page.evaluate(() => tray3dHandle().viewState().zoom),
    1,
  );
  const zoomedLink = await page.evaluate(
    (i) => tray3dHandle().screenPointOfLink(i),
    await page.evaluate(() =>
      node("O2").links.findIndex(
        (l) => l[0] == "K1·P1·Sz5" && l[1] == "K2·P1·Sz1",
      ),
    ),
  );
  await page.mouse.dblclick(zoomedLink.x, zoomedLink.y);
  await page.waitForTimeout((await page.evaluate(() => DBL_MS)) + 120);
  assert.equal(await linkCount(), count3d);
  assert.ok(await linked("K1·P1·Sz5", "K2·P1·Sz1"));
  assert.deepEqual(await page.evaluate(() => tray3dHandle().viewState()), {
    yaw: 0,
    pitch: 0,
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  await tap3d(linkAt);
  assert.equal(await linked("K1·P1·Sz5", "K2·P1·Sz1"), false);
  assert.equal(await linkCount(), count3d - 1);
  await page
    .locator("aside")
    .getByRole("button", { name: "Visszavonás" })
    .click();
  assert.ok(await linked("K1·P1·Sz5", "K2·P1·Sz1"));
  // összecsukott pászma: a kötés a cső végéhez fut, és rákattintva bontható
  const linkIndex = () =>
    page.evaluate(() =>
      node("O2").links.findIndex(
        (l) => l[0] == "K1·P1·Sz5" && l[1] == "K2·P1·Sz1",
      ),
    );
  // pászma nyitása/csukása: dupla kattintás a pászmacsövön
  const dbl3dTube = async (key) => {
    const p = await page.evaluate((key) => {
      document
        .querySelector("canvas.tray3d-canvas")
        .scrollIntoView({ block: "nearest" });
      return tray3dHandle().screenPointOfTube(key);
    }, key);
    assert.ok(p, "nincs pászmacső: " + key);
    await page.mouse.dblclick(p.x, p.y);
    await page.waitForTimeout((await page.evaluate(() => DBL_MS)) + 120);
  };
  assert.equal(await page.locator("aside .tray3d-paszmak").count(), 0);
  // egy eszköztár: alapgombok | elválasztó | ikonos szűrők; nincs csere/alaphelyzet
  const bar = page.locator("aside .panel-head .tray-toolbar");
  assert.equal(await bar.count(), 1, "az eszköztár a panel fejlécében");
  assert.equal(await page.locator("aside .panel-head > .tool-sep").count(), 1);
  assert.equal(await bar.locator(".tool-sep").count(), 1);
  // minden eszköztárgomb ikon, a nevük (aria-label) a régi felirat
  assert.equal(await bar.locator("button.icon-btn").count(), 5);
  for (const name of ["Szabad szálak 1:1", "Kábelpár bontása", "Visszavonás"])
    assert.equal(
      (await bar.getByRole("button", { name, exact: true }).innerText()).trim(),
      "",
      name + ": ikon, nincs felirat",
    );
  // a kábelfejléc csak a legördülő lista, benne a pászma×szál jelölés
  assert.equal(
    await page
      .locator("aside h3", { hasText: /Kiinduló kábel|Csatlakozó kábel/ })
      .count(),
    0,
  );
  assert.equal(await page.locator("aside .cable-bundle").count(), 0);
  assert.match(
    await page
      .locator("aside .tray-header select")
      .first()
      .locator("option:checked")
      .innerText(),
    /^K1 · 2×6 · KP → O2$/,
  );
  assert.equal(
    await page
      .locator("aside")
      .getByRole("button", {
        name: /^(Oldalak cseréje|Alaphelyzet|Minden szál \/ Csak kötött)$/,
      })
      .count(),
    0,
  );
  await dbl3dTube("0-P1");
  const folded = await page.evaluate(
    (i) => {
      document
        .querySelector("canvas.tray3d-canvas")
        .scrollIntoView({ block: "nearest" });
      const h = tray3dHandle();
      return {
        collapsed: node("O2").tray.collapsed.includes("0-P1"),
        end: h.screenPoint("K1·P1·Sz5"),
        link: h.screenPointOfLink(i),
      };
    },
    await linkIndex(),
  );
  assert.equal(folded.collapsed, true);
  assert.equal(folded.end, null, "összecsukva nincs szálvég");
  assert.ok(folded.link, "a kötés az összecsukott pászmához is látszik");
  await tap3d(folded.link);
  assert.equal(await linked("K1·P1·Sz5", "K2·P1·Sz1"), false);
  await page
    .locator("aside")
    .getByRole("button", { name: "Visszavonás" })
    .click();
  assert.ok(await linked("K1·P1·Sz5", "K2·P1·Sz1"));
  await dbl3dTube("0-P1");
  assert.equal(
    await page.evaluate(() => node("O2").tray.collapsed.includes("0-P1")),
    false,
  );
  // osztókimenet kötése jobb oldali szálra 3D-ben
  await page.evaluate(() => {
    node("O2").links = node("O2").links.filter((l) => !l.includes("K2·P1·Sz1"));
    chosen = "";
    tray();
  });
  await click3d("S1·3");
  // a port menüje nem takarhatja a pár másik végét
  assert.equal(
    await page.evaluate(() => {
      const p = tray3dHandle().screenPoint("K2·P1·Sz1");
      return !!document.elementFromPoint(p.x, p.y)?.closest(".tray-menu");
    }),
    false,
  );
  await click3d("K2·P1·Sz1");
  assert.ok(await linked("S1·3", "K2·P1·Sz1"));
  assert.equal(await page.evaluate(() => chosen), "");
  assert.equal((await view3d()).canvases, 1);
  // húzásos kötés: szálvégről szálvégre
  const drag3d = async (from, to) => {
    const [a, b] = await page.evaluate(
      ([from, to]) => {
        document
          .querySelector("canvas.tray3d-canvas")
          .scrollIntoView({ block: "nearest" });
        const h = tray3dHandle(),
          pt = (x) =>
            x.startsWith("tube:")
              ? h.screenPointOfTube(x.slice(5))
              : h.screenPoint(x);
        return [pt(from), pt(to)];
      },
      [from, to],
    );
    assert.ok(a && b, "nincs húzási végpont: " + from + " → " + to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
    await page.waitForTimeout(80);
  };
  await page.evaluate(() => {
    node("O2").links = node("O2").links.filter(
      (l) => !l.includes("K1·P1·Sz3") && !l.includes("K2·P1·Sz1"),
    );
    chosen = "";
    tray();
  });
  await drag3d("K1·P1·Sz3", "K2·P1·Sz1");
  assert.ok(await linked("K1·P1·Sz3", "K2·P1·Sz1"), "húzással kötött");
  await page.evaluate(() => {
    node("O2").links = node("O2").links.filter((l) => !l.includes("K2·P1·Sz1"));
    tray();
  });
  // pászma–pászma húzás: a szabad párok 1:1-ben, egy visszavonással
  const freeBefore = await page.evaluate(() => node("O2").links.length);
  await drag3d("tube:0-P2", "tube:1-P1");
  const made = await page.evaluate(
    (n0) => node("O2").links.slice(n0),
    freeBefore,
  );
  assert.ok(made.length > 0, "pászma–pászma kötések");
  assert.ok(
    made.every((l) => /^K1·P2·/.test(l[0]) && /^K2·P1·/.test(l[1])),
    JSON.stringify(made),
  );
  await page
    .locator("aside")
    .getByRole("button", { name: "Visszavonás" })
    .click();
  assert.equal(await page.evaluate(() => node("O2").links.length), freeBefore);
  // középső gombbal húzva a nézet elmozdul (pásztázás)
  const box3d = await page.locator("canvas.tray3d-canvas").evaluate((c) => {
    c.scrollIntoView({ block: "nearest" });
    const r = c.getBoundingClientRect();
    return { x: r.left + r.width * 0.9, y: r.top + 20 };
  });
  await page.mouse.move(box3d.x, box3d.y);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(box3d.x - 60, box3d.y + 30, { steps: 4 });
  await page.mouse.up({ button: "middle" });
  const vs = await page.evaluate(() => tray3dHandle().viewState());
  assert.ok(vs.panX > 0 && vs.panY > 0, "pásztázás: " + JSON.stringify(vs));
  assert.equal(vs.yaw, 0, "a középső gomb nem forgat");
  await page.evaluate(() => tray3dHandle().resetView());
  // 3D: a kijelölt szálvég mellett helyzetérzékeny menü; vágott jelölés innen
  await page.evaluate(() => {
    node("O2").links = node("O2").links.filter((l) => !l.includes("K1·P1·Sz4"));
    chosen = "";
    tray();
  });
  await click3d("K1·P1·Sz4");
  const menu3d = page.locator("aside .tray3d .tray-menu");
  assert.ok(await menu3d.isVisible(), "3D menü a kijelölt szálnál");
  const near = await page.evaluate(() => {
    const m = document
        .querySelector("aside .tray3d .tray-menu")
        .getBoundingClientRect(),
      p = tray3dHandle().screenPoint("K1·P1·Sz4");
    // a végpont és a menü téglalapjának legközelebbi pontja közti távolság
    const dx = Math.max(m.left - p.x, 0, p.x - m.right),
      dy = Math.max(m.top - p.y, 0, p.y - m.bottom);
    return Math.hypot(dx, dy);
  });
  assert.ok(near < 40, "a menü a szálvég mellett: " + near);
  await menu3d.getByRole("menuitem", { name: "Vágottként jelölés" }).click();
  assert.ok(
    await page.evaluate(() =>
      node("O2").links.some((l) => l[0] == "K1·P1·Sz4" && l[1] == "CUT"),
    ),
  );
  assert.equal(await page.locator("aside .tray-menu").count(), 0);
  assert.equal(await page.evaluate(() => chosen), "");
  // a vágott jelölésre (lezáróra) kattintva csak az eltávolítás kínálkozik
  await click3d("K1·P1·Sz4");
  assert.equal(await page.evaluate(() => chosen), "K1·P1·Sz4");
  assert.deepEqual(await menu3d.getByRole("menuitem").allInnerTexts(), [
    "Vágott jelölés eltávolítása",
  ]);
  await menu3d
    .getByRole("menuitem", { name: "Vágott jelölés eltávolítása" })
    .click();
  assert.ok(
    !(await page.evaluate(() =>
      node("O2").links.some((l) => l[0] == "K1·P1·Sz4"),
    )),
  );
  assert.equal(await page.locator("aside .tray-menu").count(), 0);
  // nyitás-zárás háromszor: nem halmozódik vászon és WebGL-környezet
  for (let i = 0; i < 3; i++) {
    await page.locator("aside .panel-head button[data-action=hide]").click();
    v = await view3d();
    assert.deepEqual([v.canvases, v.live], [0, 0]);
    await page.evaluate(() => tray());
    v = await view3d();
    assert.deepEqual([v.canvases, v.visible, v.live], [1, true, 1]);
  }
  // másik panel is felszabadítja
  await page.evaluate(() => showCarried());
  assert.deepEqual([(await view3d()).canvases, (await view3d()).live], [0, 0]);
  await page.evaluate(() => tray());
  assert.equal((await view3d()).canvases, 1);
  // vissza 2D-re: a lista visszajön, a vászon eltűnik
  await viewBtn("2D").click();
  v = await view3d();
  assert.deepEqual(
    [v.canvases, v.live, v.stored, v.list > 0],
    [0, 0, "2d", true],
  );
  await page.evaluate(() => {
    node("O2").links = node("O2").links.filter((l) => !l.includes("K2·P1·Sz1"));
    hide();
  });
  // Az eredeti bekötés visszaáll a következő (régi mentés) esethez.
  await page.evaluate(() => {
    port("K1·P1·Sz1", 0);
    port("K2·P1·Sz1", 1);
  });
  assert.ok(await linked("K1·P1·Sz1", "K2·P1·Sz1"));
  await page.evaluate(() => {
    delete g.carried;
    g.bag = [3, 2, 1];
    g.tool = 2;
    hand = "Kábel 2×6";
    start = "KP";
    delete g.progress;
    delete g.townGeometry;
    delete g.roads;
    delete g.treeLayout;
    Object.assign(node("O2"), { x: 0, y: 0 });
    for (let n of g.nodes.filter((item) => item.t == "H")) {
      delete n.apartments;
      delete n.houseSize;
    }
    g.trees.push([node("H1").x, node("H1").y, 1]);
    g.trees.push([0, 0, 1]);
    save();
  });
  await page.reload();
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
  await page.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  assert.deepEqual(await page.evaluate(() => g.carried.splitters), [3, 2, 1]);
  assert.equal(await page.evaluate(() => g.carried.cables[2]), 1);
  assert.equal(await page.evaluate(() => start), "KP");
  assert.deepEqual(await page.evaluate(() => g.progress.rewarded), ["H1"]);
  assert.equal(await page.evaluate(() => g.progress.xp), 0);
  assert.equal(await page.evaluate(() => node("O2").x), 0.65);
  assert.equal(
    await page.evaluate(() => g.roads === undefined && roads() === oldRoads),
    true,
  );
  assert.equal(await page.evaluate(() => g.treeLayout), 1);
  assert.equal(await page.evaluate(() => apartmentCount(node("H1"))), 1);
  assert.equal(await page.evaluate(() => active.has("H1")), true);
  assert.equal(
    await page.evaluate(() =>
      g.trees.some(
        ([x, y]) =>
          (x === node("H1").x && y === node("H1").y) || (x === 0 && y === 0),
      ),
    ),
    false,
  );
  const migratedTown = await page.evaluate(() => {
    save();
    return JSON.stringify({
      nodes: g.nodes.map(({ id, x, y }) => ({ id, x, y })),
      trees: g.trees,
    });
  });
  await page.reload();
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
  await page.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  assert.equal(
    await page.evaluate(() =>
      JSON.stringify({
        nodes: g.nodes.map(({ id, x, y }) => ({ id, x, y })),
        trees: g.trees,
      }),
    ),
    migratedTown,
  );
  assert.equal(
    await page.evaluate(() => g.roads === undefined && active.has("H1")),
    true,
  );
  await page.evaluate(() => {
    start = null;
    me = { x: van.x, y: van.y };
    doorOpen = true;
    hide();
  });
  await page.keyboard.press("f");
  assert.equal(await page.evaluate(() => ride), true);
  assert.equal(await page.evaluate(() => doorOpen), false);
  await page.evaluate(() => {
    mode = 1;
    van = { x: -1.5, y: -3, a: 0 };
    me = { x: van.x, y: van.y };
    angle = 0;
    doorOpen = false;
    wheelSpin = 0;
    hide();
  });
  await page.keyboard.down("w");
  await page.keyboard.down("d");
  await page.waitForFunction(() => wheelSpin !== 0 && wheelTurn > 0);
  await page.waitForFunction(() => {
    let center = steeringPivot.localToWorld(new THREE.Vector3()).project(fps),
      top = steeringPivot
        .localToWorld(new THREE.Vector3(0, 0, 0.052))
        .project(fps);
    return steeringPivot.rotation.x > 0 && top.x > center.x;
  });
  assert.ok(
    await page.evaluate(() =>
      vehicleWheels.filter((w) => w.front).every((w) => w.pivot.rotation.z < 0),
    ),
  );
  assert.ok(
    await page.evaluate(() =>
      vehicleWheels.every((w) => w.wheel.rotation.y !== 0),
    ),
  );
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await page.waitForFunction(() => wheelTurn === 0);
  await page.waitForFunction(() => steeringPivot.rotation.x === 0);
  await page.keyboard.down("a");
  await page.waitForFunction(() => {
    let center = steeringPivot.localToWorld(new THREE.Vector3()).project(fps),
      top = steeringPivot
        .localToWorld(new THREE.Vector3(0, 0, 0.052))
        .project(fps);
    return wheelTurn < 0 && steeringPivot.rotation.x < 0 && top.x < center.x;
  });
  await page.keyboard.up("a");
  await page.waitForFunction(
    () => wheelTurn === 0 && steeringPivot.rotation.x === 0,
  );
  await page.evaluate(() => {
    ride = false;
    vehicleSpeed = 0;
    van = { x: 0, y: 0, a: 0 };
    // a (kisebb) furgon hátsó ajtaja mögött
    me = { x: -0.68, y: 0 };
    doorOpen = false;
    hide();
  });
  // FPS-ben is az egyetlen raktárképernyő nyílik, minden csoporttal
  await page.keyboard.press("b");
  assert.ok(
    await page
      .locator("aside h2")
      .getByText("Autó raktere és inventori")
      .isVisible(),
  );
  assert.equal(
    await page.locator('aside [data-store="stock"] .group').count(),
    3,
  );
  await page.keyboard.press("Escape");
  for (const [kind, title, row] of [
    ["cable", "Kábelek", "1×1"],
    ["box", "Kötésszerelvények", "KD"],
    ["splitter", "Osztók", "1:2"],
  ]) {
    await page.evaluate((kind) => {
      let target = cargoGroups[kind].userData.target;
      updateVehicle(false);
      vehicle.updateMatrixWorld(true);
      let p = target.getWorldPosition(new THREE.Vector3());
      angle = Math.atan2(-p.y - me.y, p.x - me.x);
      pitch = Math.atan2(0.29 - p.z, Math.hypot(p.x - me.x, -p.y - me.y));
    }, kind);
    await page.waitForFunction((kind) => cargoTarget() === kind, kind);
    await page.keyboard.press("e");
    // minden slot látszik, a célzott tároló csoportja kiemelve
    assert.equal(
      await page
        .locator('aside [data-store="stock"] .group.focus h4')
        .textContent(),
      title,
    );
    assert.equal(
      await page.locator('aside [data-store="stock"] .slot').count(),
      8,
    );
    const slot = (side) =>
      page.locator(
        'aside [data-store="' + side + '"] .slot[data-code="' + row + '"]',
      );
    await slot("stock").getByRole("button", { name: "Felvesz" }).click();
    await slot("carried").getByRole("button", { name: "Visszatesz" }).click();
    await page.keyboard.press("Escape");
  }
  // Szereplők: csontvázas modellek a kockás figurák helyett.
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => figures != null, undefined, {
    timeout: 15000,
  });
  const figs = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
      key = (k, down) =>
        dispatchEvent(
          new KeyboardEvent(down ? "keydown" : "keyup", { key: k }),
        ),
      bounds = (r) => {
        r.root.parent.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(r.root, true);
      },
      height = () => {
        const b = bounds(figures.worker);
        return { h: b.max.z - b.min.z, feet: b.min.z };
      },
      colorsInScene = () => {
        const colors = new Set(),
          orig = cube;
        cube = (...a) => colors.add(a[6]);
        scene();
        cube = orig;
        return colors;
      },
      saved = {
        me: { ...me },
        van: { ...van },
        angle,
        hand,
        people: people.map((p) => ({ x: p.x, y: p.y })),
      },
      out = {};
    hide();
    mode = 2;
    ride = false;
    await wait(150);
    const holder = figures.worker.root.parent,
      humans = people.filter((p) => !p.kind),
      // a kamerától távoli figura nem rajzolódik (characters.js)
      seen = (p) =>
        !p.hidden && (!isNewTown() || window.__game.near(p.x, p.y, 0.8, 20));
    out.place = {
      visible: holder.visible,
      at: [holder.position.x - me.x, -holder.position.y - me.y],
      ...height(),
      // minden látható emberi szereplő a saját (o.fig) figuráján
      people: humans
        .filter(seen)
        .map((p) =>
          Math.hypot(
            figures.people[p.fig].root.parent.position.x - p.x,
            -figures.people[p.fig].root.parent.position.y - p.y,
          ),
        ),
      shown: figures.people.map((r) => r.root.parent.visible),
      want: figures.people.map((r, i) =>
        humans.some((p) => p.fig === i && seen(p)),
      ),
    };
    out.cubeVest = colorsInScene().has(0xff8126);
    // gyorsulás, séta, kifutás szabad helyen
    let spot = null;
    for (let x = -4; x <= 4 && !spot; x += 0.25)
      for (let y = -4; y <= 4 && !spot; y += 0.25)
        if (
          !g.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < 0.9) &&
          Math.hypot(van.x - x, van.y - y) > 1.2
        )
          spot = { x, y };
    people.forEach((p) => Object.assign(p, { x: 9, y: 9 }));
    Object.assign(me, spot);
    await wait(60);
    // képkockánként rögzítve: a gyorsulás fokozatos, a képkockák időzítésétől függetlenül
    out.ramp = [];
    const sample = () => {
      out.ramp.push(walkSpeed);
      if (out.ramp.length < 12) requestAnimationFrame(sample);
    };
    key("w", true);
    requestAnimationFrame(sample);
    await wait(300);
    out.hip300 = figures.worker.hip[0].rotation.x;
    await wait(100);
    out.s400 = walkSpeed;
    key("w", false);
    const released = { ...me };
    await wait(50);
    out.glide = Math.hypot(me.x - released.x, me.y - released.y);
    await wait(550);
    out.s600 = walkSpeed;
    await wait(500);
    out.hipRest = figures.worker.hip[0].rotation.x;
    // guggolás a kötéstálcánál és munka után
    const stand = height().h;
    view = "tray";
    await wait(600);
    out.tray = { ratio: height().h / stand, feet: height().feet };
    hide();
    await wait(800);
    out.after = height().h / stand;
    markWork(() => (hand = "Kábel 1×1"));
    await wait(300);
    out.work = height().h / stand;
    hand = saved.hand;
    const until = workUntil;
    markWork(() => {});
    out.idleWork = workUntil === until;
    // rejtés FPS-ben és autóban
    mode = 1;
    await wait(60);
    out.hidden = [holder.visible];
    mode = 2;
    ride = true;
    await wait(60);
    out.hidden.push(holder.visible);
    ride = false;
    Object.assign(van, saved.van);
    await wait(60);
    out.hidden.push(holder.visible);
    Object.assign(me, saved.me);
    angle = saved.angle;
    people.forEach((p, i) => Object.assign(p, saved.people[i]));
    // új pálya: a modellek az új járókelőkhöz igazodnak
    freshClassic(8);
    populationMap = null;
    walk(0);
    updateCharacters(0.016);
    out.fresh = people
      .filter((p) => !p.kind && !p.hidden)
      .map((p) =>
        Math.hypot(
          figures.people[p.fig].root.parent.position.x - p.x,
          -figures.people[p.fig].root.parent.position.y - p.y,
        ),
      );
    return out;
  });
  assert.ok(figs.place.visible);
  close(figs.place.at[0], 0);
  close(figs.place.at[1], 0);
  assert.ok(Math.abs(figs.place.feet) < 0.01, "talp: " + figs.place.feet);
  close(figs.place.h, 1.8 * 0.18, 0.02);
  assert.ok(figs.place.people.length > 0);
  assert.ok(
    figs.place.people.every((d) => d < 1e-6),
    String(figs.place.people),
  );
  assert.deepEqual(figs.place.shown, figs.place.want);
  assert.equal(figs.cubeVest, false);
  const ramp = figs.ramp.filter((v) => v > 0);
  assert.ok(ramp[0] < 0.7 * WALK_SPEED, "első képkocka: " + figs.ramp);
  assert.ok(
    ramp.some((v) => v > 0.2 * WALK_SPEED && v < 0.7 * WALK_SPEED),
    "fokozatos: " + figs.ramp,
  );
  assert.ok(figs.s400 > 0.9 * WALK_SPEED, "400 ms: " + figs.s400);
  assert.ok(figs.hip300 != 0);
  assert.ok(figs.glide > 0.005, "kifutás: " + figs.glide);
  assert.ok(figs.s600 < 0.01, "megállás: " + figs.s600);
  assert.ok(Math.abs(figs.hipRest) < 0.02, "álló csípő: " + figs.hipRest);
  assert.ok(figs.tray.ratio <= 0.7, "guggolás: " + figs.tray.ratio);
  assert.ok(Math.abs(figs.tray.feet) < 0.01, "guggoló talp: " + figs.tray.feet);
  assert.ok(figs.after >= 0.95, "felállás: " + figs.after);
  assert.ok(figs.work <= 0.8, "munka: " + figs.work);
  assert.ok(figs.idleWork);
  assert.deepEqual(figs.hidden, [false, false, true]);
  assert.ok(
    figs.fresh.every((d) => d < 1e-6),
    String(figs.fresh),
  );
  // Terep: a szerelő rámpán fel, falnál megáll; az autó lépcsőn nem, rámpán
  // dől; a járókelők a talajon; a régi pálya sík marad.
  const terrainMoves = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms)),
      key = (k, down) =>
        dispatchEvent(
          new KeyboardEvent(down ? "keydown" : "keyup", { key: k }),
        ),
      T = terrainModule,
      out = {},
      feet = () => {
        const holder = figures.worker.root.parent;
        holder.updateMatrixWorld(true);
        return new THREE.Box3().setFromObject(figures.worker.root, true).min.z;
      },
      // W adott irányban: a szabad forgatás szöge úgy, hogy isoView = heading.
      walkFor = async (heading, ms) => {
        turn = camTurn = (heading - Math.PI / 4) / (Math.PI / 2);
        key("w", true);
        await wait(ms);
        key("w", false);
        await wait(250);
      },
      stage = (at, extra = {}) => {
        hide();
        Object.assign(G, {
          view: "play",
          mode: 2,
          ride: false,
          vehicleSpeed: 0,
          walkSpeed: 0,
          me: { ...at },
          camAt: null,
          populationMap: g,
          people: [],
          ...extra,
        });
      };
    // Olyan település kell, ahol a lépcső aljánál, az autó próbahelyén nem áll
    // véletlenül oszlop vagy fa (kb. minden harmincadikon áll).
    const foot = layoutModule.LAYOUT.ramps.find((r) => r.stairs && r.from == 1),
      nearFoot = (x, y) =>
        Math.hypot(
          x - (foot.rect[0] + foot.rect[2]) / 2,
          y - (foot.rect[3] + 0.4),
        ) < 0.9;
    let tries = 0;
    do fresh(8);
    while (
      ++tries < 50 &&
      (g.nodes.some((n) => nearFoot(n.x, n.y)) ||
        g.trees.some(([x, y]) => nearFoot(x, y)))
    );
    // Az alsó rámpa alja (0-s szint) felől észak felé fel az 1-esre.
    const low = layoutModule.LAYOUT.ramps.find((r) => !r.stairs && r.from == 1);
    stage({ x: 1.6, y: low.rect[3] + 0.3 });
    Object.assign(van, { x: 1.7, y: 12.2, a: -Math.PI / 2 });
    const rampStart = T.levelAt(me.x, me.y);
    await walkFor(-Math.PI / 2, 12000);
    out.ramp = {
      start: rampStart,
      level: T.levelAt(me.x, me.y),
      h: T.groundH(me.x, me.y),
      feet: feet(),
      me: { ...me },
    };
    // A felső rámpa a bólintás méréséhez.
    const ramp = layoutModule.LAYOUT.ramps.find(
      (r) => !r.stairs && r.from == 2,
    );
    // Támfal: a 1-es szinten a fal (y = −5) tövében észak felé.
    stage({ x: 13.5, y: -4.6 });
    const before = T.levelAt(me.x, me.y);
    await walkFor(-Math.PI / 2, 2000);
    out.wall = {
      before,
      after: T.levelAt(me.x, me.y),
      gap: Math.abs(me.y + 5),
    };
    // Autó a lépcső alján, a lépcső felé fordítva, 3 s gáz.
    const stairs = layoutModule.LAYOUT.ramps.find(
        (r) => r.stairs && r.from == 1,
      ),
      sx = (stairs.rect[0] + stairs.rect[2]) / 2,
      at = { x: sx, y: stairs.rect[3] + 0.6 };
    stage(at, { ride: true, angle: -Math.PI / 2 });
    Object.assign(van, at, { a: -Math.PI / 2 });
    const vanBefore = T.levelAt(van.x, van.y);
    key("w", true);
    await wait(3000);
    key("w", false);
    await wait(300);
    out.stairs = {
      before: vanBefore,
      after: T.levelAt(van.x, van.y),
      y: van.y,
      start: at.y,
      edge: stairs.rect[3],
    };
    // Autó a rámpán: magasság és bólintás.
    const onRamp = { x: 2, y: (ramp.rect[1] + ramp.rect[3]) / 2 };
    stage(onRamp, { ride: true, angle: -Math.PI / 2 });
    Object.assign(van, onRamp, { a: -Math.PI / 2 });
    await wait(150);
    out.vanRamp = {
      z: vehicle.position.z,
      h: T.groundH(van.x, van.y),
      pitch: vehicle.rotation.y,
    };
    const L = layoutModule.LAYOUT,
      park = () => Object.assign(van, { x: 1.7, y: 12.2, a: -Math.PI / 2 }),
      front = (i, d) => {
        const a = lotFacing(i),
          lot = L.lots[i];
        return { x: lot.x + d * Math.cos(a), y: lot.y + d * Math.sin(a) };
      };
    // Előfizetői ház: az ajtó felől odasétálva elérhető (G.near), és E-vel
    // a kábel vége rögzíthető rajta.
    const house = g.nodes.find((n) => n.t == "H" && n.kind == "house"),
      hu = layoutModule.BUILDING_FOOTPRINT.house[0];
    stage(front(house.lot, hu + 0.6));
    park();
    await walkFor(lotFacing(house.lot) + Math.PI, 2000);
    out.reach = {
      near: G.near?.id,
      want: house.id,
      gap: lotDistance(house.lot, me.x, me.y),
    };
    const hub = g.nodes.find((n) => n.t == "O");
    g.carried.cables[g.tool] = 1;
    hand = "Kábel";
    start = hub.id;
    key("e", true);
    key("e", false);
    await wait(100);
    out.reach.cable = g.edges.some((e) => e.a == hub.id && e.b == house.id);
    hand = "";
    start = null;
    // Díszlet panelház: a szerelő a falánál megáll.
    const taken = new Set(g.nodes.map((n) => n.lot)),
      idle = L.lots.findIndex((l, i) => l.kind == "panel" && !taken.has(i)),
      pu = layoutModule.BUILDING_FOOTPRINT.panel[0];
    stage(front(idle, pu + 0.5));
    park();
    await walkFor(lotFacing(idle) + Math.PI, 2000);
    out.scenery = lotDistance(idle, me.x, me.y);
    // Autó a bevásárlóközpont felé: az eleje a homlokzat előtt áll meg.
    const mall = L.props.find((p) => p.type == "mall");
    stage({ x: mall.x, y: -1.4 }, { ride: true, angle: -Math.PI / 2 });
    Object.assign(van, me, { a: -Math.PI / 2 });
    key("w", true);
    await wait(2000);
    key("w", false);
    await wait(300);
    out.mall = { y: van.y, face: mall.y + layoutModule.PROP_FOOTPRINT.mall[1] };
    // Kocsi a felső teraszon, a szerelő alatta a fal tövében: nem szállhat be.
    stage({ x: 13.5, y: -4.75 });
    Object.assign(van, { x: 13.5, y: -5.4, a: 0 });
    key("f", true);
    key("f", false);
    await wait(50);
    out.enter = ride;
    // Kiszállás a fal mellett: a kormány oldala a felső szinten lenne, ezért
    // a túloldalon száll ki, az 1-es szinten.
    stage({ x: 13.5, y: -4.75 }, { ride: true, angle: 0 });
    Object.assign(van, me, { a: 0 });
    key("f", true);
    key("f", false);
    await wait(50);
    out.exit = { ride, level: T.levelAt(me.x, me.y) };
    // Takarás: a szerelő a fal tövében, a kamera a felső terasz felől néz;
    // a terasz pereme és a támfal áttetsző, távol a faltól nincs ilyen.
    const terrainColors = new Set([
        0x91c972, 0x9a948a, 0x8c867c, 0xa7a196, 0xc2bcb0,
      ]),
      faded = (at, colors = terrainColors) => {
        const calls = [],
          original = cube;
        Object.assign(G, {
          me: { ...at },
          look: { ...at },
          camAt: { ...at },
          mode: 2,
          turn: 0,
          camTurn: 0,
          ride: false,
        });
        cube = (...args) => calls.push([args[6], G.fading]);
        try {
          scene();
        } finally {
          cube = original;
        }
        return calls.filter(([c, f]) => f && colors.has(c)).length;
      };
    out.fade = {
      wall: faded({ x: 13.5, y: -4.8 }),
      open: faded({ x: 2.4, y: 13 }),
      // 12. szakasz: a rámpa burkolata és töltése sosem áttetsző (alatta a
      // lépcsős töltés látszott), a támfal és a rámpa oldalfala sem (mögötte
      // átlátszott a zöld terasz és villódzott)
      rampSurface: faded(
        { x: 2, y: -3.5 },
        new Set([0xded6bf, 0xf3efe4, 0x687889]),
      ),
      stones: faded(
        { x: 13.5, y: -4.8 },
        new Set([0x9a948a, 0x8c867c, 0xa7a196, 0xc2bcb0]),
      ),
    };
    stage({ x: 2.4, y: 13 });
    park();
    // Járókelők az új településen: a figura talpa a talajon.
    stage({ x: 2.4, y: 13 });
    Object.assign(van, { x: 1.7, y: 12.2, a: -Math.PI / 2 });
    populationMap = null;
    walk(0);
    // távoli nézetben minden járókelő figurája a helyén van (kiválogatás nélkül)
    const zoom = { scale, mode };
    Object.assign(G, { scale: 30, mode: 2 });
    updateCharacters(0.016);
    Object.assign(G, zoom);
    out.people = people
      .filter((p) => !p.kind && !p.hidden)
      .map(
        (p) =>
          figures.people[p.fig].root.parent.position.z -
          T.groundH(p.x, p.y) -
          (p.z || 0),
      );
    out.levels = people.map((p) => T.groundH(p.x, p.y));
    // Régi pálya: sík, a ±5,65-ös határ marad.
    freshClassic(8);
    stage({ x: 5.6, y: 0 });
    await wait(100);
    out.classicVan = vehicle.position.z;
    await walkFor(0, 1000);
    out.classicX = me.x;
    turn = camTurn = 0;
    return out;
  });
  assert.equal(terrainMoves.ramp.start, 0, "rámpa: alulról indul");
  assert.equal(
    terrainMoves.ramp.level,
    1,
    "rámpán fel: " + JSON.stringify(terrainMoves.ramp),
  );
  assert.ok(
    Math.abs(terrainMoves.ramp.feet - terrainMoves.ramp.h) < 0.03,
    "talp a rámpán: " + JSON.stringify(terrainMoves.ramp),
  );
  assert.equal(terrainMoves.wall.before, 1);
  assert.equal(terrainMoves.wall.after, 1, "fal megállít");
  assert.ok(
    terrainMoves.wall.gap < 0.3,
    "a fal tövéig: " + terrainMoves.wall.gap,
  );
  assert.equal(terrainMoves.stairs.before, 0);
  assert.equal(
    terrainMoves.stairs.after,
    0,
    "autó lépcsőn nem: " + JSON.stringify(terrainMoves.stairs),
  );
  assert.ok(
    terrainMoves.stairs.y < terrainMoves.stairs.start - 0.1 &&
      terrainMoves.stairs.y > terrainMoves.stairs.edge,
    "autó a lépcső felé elindul, de előtte megáll: " +
      JSON.stringify(terrainMoves.stairs),
  );
  close(terrainMoves.vanRamp.z, terrainMoves.vanRamp.h, 0.01);
  assert.ok(terrainMoves.vanRamp.pitch != 0, "autó bólint a rámpán");
  assert.ok(terrainMoves.people.length > 0);
  assert.ok(
    terrainMoves.people.every((d) => Math.abs(d) < 0.02),
    "járókelő a terepen: " + terrainMoves.people,
  );
  assert.ok(
    terrainMoves.levels.some((h) => h > 0),
    "járókelő magasabb szinten: " + terrainMoves.levels,
  );
  assert.equal(
    terrainMoves.reach.near,
    terrainMoves.reach.want,
    "ház elérhető: " + JSON.stringify(terrainMoves.reach),
  );
  assert.ok(terrainMoves.reach.gap > 0.05, "a ház falánál áll");
  assert.ok(terrainMoves.reach.cable, "kábel a házhoz");
  assert.ok(
    // középen a falból 0,12-vel kiálló lépcsőháznál áll meg
    terrainMoves.scenery > 0.05 && terrainMoves.scenery < 0.25,
    "díszletház fala megállít: " + terrainMoves.scenery,
  );
  // a furgon orra a közepétől VAN.probe (0,32) távolságra
  assert.ok(
    terrainMoves.mall.y - 0.32 > terrainMoves.mall.face &&
      terrainMoves.mall.y - 0.32 < terrainMoves.mall.face + 0.3,
    "autó a bevásárlóközpont előtt: " + JSON.stringify(terrainMoves.mall),
  );
  assert.equal(terrainMoves.enter, false, "más szinten álló kocsiba nem");
  assert.deepEqual(terrainMoves.exit, { ride: false, level: 1 });
  assert.ok(
    terrainMoves.fade.wall > 0,
    "terasz takarása: " + JSON.stringify(terrainMoves.fade),
  );
  assert.equal(terrainMoves.fade.open, 0, "nyílt terepen nincs áttetsző terep");
  assert.equal(
    terrainMoves.fade.rampSurface,
    0,
    "a rámpa burkolata nem áttetsző",
  );
  assert.equal(terrainMoves.fade.stones, 0, "a támfal nem áttetsző");
  assert.equal(terrainMoves.classicVan, 0);
  assert.ok(
    terrainMoves.classicX < 5.65,
    "régi határ: " + terrainMoves.classicX,
  );
  // Távoli kábelek kiválogatása az új településen (izometrikus nézet).
  const cableCull = await page.evaluate(() => {
    const out = {},
      drawn = () => {
        const calls = [],
          saved = cableSegment,
          savedCube = cube;
        cableSegment = (p, q) => calls.push([p, q]);
        cube = () => {};
        try {
          scene();
        } finally {
          cableSegment = saved;
          cube = savedCube;
        }
        return calls.length;
      },
      view = (x, y) =>
        Object.assign(G, {
          me: { x, y },
          look: { x, y },
          camAt: { x, y },
          mode: 2,
          turn: 0,
          camTurn: 0,
          scale: 2.05,
          ride: false,
          start: null,
          people: [],
          figuresFailed: false,
          W: 800,
          H: 600,
        }),
      only = (a, b) => {
        G.g.nodes.push(
          { id: "Z1", t: "O", x: a[0], y: a[1] },
          { id: "Z2", t: "O", x: b[0], y: b[1] },
        );
        G.g.edges = [{ id: 1, a: "Z1", b: "Z2", k: 1 }];
      },
      base = () => {
        fresh(8);
        G.g.nodes = G.g.nodes.filter((n) => n.t == "K");
      };
    base();
    only([-12, 11], [-12, 12]);
    view(10, -12);
    out.far = drawn();
    view(-12, 11);
    out.near = drawn();
    base();
    only([-14, 0], [14, 0]);
    view(0, 0);
    out.through = drawn();
    // Régi geometrián soha nem marad ki kábel.
    freshClassic(8);
    G.g.nodes = G.g.nodes.filter((n) => n.t == "K");
    only([-5, 0], [-5, 0.5]);
    view(5, 5);
    out.classic = drawn();
    // Teljesen összekötött, hosszú láncú település: a kockaszám a határon belül.
    fresh(20);
    const left = G.g.nodes.slice(),
      chain = [left.shift()];
    while (left.length) {
      const l = chain[chain.length - 1];
      left.sort(
        (a, b) =>
          Math.hypot(a.x - l.x, a.y - l.y) - Math.hypot(b.x - l.x, b.y - l.y),
      );
      chain.push(left.shift());
    }
    const zigzag = G.g.nodes.slice().sort((a, b) => a.x - b.x || a.y - b.y);
    out.chains = [];
    for (const list of [chain, zigzag]) {
      G.g.edges = list
        .slice(1)
        .map((n, i) => ({ id: i + 1, a: list[i].id, b: n.id, k: 1 }));
      let worst = 0;
      for (const mode of [2, 1])
        for (const at of [
          [0, 0],
          [-6, 5],
          [7, -5],
          [-10, -8],
        ]) {
          view(...at);
          G.mode = mode;
          G.angle = 0.7;
          scene();
          worst = Math.max(worst, G.cursor);
        }
      out.chains.push(worst);
    }
    return out;
  });
  assert.equal(cableCull.far, 0, "távoli kábel kimarad");
  assert.ok(cableCull.near > 0, "közeli kábel látszik");
  assert.ok(cableCull.through > 0, "átmenő hosszú kábel látszik");
  assert.ok(cableCull.classic > 0, "régi geometrián nincs kiválogatás");
  assert.ok(
    cableCull.chains.every((n) => n < 16000),
    "teljesen összekötött település kockaszáma: " + cableCull.chains,
  );
  // Kábelek, oszlopok, aknák és feliratok a terepen. A kábelek ideiglenes,
  // rögzített helyű csomópontok között rajzolódnak (nem véletlen előfizetők).
  const terrainCables = await page.evaluate(() => {
    const T = terrainModule,
      out = {};
    function sample(a, b, temporary = false) {
      const parts = [],
        cubes = [],
        savedSegment = cableSegment,
        savedCube = cube;
      cableSegment = (from, to) => parts.push([from, to]);
      cube = (...args) => cubes.push(args);
      try {
        drawCable(a, b, 0x142334, temporary);
      } finally {
        cableSegment = savedSegment;
        cube = savedCube;
      }
      return {
        parts: parts.map(([p, q]) => [
          { ...p, g: T.groundH(p.x, p.y) },
          { ...q, g: T.groundH(q.x, q.y) },
        ]),
        cubes,
      };
    }
    fresh(8);
    // Két 1-es szintű akna; köztük a kábel a rámpa (alacsonyabb talaj) alatt fut.
    out.dip = sample({ t: "A", x: 0, y: 3 }, { t: "A", x: 4, y: 3 });
    out.dipLevels = [T.levelAt(0, 3), T.levelAt(4, 3), T.groundH(2, 3)];
    // Különböző szintű aknák a támfal két oldalán (x = 0-nál nincs rámpa).
    out.wall = sample({ t: "A", x: 0, y: -4 }, { t: "A", x: 0, y: -6 });
    // Légkábel két különböző szintű oszlop között, és oszlop–ház.
    out.aerial = [
      sample({ t: "O", x: 0, y: -4.5 }, { t: "O", x: 0, y: -5.5 }),
      sample({ t: "O", x: 0, y: -3 }, { t: "O", x: 0, y: -7 }),
      sample({ t: "O", x: 0, y: -7 }, { t: "O", x: 0, y: -3 }),
    ];
    // Oszlop–akna a felső szinten: az oszlop teteje és alja a talajhoz mérve.
    out.poleToPit = sample({ t: "O", x: 0, y: -8 }, { t: "A", x: 2, y: -8 });
    const lotHouse = g.nodes.find((n) => n.t == "H" && n.lot != null);
    out.house = {
      g: T.groundH(lotHouse.x, lotHouse.y),
      parts: sample({ t: "O", x: lotHouse.x + 2, y: lotHouse.y }, lotHouse)
        .parts,
    };
    // A felső (2-es) szinten álló oszlop és akna kockái és felirata.
    const pole = g.nodes.find((n) => n.t == "O" && T.levelAt(n.x, n.y) == 2),
      pit = g.nodes.find((n) => n.t == "A" && T.levelAt(n.x, n.y) == 2);
    pole.box = true;
    // A szerelő a vizsgált elem mellett, izometrikus nézetben.
    function capture(n) {
      const calls = [],
        tags = [],
        savedCube = cube,
        savedTag = tag,
        here = { x: n.x, y: n.y + 0.6 };
      Object.assign(G, {
        me: { ...here },
        look: { ...here },
        camAt: { ...here },
        mode: 2,
        turn: 0,
        camTurn: 0,
        ride: false,
      });
      cube = (...args) => calls.push(args);
      tag = (m, h) => tags.push([m.id, h]);
      try {
        scene();
      } finally {
        cube = savedCube;
        tag = savedTag;
      }
      return {
        cubes: calls.filter(
          // A passzív doboz az oszlop oldalán, kis eltolással áll.
          ([x, y]) => Math.hypot(x - n.x, y - n.y) < 0.06,
        ),
        tag: tags.find(([id]) => id == n.id)?.[1],
      };
    }
    const poleView = capture(pole);
    pole.box = false;
    out.pole = {
      g: T.groundH(pole.x, pole.y),
      cubes: poleView.cubes.map((c) => [c[2], c[5], c[6]]),
      tag: poleView.tag,
    };
    out.pit = {
      g: T.groundH(pit.x, pit.y),
      cubes: capture(pit).cubes.map((c) => [c[2], c[6]]),
    };
    // Régi pálya: a kábelrajz a mai értékekkel.
    freshClassic(8);
    const pits = g.nodes.filter((n) => n.t == "A"),
      classicPole = g.nodes.find((n) => n.t == "O");
    out.classicPits = sample(pits[0], pits[1]).parts;
    out.classicPole = sample(classicPole, pits[0]).parts;
    out.classicNodes = {
      a: { x: pits[0].x, y: pits[0].y },
      b: { x: pits[1].x, y: pits[1].y },
      pole: { x: classicPole.x, y: classicPole.y },
    };
    return out;
  });
  const points = (route) => route.parts.flat();
  // Föld alatti kábel a terep alatt: végig 0,05–0,07-tel a talaj alatt.
  assert.deepEqual(terrainCables.dipLevels.slice(0, 2), [1, 1]);
  assert.ok(terrainCables.dipLevels[2] < 0.54 - 0.05);
  for (const route of [terrainCables.dip, terrainCables.wall])
    for (const p of points(route))
      assert.ok(
        p.h <= p.g - 0.05 + 1e-9 && p.h >= p.g - 0.07 - 1e-9,
        "föld alatti kábel a terep alatt: " + JSON.stringify(p),
      );
  assert.ok(
    points(terrainCables.dip).some((p) => p.g < 0.54 - 0.05),
    "a kábel a rámpa alatt lejjebb megy",
  );
  // Támfalon védőcső: függőleges kábelszakasz és szürke cső.
  assert.ok(
    terrainCables.wall.parts.some(
      ([p, q]) =>
        Math.abs(p.h - q.h) >= 0.5 && Math.hypot(p.x - q.x, p.y - q.y) <= 0.05,
    ),
    "támfalon függőleges szakasz",
  );
  const pipe = terrainCables.wall.cubes.find((c) => c[6] == 0x7d8790);
  assert.ok(pipe, "védőcső");
  close(pipe[1], -5, 0.01);
  close(pipe[2], 0.54 - 0.06);
  close(pipe[2] + pipe[5], 1.08);
  // Légkábel nem megy a földbe.
  for (const route of terrainCables.aerial) {
    for (const p of points(route))
      assert.ok(
        p.h >= p.g + 0.03 - 1e-6,
        "légkábel a föld fölött: " + JSON.stringify(p),
      );
    for (let i = 1; i < route.parts.length; i++)
      assert.deepEqual(route.parts[i - 1][1], route.parts[i][0]);
  }
  const [aerialA] = terrainCables.aerial;
  close(aerialA.parts[0][0].h, 0.54 + 0.96 + 0.0135);
  close(aerialA.parts.at(-1)[1].h, 1.08 + 0.96 + 0.0135);
  // Oszlop–akna a felső szinten: levezetés a talajhoz mérve.
  const [poleTop, poleDrop, ...poleUnder] = terrainCables.poleToPit.parts;
  close(poleTop[0].h, 1.08 + 0.96);
  close(poleDrop[0].h, 1.08 + 0.96);
  close(poleDrop[1].h, 1.08 - 0.06);
  assert.ok(
    poleUnder.every(
      ([p, q]) =>
        Math.abs(p.h - (p.g - 0.06)) < 1e-9 &&
        Math.abs(q.h - (q.g - 0.06)) < 1e-9,
    ),
  );
  // A ház vége az épület magasságához arányosan (0,41 × 1,5) a telek talaja fölött.
  close(
    terrainCables.house.parts.at(-1)[1].h,
    terrainCables.house.g + 0.615 + 0.0135,
  );
  // Oszlop a terepen: a törzs alja 1,08, hossza 1; a doboz és a felirat is emelve.
  close(terrainCables.pole.g, 1.08);
  assert.ok(
    terrainCables.pole.cubes.some(
      ([h, l, c]) => Math.abs(h - 1.08) < 1e-6 && l == 1 && c == 0x976541,
    ),
    "oszlop a terepen: " + JSON.stringify(terrainCables.pole.cubes),
  );
  assert.ok(
    terrainCables.pole.cubes.some(
      ([h, , c]) => Math.abs(h - (1.08 + 0.66)) < 1e-6 && c == 0x14b8ac,
    ),
    "doboz az oszlopon",
  );
  close(terrainCables.pole.tag, 1.08 + 1.12);
  assert.ok(
    terrainCables.pit.cubes.some(
      ([h, c]) =>
        Math.abs(h - (terrainCables.pit.g + 0.005)) < 1e-6 && c == 0x273342,
    ),
    "akna a terepen",
  );
  // Régi kábelrajz változatlan.
  const cn = terrainCables.classicNodes;
  assert.deepEqual(terrainCables.classicPits, [
    [
      { x: cn.a.x, y: cn.a.y, h: -0.06, g: 0 },
      { x: cn.b.x, y: cn.b.y, h: -0.06, g: 0 },
    ],
  ]);
  assert.equal(terrainCables.classicPole.length, 3);
  assert.deepEqual(
    terrainCables.classicPole.map(([p, q]) => [p.h, q.h]),
    [
      [0.96, 0.96],
      [0.96, -0.06],
      [-0.06, -0.06],
    ],
  );
  assert.deepEqual(terrainCables.classicPole[0][0], {
    ...cn.pole,
    h: 0.96,
    g: 0,
  });
  assert.deepEqual(terrainCables.classicPole[2][1], {
    ...cn.a,
    h: -0.06,
    g: 0,
  });
  // Betöltés közben nem villan fel a régi kockás figura: a modellek késleltetve érkeznek.
  const slowPage = await newPage({ viewport: { width: 800, height: 600 } });
  await slowPage.route("**/models/**", async (r) => {
    await new Promise((res) => setTimeout(res, 2500));
    await r.continue();
  });
  await slowPage.goto(server.url);
  await slowPage.waitForFunction(
    () => typeof cursor !== "undefined" && cursor > 0,
  );
  await slowPage.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  const loading = await slowPage.evaluate(() => {
    const colors = new Set(),
      orig = cube;
    cube = (...a) => colors.add(a[6]);
    scene();
    cube = orig;
    return { figures, vest: colors.has(0xff8126), shirt: colors.has(0xd84350) };
  });
  assert.deepEqual(loading, { figures: null, vest: false, shirt: false });
  await slowPage.waitForFunction(() => figures != null, undefined, {
    timeout: 15000,
  });
  await slowPage.close();
  // Ha a modellek nem töltődnek be, a kockás figurák maradnak, hiba nélkül.
  const plainPage = await newPage({ viewport: { width: 800, height: 600 } });
  const plainErrors = [];
  plainPage.on("pageerror", (e) => plainErrors.push(e.message));
  await plainPage.route("**/models/**", (r) => r.abort());
  await plainPage.goto(server.url);
  await plainPage.waitForFunction(
    () => typeof cursor !== "undefined" && cursor > 0,
  );
  await plainPage.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
  await plainPage.waitForTimeout(2000);
  const plain = await plainPage.evaluate(() => {
    const colors = new Set(),
      orig = cube;
    cube = (...a) => colors.add(a[6]);
    scene();
    cube = orig;
    return { figures, vest: colors.has(0xff8126) };
  });
  assert.deepEqual(plain, { figures: null, vest: true });
  assert.deepEqual(plainErrors, []);
  await plainPage.close();
  // Térkép és járókelők az új településen (rögzített telkek, nincs véletlen).
  {
    const mapPage = await newPage({ viewport: { width: 800, height: 600 } }),
      mapErrors = [];
    mapPage.on("pageerror", (e) => mapErrors.push(e.message));
    await mapPage.goto(server.url);
    await mapPage.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    await mapPage.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
    // Térkép a teljes pályát mutatja: minden H csomópont címkéje a vásznon belül.
    const mapped = await mapPage.evaluate(() => {
      const out = {};
      const rects = [];
      function shoot(label) {
        const saved = c.fillRect,
          savedText = c.fillText,
          texts = [];
        c.fillRect = (x, y, w, h) => rects.push([x, y, w, h]);
        c.fillText = (text) =>
          texts.push({ text, rect: rects.findLast(([, , w, h]) => h == 22) });
        try {
          Object.assign(G, { W: 800, H: 600, view: "map" });
          map();
        } finally {
          c.fillRect = saved;
          c.fillText = savedText;
        }
        out[label] = {
          texts,
          s: mapScale(),
          rects: rects.splice(0).filter(([, , w, h]) => w < 200 && h == 22),
        };
      }
      fresh(20);
      out.half = mapHalf;
      out.houses = g.nodes
        .filter((n) => n.t == "H")
        .map((n) => ({ id: n.id, x: n.x, y: n.y }));
      out.arrows = layoutModule.LAYOUT.ramps.map((r) => {
        const { ux, uy } = rampArrow(r),
          [x0, y0, x1, y1] = r.rect,
          mx = (x0 + x1) / 2,
          my = (y0 + y1) / 2,
          q = 0.4;
        return [
          terrainModule.groundH(mx - ux * q, my - uy * q),
          terrainModule.groundH(mx + ux * q, my + uy * q),
        ];
      });
      const flipped = rampArrow({ axis: "x", from: 0, to: 1 }),
        down = rampArrow({ axis: "y", from: 2, to: 1 });
      out.flip = [flipped.ux, flipped.uy, down.ux, down.uy];
      shoot("new");
      freshClassic(8);
      shoot("classic");
      G.view = "play";
      return out;
    });
    const expected = Math.min(
      800 / (2 * mapped.half + 1),
      (600 - 160) / (2 * mapped.half),
    );
    close(mapped.new.s, expected);
    close(mapped.classic.s, Math.min(800 / 12, (600 - 160) / 11));
    assert.equal(mapped.houses.length, 20);
    for (const h of mapped.houses) {
      const px = 400 + h.x * mapped.new.s,
        py = 300 + h.y * mapped.new.s;
      assert.ok(
        px > 0 && px < 800 && py > 0 && py < 600,
        "pályán kívül: " + px + "," + py,
      );
    }
    assert.ok(mapped.new.rects.length >= 22);
    // Minden H csomópontnak van felirata, a H és K feliratok nem fedik egymást.
    const keyLabels = mapped.new.texts.filter(
      (t) => t.rect && /^[HK]/.test(t.text),
    );
    for (const h of mapped.houses)
      assert.ok(
        keyLabels.some((t) => t.text.split(" ")[0] == h.id),
        "hiányzó felirat: " + h.id,
      );
    assert.ok(keyLabels.some((t) => t.text == "KP"));
    for (const [i, a] of keyLabels.entries())
      for (const b of keyLabels.slice(i + 1)) {
        const [ax, ay, aw, ah] = a.rect,
          [bx, by, bw, bh] = b.rect;
        assert.ok(
          !(ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah),
          "átfedő feliratok: " + a.text + " / " + b.text,
        );
      }
    // A rámpa nyila lejtőirányba mutat (a nyíl vége alacsonyabb), és a
    // kisebb koordinátájú végén alacsony `from` esetén visszafelé fordul.
    for (const [tail, tip] of mapped.arrows) assert.ok(tip < tail);
    assert.deepEqual(mapped.flip, [-1, 0, 0, 1]);
    for (const [x, y, w, h] of mapped.new.rects)
      assert.ok(
        x >= 0 && x + w <= 800 && y >= 0 && y + h <= 600,
        "vásznon kívül",
      );
    // Járókelő nem megy lépcsőre és nem lép át támfalon.
    const walkers = await mapPage.evaluate(() => {
      fresh(20);
      G.view = "play";
      Object.assign(G, { me: { x: 2.4, y: 13.0 }, ride: false });
      const bad = { stairs: 0, wall: 0, moved: 0 },
        T = terrainModule;
      let last = G.people.map((o) => ({ x: o.x, y: o.y }));
      walk(0);
      last = G.people.map((o) => ({ x: o.x, y: o.y }));
      for (let i = 0; i < 60 * 20; i++) {
        walk(1 / 20);
        G.people.forEach((o, k) => {
          if (T.rampAt(o.x, o.y)?.stairs) bad.stairs++;
          if (!T.canMove(last[k], o, false)) bad.wall++;
          if (o.moving) bad.moved++;
          last[k] = { x: o.x, y: o.y };
        });
      }
      return { ...bad, count: G.people.length };
    });
    assert.ok(walkers.count >= 4, "járókelők: " + walkers.count);
    assert.equal(walkers.stairs, 0);
    assert.equal(walkers.wall, 0);
    assert.ok(walkers.moved > 0);
    assert.deepEqual(mapErrors, []);
    await mapPage.close();
  }
  assert.deepEqual(errors, []);
  // Saját lap: a Playwright service worker-tiltása az elzárt keretben maga
  // dobna hibát, itt pedig a játék hibamentessége a kérdés.
  {
    const page = await newPage({
        viewport: { width: 800, height: 600 },
        serviceWorkers: "allow",
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // A keretoldal is a kiszolgálóról jön: Chrome a helyi hálózati hozzáférés miatt
    // nem engedi az about:blank oldalba ágyazott, helyi címre mutató iframe-et.
    await page.goto(server.url + "__keret");
    await page.setContent(
      '<iframe sandbox="allow-scripts" src="' +
        server.url +
        '" style="position:fixed;inset:0;border:none;width:640px;height:400px"></iframe>',
    );
    const frame = bridge(page.frames()[1]);
    // tiltott localStorage mellett is megjelenik és indítható a kezdőképernyő
    await frame.waitForFunction(
      () => window.__game && (view == "start" || view == "play"),
    );
    if ((await frame.evaluate(() => view)) == "start")
      await frame.click("#start [data-args='[\"normal\"]']");
    await frame.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    await frame.evaluate(() => (mode = 2)); // FPS-indulás után izometrikus teszt
    await page.mouse.click(320, 200);
    // izometrikusan a kattintás alapakció (az autó mögött a raktárképernyőt
    // nyithatja): Esc bezárja, utána jön a nézetváltás
    await page.keyboard.press("Escape");
    await page.keyboard.press("v");
    // a keret tiltja az egérrögzítést: körös vezérlés nincs, csak jelzés,
    // és a nyilakkal lehet nézelődni
    await page.mouse.click(320, 200);
    await frame.waitForFunction(() => notice.includes("nyilakkal"));
    assert.equal(await frame.evaluate(() => typeof soft), "undefined");
    const angleBefore = await frame.evaluate(() => angle);
    await page.keyboard.down("ArrowRight");
    await frame.waitForFunction((a) => angle > a + 0.05, angleBefore);
    await page.keyboard.up("ArrowRight");
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("WebGL, FPS, bekötés, beágyazott vezérlés OK");

  // Nehézség, győzelem, referenciaterv-réteg és tipp (tiszta tárolóval).
  {
    const page = await newPage({ viewport: { width: 800, height: 600 } }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    assert.equal(await page.evaluate(() => g.difficulty), "normal");
    await page.evaluate(() => actions.newGame("easy"));
    assert.equal(await page.evaluate(() => g.difficulty), "easy");
    // légkábel-korlát: a távoli oszlop elutasítva, a fejléc a hosszt mutatja
    const span = await page.evaluate(() => {
      const hub = node("KP"),
        far = g.nodes
          .filter((n) => n.t == "O")
          .sort((a, b) => dist(b, hub) - dist(a, hub))[0];
      g.carried.cables[1] = 1;
      equip("cable", 1);
      near = hub;
      act();
      near = far;
      const label = actLabel(far);
      act();
      return { label, edges: g.edges.length, start: G.start };
    });
    assert.match(span.label, /^Túl messze \(\d+ \/ 44 m\)$/);
    assert.deepEqual([span.edges, span.start], [0, "KP"]);
    await page.waitForFunction(() =>
      /KP → \? · \d+ \/ 44 m/.test(
        document.querySelector("header").textContent,
      ),
    );
    await page.evaluate(() => {
      G.start = null;
      G.hand = "";
      near = null;
      g.carried.cables[1] = 0;
    });
    // hiány: elvont készlet mellett a J a tipp panelt nyitja
    await page.evaluate(() => {
      g.stock = [0, 0, 0, 0];
      trace();
    });
    assert.equal(await page.evaluate(() => shortage), true);
    await page.keyboard.press("j");
    await page.waitForFunction(
      () => !ui.hidden && ui.innerHTML.includes("Tipp"),
    );
    await page.keyboard.press("Escape");
    // a referenciaterv megépítve: győzelmi panel, utána a térképréteg
    // a győzelem a kötéstálcán jön: a trace() után a tálca azonnal újra
    // rajzolja a panelt; a győzelmi panel ennek ellenére megjelenik
    await page.evaluate(() => {
      g = buildPlan(g, g.plan);
      trace();
      menu();
    });
    await page.waitForFunction(() =>
      ui.innerHTML.includes("Minden ház bekötve!"),
    );
    await page.click('button[data-action="showPlanMap"]');
    assert.deepEqual(await page.evaluate(() => [view, planLayer]), [
      "map",
      true,
    ]);
    await page.keyboard.press("r");
    assert.equal(await page.evaluate(() => planLayer), false);
    await page.keyboard.press("r");
    assert.equal(await page.evaluate(() => planLayer), true);
    assert.deepEqual(errors, []);
    await page.close();
    console.log("Nehézség, tipp, győzelem, referenciaterv-réteg OK");
  }

  // Rejtett kód valódi leütésekkel: félbehagyott kábellel, dobozos oszlopnál
  // (a T közben a tálcát nyitja), FPS-ben és izometrikusan; újratöltés után is.
  for (const mode of [1, 2]) {
    const page = await newPage({ viewport: { width: 1000, height: 700 } }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    await page.evaluate((m) => {
      const pole = g.nodes.find((n) => n.t == "O"),
        house = g.nodes.find((n) => n.t == "H");
      g.edges.push({ a: HUB, b: pole.id, id: ++g.serial, k: 1 });
      g.edges.push({ a: pole.id, b: house.id, id: ++g.serial, k: 0 });
      g.stock[1]--;
      g.stock[0]--;
      Object.assign(pole, { box: true, boxType: "Kötődoboz", boxId: "P1" });
      g.boxes--;
      start = pole.id;
      mode = m;
      me = { x: pole.x + 0.12, y: pole.y };
      angle = Math.PI;
      trace();
    }, mode);
    await page.waitForFunction(() => near?.box);
    await page.keyboard.type("GT", { delay: 40 });
    assert.equal(await page.evaluate(() => view), "tray");
    await page.keyboard.type("MR2026", { delay: 40 });
    await page.waitForFunction(() =>
      ui.innerHTML.includes("Minden ház bekötve!"),
    );
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/kod-" + mode + ".png",
      });
    const state = () =>
      page.evaluate(() => [
        g.nodes.every((n) => n.t != "H" || active.has(n.id)),
        costPercent(),
        g.edges.length == g.plan.edges.length,
        start,
        hand,
      ]);
    assert.deepEqual(await state(), [true, 100, true, null, ""]);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("2connect.eredmenyek")),
      null,
    );
    await page.keyboard.press("Escape");
    // kész pályán a kód csak lezár: az M térképe nem marad nyitva
    await page.keyboard.type("gtmr2026", { delay: 40 });
    assert.deepEqual(await page.evaluate(() => [view, ui.hidden, planLayer]), [
      "play",
      true,
      false,
    ]);
    await page.reload();
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    assert.deepEqual(await state(), [true, 100, true, null, ""]);
    assert.deepEqual(errors, []);
    await page.close();
  }
  // Dezső: valódi leütésekkel húsz másodpercig a terv, a játék nem változik.
  {
    const page = await newPage({ viewport: { width: 1000, height: 700 } }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    const content = () =>
      page.evaluate(() => JSON.stringify([g.nodes, g.edges, g.stock, hand]));
    const before = await content();
    await page.keyboard.type("dezso", { delay: 40 });
    await page.waitForFunction(
      () => view == "map" && !document.querySelector("#dezso").hidden,
    );
    assert.equal(await page.evaluate(() => ui.hidden), true);
    const first = await page.textContent("#dezso p");
    assert.match(first, /elnézést/i);
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/dezso.png" });
    await page.waitForFunction(
      (t) => document.querySelector("#dezso p").textContent != t,
      first,
    );
    await page.waitForFunction(() => view == "play", undefined, {
      timeout: 28000,
    });
    assert.equal(
      await page.evaluate(() => document.querySelector("#dezso").hidden),
      true,
    );
    assert.equal(await content(), before);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Rejtett kódok OK");
  // Hibajegy: kérés az O menüből, tipp, térkép, javítás gombbal, lezárás.
  {
    const page = await newPage({ viewport: { width: 1000, height: 700 } }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    await page.evaluate(() => {
      actions.newGame("normal");
      G.g = buildPlan(G.g, G.g.plan);
      trace();
    });
    await page.waitForSelector('aside [data-action="requestTicket"]');
    await page.keyboard.press("Escape");
    await page.keyboard.press("o");
    // szakadt kábelt kér: a hibafajta véletlene rögzített
    await page.evaluate(() => {
      const old = Math.random;
      Math.random = () => 0.7;
      document.querySelector('aside [data-action="requestTicket"]').click();
      Math.random = old;
    });
    const bad = await page.evaluate(() => {
      const e = G.g.edges.find((e) => e.bad);
      return { id: e.id, a: e.a, house: G.g.ticket.house };
    });
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/jegy.png" });
    await page.click('aside [data-action="hide"]:not(.panel-head *)');
    await page.waitForFunction(
      (h) =>
        document.querySelector("header").textContent.includes("Hibajegy: " + h),
      bad.house,
    );
    await page.keyboard.press("j");
    assert.match(await page.textContent("aside"), /pont között van/);
    await page.keyboard.press("Escape");
    await page.keyboard.press("m");
    await page.waitForFunction(
      () =>
        view == "map" &&
        document
          .querySelector("#legend")
          .textContent.includes("még nem vizsgáltad meg"),
    );
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/jegyterkep.png" });
    await page.keyboard.press("m");
    // újratöltés után a jegy nyitva marad
    await page.evaluate(() => save());
    await page.reload();
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    assert.equal(
      await page.evaluate(() => G.g.ticket?.house),
      bad.house,
      "a jegy a mentésben",
    );
    await page.evaluate((id) => inspect(node(id)), bad.a);
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/jegypont.png" });
    await page.click('aside [data-action="repair"]');
    await page.waitForFunction(() =>
      document.querySelector("aside").textContent.includes("hibajegy megoldva"),
    );
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/jegykesz.png" });
    assert.deepEqual(
      await page.evaluate(() => [
        G.g.ticket ?? null,
        G.g.tickets.done,
        G.g.edges.some((e) => e.bad),
      ]),
      [null, 1, false],
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Hibajegy OK");
  // Mentés fájlba, majd vissza másik (üres) böngészőprofilban; hibás fájl.
  {
    const page = await newPage({ viewport: { width: 1000, height: 700 } }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.waitForFunction(
      () => typeof cursor !== "undefined" && cursor > 0,
    );
    await page.evaluate(() => actions.newGame("easy"));
    const content = () => JSON.stringify([G.g.town, G.g.edges, G.g.trees]);
    const want = await page.evaluate(content);
    await page.keyboard.press("o");
    if (process.env.SHOTS)
      await page.screenshot({ path: process.env.SHOTS + "/mentes.png" });
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.click('aside [data-action="downloadSave"]'),
    ]);
    assert.match(download.suggestedFilename(), /^gtmr-.+\.json$/);
    const file = readFileSync(await download.path());
    await page.close();

    const other = await browser.newPage({
      viewport: { width: 1000, height: 700 },
    });
    other.on("pageerror", (e) => errors.push(e.message));
    await other.goto(server.url + "?quality=low");
    await other.waitForSelector('#start [data-action="pickSave"]');
    const choose = async (from, buffer) => {
      const [chooser] = await Promise.all([
        other.waitForEvent("filechooser"),
        other.click(from + ' [data-action="pickSave"]'),
      ]);
      await chooser.setFiles({
        name: "mentes.json",
        mimeType: "application/json",
        buffer,
      });
    };
    await choose("#start", Buffer.from("nem mentés"));
    await other.waitForFunction(() =>
      document.querySelector("#start").textContent.includes("nem sikerült"),
    );
    await other.click('#start [data-action="cancelImport"]');
    if (process.env.SHOTS)
      await other.screenshot({ path: process.env.SHOTS + "/kezdo.png" });
    await choose("#start", file);
    await other.waitForSelector('#start [data-action="confirmImport"]');
    if (process.env.SHOTS)
      await other.screenshot({ path: process.env.SHOTS + "/betoltes.png" });
    await other.click('#start [data-action="confirmImport"]');
    await other.waitForFunction(
      () => window.__game.G.view == "play" && window.__game.G.cursor > 0,
    );
    const loaded = () => {
      const { G } = window.__game;
      return JSON.stringify([G.g.town, G.g.edges, G.g.trees]);
    };
    assert.equal(await other.evaluate(loaded), want);
    // a mostani állás a tárban is az új: újratöltés után folytatható
    await other.reload();
    await other.click('#start [data-action="resumeGame"]');
    assert.equal(await other.evaluate(loaded), want);
    // játék közben, az O menüből hibás fájl: a játék marad
    await other.keyboard.press("o");
    await choose("aside", Buffer.from("{}"));
    await other.waitForFunction(() =>
      document.querySelector("aside").textContent.includes("nem sikerült"),
    );
    assert.equal(await other.evaluate(loaded), want);
    assert.deepEqual(errors, []);
    await other.close();
  }
  console.log("Mentésfájl OK");
  // Első lépések: az első könnyű játékban a kártyát követve, valódi
  // billentyűkkel és kattintásokkal az első ház bekötődik.
  {
    const page = await browser.newPage({
        viewport: { width: 1100, height: 720 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.click("#start [data-args='[\"easy\"]']");
    await page.waitForFunction(() => window.__game.G.view == "intro");
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () =>
        window.__game.G.view == "play" &&
        document.querySelector("#tutor")?.hidden === false,
    );
    const shot = async (name) =>
      process.env.SHOTS &&
      (await page.screenshot({ path: process.env.SHOTS + `/${name}.png` }));
    await shot("elso1");
    // a térképen a kártya nem lóg rá a pályára
    for (const [width, height] of [
      [1000, 700],
      [1280, 800],
      [1100, 720],
    ]) {
      await page.setViewportSize({ width, height });
      await page.keyboard.press("m");
      await page.waitForTimeout(250);
      // ahogy a tervező panel sem
      await page.keyboard.press("p");
      await page.waitForTimeout(150);
      const [card, panel, left] = await page.evaluate(() => [
        document.querySelector("#tutor").getBoundingClientRect().right,
        document.querySelector("#draft").getBoundingClientRect().right,
        window.__game.mapLeft(),
      ]);
      assert.ok(card < left, `${width}×${height}: ${card} / ${left}`);
      assert.ok(panel < left, `${width}×${height}: ${panel} / ${left}`);
      await shot("kartya" + width);
      await page.keyboard.press("m");
    }
    // a nyíl melletti távolság egész méter
    await page.evaluate(() => {
      const { G } = window.__game;
      G.g.carried.cables = [5, 5, 5, 5];
    });
    await page.waitForFunction(() =>
      / · \d+ m$/.test(document.querySelector(".tutor-way span").textContent),
    );
    await page.evaluate(() => {
      window.__game.G.g.carried.cables = [0, 0, 0, 0];
    });
    await page.keyboard.press("v");
    const step = () => page.evaluate(() => window.__game.tutorStep());
    const press = (key) => page.keyboard.press(key);
    const settle = () => page.waitForTimeout(120);
    const shots = new Set();
    let last = "";
    for (let i = 0; i < 90; i++) {
      const s = await step();
      if (!s || s.finished) break;
      assert.notEqual(s.text, last, "elakadt: " + s.text);
      last = s.text;
      let m;
      if (/Mindent felvesz/.test(s.text)) {
        // a szerelő az autó mögött indul
        await press("e");
        await page.waitForSelector("aside.stock");
        await settle();
        await shot("elso2");
        await page.click('aside [data-action="transferAll"][data-args="[1]"]');
        await press("Escape");
      } else if ((m = /Vedd kézbe.*\[(\d)\]/.exec(s.text))) await press(m[1]);
      else if (/^(Menj ide|Húzd el)/.test(s.text)) {
        await page.evaluate((id) => {
          const { G, node } = window.__game,
            n = node(id);
          if (G.view == "tray") window.__game.hide();
          G.people = [];
          G.me = { x: n.x, y: n.y };
        }, s.at);
        await page.waitForFunction(
          (id) => window.__game.G.near?.id == id,
          s.at,
        );
      } else if (/Innen indul|Szereld fel/.test(s.text))
        await page.mouse.click(560, 420);
      else if (/másik végét/.test(s.text)) await press("e");
      else if (/kötéstálcát/.test(s.text)) await press("t");
      else {
        const from = await page.evaluate((text) => {
          const { G } = window.__game,
            k = /bejövő K(\d+)/.exec(text);
          return k
            ? `K${k[1]}·P1·Sz1`
            : Array.from(
                { length: 8 },
                (_, j) =>
                  `S${G.g.nodes.find((n) => n.id == G.sel).sp.length}·${j + 1}`,
              )[0];
        }, s.text);
        await page
          .locator(`[id="${from}"]`)
          .click({ position: { x: 8, y: 8 } });
        if ((m = /rá 1:(\d) osztót/.exec(s.text))) {
          if (!shots.has("elso3")) await shot("elso3");
          shots.add("elso3");
          await page
            .locator("aside .tray-menu-item", { hasText: "1:" + m[1] })
            .first()
            .click();
        } else
          await page
            .locator(`[id="K${/kimenő K(\d+)/.exec(s.text)[1]}·P1·Sz1"]`)
            .click({ position: { x: 8, y: 8 } });
      }
      await settle();
    }
    await press("Escape");
    await page.waitForFunction(() =>
      document.querySelector("#tutor p").textContent.includes("él az első ház"),
    );
    await shot("elso4");
    assert.deepEqual(
      await page.evaluate(() => {
        const { G } = window.__game;
        return [
          G.g.nodes.filter((n) => n.t == "H" && G.active.has(n.id)).length,
          G.g.tutor ?? null,
        ];
      }),
      [1, null],
    );
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Első lépések OK");
  // Térképes tervezés: valódi kattintásokkal az első ház útja, osztóval.
  {
    const page = await browser.newPage({
        viewport: { width: 1100, height: 720 },
      }),
      errors = [];
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.click("#start [data-args='[\"normal\"]']");
    await page.waitForFunction(() => window.__game.G.view == "intro");
    await page.keyboard.press("Space");
    await page.waitForFunction(() => window.__game.G.view == "play");
    await page.keyboard.press("m");
    await page.click('#draft [data-action="toggleDraft"]');
    const shot = async (name) =>
        process.env.SHOTS &&
        (await page.screenshot({ path: process.env.SHOTS + `/${name}.png` })),
      at = (id) =>
        page.evaluate((id) => {
          const { mapHit, mapPoint, node, G } = window.__game,
            p = mapPoint(node(id));
          // a zsúfolt részen a szomszéd felirata takarhat: a saját helye
          // környékén az első olyan képpont, amely ehhez a ponthoz tartozik
          for (let r = 0; r < 60; r += 3)
            for (let a = 0; a < 6.3; a += 0.5) {
              const x = Math.round(p.x + r * Math.cos(a)),
                y = Math.round(p.y + r * Math.sin(a));
              if (
                mapHit(x, y)?.id == id &&
                document.elementFromPoint(x, y)?.tagName == "CANVAS"
              )
                return { x, y };
            }
          return null;
        }, id),
      hit = async (id) => {
        const p = await at(id);
        assert.ok(p, "nem kattintható: " + id);
        await page.mouse.click(p.x, p.y);
      };
    const route = await page.evaluate(() => {
      const { G } = window.__game,
        out = [];
      let id = G.g.nodes.find((n) => n.t == "H" && (n.apartments || 1) == 1).id;
      while (id != "KP") {
        out.unshift(id);
        id = G.g.plan.edges.find((e) => e.b == id).a;
      }
      return out;
    });
    await page.waitForTimeout(200);
    for (const id of ["KP", ...route]) await hit(id);
    await page.click('#draft [data-action="planSplitter"] >> nth=1');
    await page.waitForTimeout(150);
    await shot("terv1");
    const state = () =>
      page.evaluate(() => {
        const d = window.__game.G.g.draft;
        return d && [d.edges.length, Object.values(d.splitters).flat()];
      });
    assert.deepEqual(await state(), [route.length, [4]]);
    const text = await page.locator("#draft").innerText();
    assert.match(text, new RegExp("Terved: " + route.length + " szakasz"));
    assert.match(text, /1:4 osztó/);
    // a típus billentyűvel, a vonal törlése kattintással
    await page.keyboard.press("3");
    await page.waitForTimeout(150);
    assert.equal(
      await page.locator('#draft [aria-pressed="true"]').innerText(),
      "2×6",
    );
    const mid = await page.evaluate(() => {
      const { G, mapPoint, mapHit, node } = window.__game;
      for (const e of G.g.draft.edges) {
        const a = mapPoint(node(e.a)),
          b = mapPoint(node(e.b));
        for (let t = 0.1; t < 0.9; t += 0.02) {
          const x = Math.round(a.x + t * (b.x - a.x)),
            y = Math.round(a.y + t * (b.y - a.y));
          if (
            !mapHit(x, y) &&
            document.elementFromPoint(x, y)?.tagName == "CANVAS"
          )
            return { x, y };
        }
      }
    });
    await page.mouse.click(mid.x, mid.y);
    assert.equal((await state())[0], route.length - 1);
    // bezárás után is látszik, a mentésből visszatölt, törlés megerősítéssel
    await page.keyboard.press("m");
    await page.keyboard.press("m");
    await page.waitForTimeout(150);
    assert.match(
      await page.locator("#draft").innerText(),
      new RegExp(route.length - 1 + " szakasz"),
    );
    await shot("terv2");
    assert.equal(
      await page.evaluate(
        () => JSON.parse(localStorage.field3).g.draft.edges.length,
      ),
      route.length - 1,
    );
    await page.keyboard.press("p");
    await page.click('#draft [data-action="clearDraft"]');
    assert.ok(await state());
    await page.getByText("Biztosan törlöd?").click();
    assert.equal((await state()) ?? null, null);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Térképes tervezés OK");
  // Osztó szabad kimenetei egy menüponttal, 2D-ben és 3D-ben.
  {
    const page = await browser.newPage({
        viewport: { width: 1100, height: 720 },
      }),
      errors = [];
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(server.url + "?quality=low");
    await page.click("#start [data-args='[\"normal\"]']");
    await page.waitForFunction(() => window.__game.G.view == "intro");
    await page.keyboard.press("Space");
    await page.waitForFunction(() => window.__game.G.view == "play");
    // a referenciaterv egy társasház előtti osztós pontja, kimenetek nélkül
    const want = await page.evaluate(() => {
      const g = window.__game,
        { G } = g;
      g.applyPlan(G.g, g.ensurePlan(G.g).plan);
      for (const n of G.g.nodes) {
        const e = G.g.edges.find(
          (e) => e.a == n.id && (g.node(e.b).apartments || 1) >= 8,
        );
        if (!e || !n.sp.length) continue;
        n.links = n.links.filter(
          (l) => !/^S\d+·/.test(l[0]) || /^S\d+$/.test(l[1]),
        );
        n.tray = { right: e.id };
        const free = Array.from(
          { length: n.sp[n.sp.length - 1] },
          (_, i) => `S${n.sp.length}·${i + 1}`,
        );
        G.sel = n.id;
        G.chosen = "";
        g.trace();
        g.tray();
        return { port: free[0], count: free.length };
      }
    });
    const shot = async (name) =>
        process.env.SHOTS &&
        (await page.screenshot({ path: process.env.SHOTS + `/${name}.png` })),
      outputs = () =>
        page.evaluate(
          () =>
            window.__game
              .node(window.__game.G.sel)
              .links.filter((l) => /^S\d+·/.test(l[0]) && l[1][0] == "K")
              .length,
        ),
      item = page.locator('aside [data-action="trayFanout"]');
    await page.locator(`[id="${want.port}"]`).click();
    assert.match(await item.innerText(), new RegExp(want.count + " szál"));
    await shot("sorban2d");
    await item.click();
    assert.equal(await outputs(), want.count);
    await shot("sorban2dkesz");
    await page.keyboard.press("Control+z");
    assert.equal(await outputs(), 0);
    await page.evaluate((port) => {
      window.__game.trayView("3d");
      window.__game.trayPort(port, 2);
    }, want.port);
    await page.waitForTimeout(400);
    await shot("sorban3d");
    // az új sor görgetés nélkül is látszik
    assert.ok(
      await item.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <=
          document.querySelector("aside").getBoundingClientRect().bottom,
      ),
      "a menü kilóg a panelből",
    );
    await item.click();
    assert.equal(await outputs(), want.count);
    assert.deepEqual(errors, []);
    await page.close();
  }
  console.log("Osztókimenetek sorban OK");
  await touchRun(browser, server.url);
  await heistRun(browser, server.url);
  console.log("Glincs Titkos Akciója OK");
  // telepíthetőség: érvényes manifest, és hálózat nélkül is elindul
  {
    const context = await launched.newContext(),
      page = await context.newPage();
    await page.goto(server.url + "?quality=low");
    const manifest = await page.evaluate(async () => {
      const link = document.querySelector("link[rel=manifest]").href,
        m = await (await fetch(link)).json();
      for (const i of m.icons)
        if (!(await fetch(new URL(i.src, link))).ok) throw Error(i.src);
      return m;
    });
    assert.equal(manifest.display, "standalone");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector("#start [data-args='[\"easy\"]']");
    await context.close();
  }
  console.log("Mobil vezérlés, telepítés OK");
} finally {
  await browser.close();
  await server.close();
}
