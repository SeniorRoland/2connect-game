// Betűtípus és favicon: helyben kiszolgálva, relatív hivatkozással.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const read = (path) =>
  readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("favicon: SVG és 32 px-es PNG a public mappában, relatív hivatkozással", () => {
  const html = read("index.html");
  assert.match(
    html,
    /<link rel="icon" type="image\/svg\+xml" href="\.\/favicon\.svg"/,
  );
  assert.match(
    html,
    /<link rel="icon" type="image\/png" sizes="32x32" href="\.\/favicon-32\.png"/,
  );
  assert.match(read("public/favicon.svg"), /viewBox="0 0 32 32"/);
  const png = readFileSync(
    new URL("../public/favicon-32.png", import.meta.url),
  );
  assert.equal(png.toString("latin1", 1, 4), "PNG");
  assert.equal(png.readUInt32BE(16), 32);
  assert.equal(png.readUInt32BE(20), 32);
});

test("betűtípus: Patrick Hand 5.3.0 helyben (OFL), latin és latin-ext", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.equal(pkg.dependencies["@fontsource/patrick-hand"], "5.3.0");
  const main = read("src/main.js");
  assert.match(main, /import "@fontsource\/patrick-hand\/latin\.css"/);
  assert.match(main, /import "@fontsource\/patrick-hand\/latin-ext\.css"/);
  assert.match(read("src/style.css"), /--font: "Patrick Hand"/);
  assert.ok(
    existsSync(
      new URL(
        "../node_modules/@fontsource/patrick-hand/LICENSE",
        import.meta.url,
      ),
    ),
  );
  assert.doesNotMatch(read("index.html"), /fonts\.googleapis|https?:\/\//);
});

test("hang: a télapó Hohohó-ja helyben (BigSoundBank #2077, CC0), Ogg, kicsi", async () => {
  const ogg = readFileSync(
    new URL("../public/sounds/hohoho.ogg", import.meta.url),
  );
  assert.equal(ogg.toString("latin1", 0, 4), "OggS");
  assert.ok(ogg.length < 100 * 1024);
  assert.match(read("README.md"), /hohoho\.ogg[\s\S]{0,300}CC0/);
});

test("kezdőképernyő képei: WebP, 1920×1080, legfeljebb 400 KB", () => {
  for (const name of ["start-winter", "start-summer"]) {
    const webp = readFileSync(
      new URL("../public/images/" + name + ".webp", import.meta.url),
    );
    // bővített WebP (a Chrome színprofilt is ír bele): a méret mínusz egy
    // a VP8X fejlécében, 24 biten
    assert.equal(webp.toString("latin1", 8, 16), "WEBPVP8X", name);
    assert.equal(webp.readUIntLE(24, 3) + 1, 1920, name);
    assert.equal(webp.readUIntLE(27, 3) + 1, 1080, name);
    assert.ok(webp.length <= 400 * 1024, name + ": " + webp.length);
  }
});
