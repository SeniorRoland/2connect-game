import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { build, bundle } from "../scripts/build.mjs";
build();
const browser = await chromium.launch(
  process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : { channel: "chrome" },
);
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  let errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(pathToFileURL("dist/index.html").href);
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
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
  await page.keyboard.press("b");
  assert.equal(await page.evaluate(() => doorOpen), true);
  await page.waitForFunction(() => vehicleDoors.every(({ hinge }) => hinge.rotation.z !== 0));
  assert.equal(await page.locator(".cargo-display > div").count(), 3);
  await page
    .locator("aside p")
    .filter({ hasText: "2 × 6 · autó" })
    .getByRole("button", { name: "Felvesz" })
    .click();
  await page
    .locator("aside p")
    .filter({ hasText: "FBT 1:4" })
    .getByRole("button", { name: "Felvesz" })
    .click();
  await page
    .locator("aside")
    .getByRole("button", { name: "Inventori megtekintése · I" })
    .click();
  assert.ok(
    await page.locator("aside").getByText("FBT 1:4 · 1 db").isVisible(),
  );
  await page
    .locator("aside")
    .getByRole("button", { name: "Kábel 2 × 6 · 1 db" })
    .click();
  assert.equal(await page.evaluate(() => g.carried.cables[2]), 1);
  await page.reload();
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
  assert.equal(await page.evaluate(() => g.carried.splitters[1][1]), 1);
  assert.equal(await page.evaluate(() => hand), "Kábel 2×6");
  await page.evaluate(() => fresh(8));
  await page.keyboard.press("v");
  assert.equal(await page.evaluate(() => mode), 1);
  assert.ok(
    await page.evaluate(() => {
      me.x = van.x - 0.5 * Math.cos(van.a);
      me.y = van.y - 0.5 * Math.sin(van.a);
      doorOpen = true;
      take(2);
      near = node("K");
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
      port("C1·P1·Sz1", 0);
      port("C2·P1·Sz1", 1);
      return active.has("H1");
    }),
  );
  await page.evaluate(() => {
    transfer("splitter", 1, 1, 1);
    sel = "O2";
    tray();
  });
  await page
    .locator('aside .splitter-add[data-source="C1·P1·Sz2"]')
    .filter({ hasText: "FBT 1:4" })
    .click();
  assert.equal(await page.evaluate(() => node("O2").splitters[0].tech), "FBT");
  assert.equal(await page.evaluate(() => g.carried.splitters[1][1]), 0);
  await page.locator("aside .splitter .unlink").click();
  assert.equal(await page.evaluate(() => g.carried.splitters[1][1]), 1);
  await page.locator("aside").getByRole("button", { name: "Visszavonás" }).click();
  assert.equal(await page.evaluate(() => g.carried.splitters[1][1]), 0);
  await page.evaluate(() => {
    delete g.carried;
    delete g.splitFBT;
    g.bag = [3, 2, 1];
    g.tool = 2;
    hand = "Kábel 2×6";
    start = "K";
    save();
  });
  await page.reload();
  await page.waitForFunction(() => typeof cursor !== "undefined" && cursor > 0);
  assert.deepEqual(await page.evaluate(() => g.carried.splitters[0]), [3, 2, 1]);
  assert.equal(await page.evaluate(() => g.carried.cables[2]), 1);
  assert.equal(await page.evaluate(() => start), "K");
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
  assert.ok(await page.evaluate(() => vehicleWheels.filter((w) => w.front).every((w) => w.pivot.rotation.z < 0)));
  assert.ok(await page.evaluate(() => vehicleWheels.every((w) => w.wheel.rotation.y !== 0)));
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await page.waitForFunction(() => wheelTurn === 0);
  await page.goto("about:blank");
  await page.setContent(
    '<iframe sandbox="allow-scripts" style="position:fixed;inset:0;border:none;width:640px;height:400px"></iframe>',
  );
  const frame = page.frames()[1];
  await frame.setContent(bundle());
  await page.mouse.click(320, 200);
  await page.keyboard.press("v");
  await page.mouse.click(320, 200);
  await frame.waitForFunction(() => soft);
  await page.mouse.move(360, 200);
  await frame.waitForFunction(() => edge > 0);
  await page.keyboard.press("Escape");
  await frame.waitForFunction(() => !soft);
  assert.deepEqual(errors, []);
  console.log("WebGL, FPS, bekötés, beágyazott vezérlés OK");
} finally {
  await browser.close();
}
