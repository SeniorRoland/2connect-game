// A kezdőképernyő két képe a játék saját motorjával: télen a télapó szánja a
// havas település fölött, nyáron ugyanez a nézet zölden, szán nélkül.
// Futtatás: npm run start-image (telepített Chrome vagy CHROME_PATH kell).
// Kimenet: public/images/start-winter.webp és start-summer.webp. A település
// rögzített véletlennel készül, így változatlan kódból ugyanaz a kép születik.
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import { build } from "vite";
import { serve } from "../../tests/static-server.mjs";

const OUT = "public/images",
  // a kész kép mérete; a rajz ennek kétszeresén készül (élsimítás)
  SIZE = { w: 1920, h: 1080 },
  QUALITY = 0.82,
  SEED = 20261224,
  // A szán: a menetrend sorszáma adja a repülés irányát (sleigh.js), az idő
  // az indulástól számít; x, y a hely a térképen.
  FLIGHT = { start: 1989, seconds: 24, x: 2.27, y: -1.33 },
  // A kamera a szánt szemből, bal oldalról nézi, 45 fokban lefelé. A kép
  // közepe balra tolva: a bal oldalt a kártya takarja.
  CAMERA = { side: -0.6, elevation: 45, distance: 2.4, fov: 50, shift: -0.17 },
  SHOTS = [
    {
      name: "start-winter",
      theme: "on",
      clock: [2026, 11, 24, 16, 20],
      van: { x: 2.2, y: -6.4, a: -Math.PI / 2 },
      // holdfényes hó: kékes égboltfény és halvány, ferde árnyék
      light: {
        hemi: [0x8097ff, 0.95],
        sun: [0xbfd9ff, 0.9],
        from: [-5, -3, 8],
      },
    },
    {
      name: "start-summer",
      theme: "off",
      clock: [2026, 6, 15, 9, 30],
      // a szán helyett a 2Connect furgon a kép közepén
      van: { x: 1.8, y: -3, a: Math.PI / 2 },
    },
  ];

await build({ logLevel: "warn" });
const server = await serve("dist"),
  browser = await chromium.launch(
    process.env.CHROME_PATH
      ? { executablePath: process.env.CHROME_PATH }
      : { channel: "chrome" },
  );
try {
  mkdirSync(OUT, { recursive: true });
  for (const shot of SHOTS) {
    const page = await browser.newPage();
    page.on("pageerror", (e) => {
      throw e;
    });
    await page.addInitScript(
      ({ seed, theme }) => {
        let s = seed;
        Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
        localStorage.setItem("2connect.tema", theme);
      },
      { seed: SEED, theme: shot.theme },
    );
    await page.goto(server.url + "?quality=high");
    await page.waitForFunction(() => window.__game?.G.view == "start");
    // a „one” érme képe a rajz előtt betölt
    await page.waitForLoadState("networkidle");
    const data = await page.evaluate(
      ({ shot, SIZE, QUALITY, FLIGHT, CAMERA }) => {
        const game = window.__game,
          { G, THREE, renderer, world3, sun, hemi, fps: cam } = game,
          w = SIZE.w * 2,
          h = SIZE.h * 2;
        window.requestAnimationFrame = () => 0; // a játék ciklusa megáll
        // teljesen bekötött település, a szerelő a képen kívül
        game.startGame("hard", true);
        game.endIntro(); // a bevezető jelenet nélkül
        G.onWin = null;
        G.g = game.buildPlan(G.g, G.g.plan);
        game.trace();
        G.me = { x: -40, y: -40 };
        G.van = { ...G.van, ...shot.van };
        G.clockOverride = new Date(...shot.clock).getTime();
        // izometrikus módban a scene() az egész települést kirajzolja
        Object.assign(G, { mode: 2, view: "play", camH: 0, scale: 14 });
        G.look = { x: 0, y: 0 };
        G.W = w;
        G.H = h;
        renderer.setPixelRatio(1);
        renderer.setSize(w, h, false);
        // a szán a kívánt helyre kerül: a horgony eltolása a pályát is tolja
        const t = FLIGHT.start + FLIGHT.seconds;
        G.sleighStart = FLIGHT.start;
        const at = game.sleighAt(t, { start: FLIGHT.start, x: 0, y: 0 });
        G.sleighAnchor = {
          start: FLIGHT.start,
          x: FLIGHT.x - at.x,
          y: FLIGHT.y - at.y,
        };
        const sleigh = game.sleighAt(t);
        G.last = t * 1000;
        // kétszer: a lámpák és az ablakok az előző képkocka napszakát látják
        game.scene();
        game.scene();
        const dir = sleigh.a + CAMERA.side,
          el = (CAMERA.elevation * Math.PI) / 180,
          flat = Math.cos(el) * CAMERA.distance;
        Object.assign(cam, { fov: CAMERA.fov, aspect: w / h, near: 0.05 });
        cam.up.set(0, 0, 1);
        cam.position.set(
          sleigh.x + Math.cos(dir) * flat,
          -(sleigh.y + Math.sin(dir) * flat),
          sleigh.h + Math.sin(el) * CAMERA.distance,
        );
        cam.lookAt(sleigh.x, -sleigh.y, sleigh.h);
        cam.setViewOffset(w, h, CAMERA.shift * w, 0, w, h);
        cam.updateMatrixWorld();
        // a „one” érmék a kamera felé fordulnak (élükről csak csíknak látszanak)
        for (const group of world3.children)
          if (group.children[0]?.geometry?.type == "CircleGeometry")
            group.rotation.z = Math.atan2(
              cam.position.x - group.position.x,
              group.position.y - cam.position.y,
            );
        if (shot.light) {
          const [hc, hi] = shot.light.hemi,
            [sc, si] = shot.light.sun;
          hemi.color.setHex(hc);
          hemi.intensity = hi;
          sun.color.setHex(sc);
          sun.intensity = si;
          sun.position
            .copy(sun.target.position)
            .add(new THREE.Vector3(...shot.light.from).multiplyScalar(3));
        }
        renderer.shadowMap.needsUpdate = true;
        renderer.render(world3, cam);
        const small = document.createElement("canvas");
        small.width = SIZE.w;
        small.height = SIZE.h;
        const c = small.getContext("2d", { alpha: false });
        c.imageSmoothingQuality = "high";
        c.drawImage(renderer.domElement, 0, 0, SIZE.w, SIZE.h);
        return {
          angle: sleigh.a % (2 * Math.PI),
          url: small.toDataURL("image/webp", QUALITY),
        };
      },
      { shot, SIZE, QUALITY, FLIGHT, CAMERA },
    );
    const file = OUT + "/" + shot.name + ".webp",
      bytes = Buffer.from(data.url.split(",")[1], "base64");
    writeFileSync(file, bytes);
    console.log(
      file + ": " + Math.round(bytes.length / 1024) + " KB",
      "(irány " + data.angle.toFixed(2) + ")",
    );
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
