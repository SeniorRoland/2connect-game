// A játék neve: GTMR – Gigabites Türelmet Megkövetelő Rendszer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { installDom } from "./dom-shim.mjs";

installDom();
const { startHtml } = await import("../src/start.js");
const read = (path) =>
    readFileSync(new URL("../" + path, import.meta.url), "utf8"),
  text = (html, name) =>
    html.match(new RegExp(`<(h1|p)[^>]*class="${name}"[^>]*>([^<]+)<`))?.[2];

test("név: a kezdőképernyőn a rövidítés és a teljes név egész évben látszik", () => {
  for (const winter of [true, false]) {
    const html = startHtml(null, [], winter);
    assert.match(html, /<h1>GTMR<\/h1>/);
    assert.equal(text(html, "full"), "Gigabites Türelmet Megkövetelő Rendszer");
  }
});

test("név: a télapós alcím csak télen látszik", () => {
  assert.equal(
    text(startHtml(null, [], true), "sub"),
    "Gigabites Télapó-Megfigyelő Rendszer",
  );
  assert.doesNotMatch(startHtml(null, [], false), /Télapó/);
});

test("név: a böngészőlap címe, a fejléc és a furgon is GTMR", () => {
  assert.match(
    read("index.html"),
    /<title>GTMR – Gigabites Türelmet Megkövetelő Rendszer<\/title>/,
  );
  // a régi név csak a mentési kulcsokban maradhat (kisbetűvel)
  for (const file of ["loop.js", "renderer.js", "start.js", "vehicle.js"])
    assert.doesNotMatch(
      read("src/" + file).replace(/^\s*\/\/.*$/gm, ""),
      /2Connect|2CONNECT|www\.2connect/,
      file,
    );
});
