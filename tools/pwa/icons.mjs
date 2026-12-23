// Az alkalmazásikonok (public/app-*.png) a favicon.svg-ből: node tools/pwa/icons.mjs
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const svg = await readFile("public/favicon.svg", "utf8"),
  browser = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: "chrome" },
  ),
  page = await browser.newPage();
// [fájl, méret, a rajz aránya, kitöltött háttér]
for (const [name, size, part, full] of [
  ["app-192", 192, 1, false],
  ["app-512", 512, 1, false],
  ["app-maskable-512", 512, 0.72, true],
  ["apple-touch-icon", 180, 0.86, true],
]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<style>body{margin:0;height:100vh;display:grid;place-items:center;${full ? "background:#11263a" : ""}}svg{width:${part * 100}%}</style>${svg}`,
  );
  await page.screenshot({ path: `public/${name}.png`, omitBackground: !full });
}
await browser.close();
