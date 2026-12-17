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
  await page.keyboard.press("v");
  assert.equal(await page.evaluate(() => mode), 1);
  assert.ok(
    await page.evaluate(() => {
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
