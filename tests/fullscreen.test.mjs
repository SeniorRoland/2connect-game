// Teljes képernyő mód: támogatás, Esc-elfogás (Keyboard Lock), Esc-döntés.
import test from "node:test";
import assert from "node:assert/strict";
import { installDom } from "./dom-shim.mjs";

installDom();
const { fullscreenSupported, escCaptured, enterFullscreen, escAction } =
  await import("../src/fullscreen.js");

const fakeDoc = ({ enabled = true, enter = () => Promise.resolve() } = {}) => {
  const doc = {
    fullscreenEnabled: enabled,
    fullscreenElement: null,
    documentElement: {},
  };
  if (enter)
    doc.documentElement.requestFullscreen = async () => {
      await enter();
      doc.fullscreenElement = doc.documentElement;
    };
  return doc;
};

test("támogatás: fullscreenEnabled és requestFullscreen kell hozzá", () => {
  assert.equal(fullscreenSupported(fakeDoc()), true);
  assert.equal(fullscreenSupported(fakeDoc({ enabled: false })), false);
  assert.equal(fullscreenSupported(fakeDoc({ enter: null })), false);
  assert.equal(fullscreenSupported(undefined), false);
});

test("Esc csak teljes képernyőn, sikeres billentyűzárral a játéké", () => {
  assert.equal(escCaptured({ fullscreen: true, escLocked: true }), true);
  assert.equal(escCaptured({ fullscreen: true, escLocked: false }), false);
  assert.equal(escCaptured({ fullscreen: false, escLocked: true }), false);
  assert.equal(escCaptured({}), false);
});

test("belépés sikeres billentyűzárral: az Escape-et zárja", async () => {
  let locked = null;
  const nav = { keyboard: { lock: async (codes) => (locked = codes) } };
  assert.deepEqual(await enterFullscreen(fakeDoc(), nav), {
    fullscreen: true,
    escLocked: true,
  });
  assert.deepEqual(locked, ["Escape"]);
});

test("billentyűzár nélkül (Firefox, Safari) teljes képernyő van, Esc-elfogás nincs", async () => {
  assert.deepEqual(await enterFullscreen(fakeDoc(), {}), {
    fullscreen: true,
    escLocked: false,
  });
});

test("elutasító vagy dobó billentyűzár: nincs kivétel, Esc-elfogás nincs", async () => {
  const reject = {
    keyboard: {
      lock: () => Promise.reject(new DOMException("x", "InvalidStateError")),
    },
  };
  const thrown = {
    keyboard: {
      lock() {
        throw new Error("x");
      },
    },
  };
  for (const nav of [reject, thrown])
    assert.deepEqual(await enterFullscreen(fakeDoc(), nav), {
      fullscreen: true,
      escLocked: false,
    });
});

test("elutasított teljes képernyő: billentyűzárat sem kér", async () => {
  let asked = false;
  const nav = { keyboard: { lock: async () => (asked = true) } };
  const doc = fakeDoc({ enter: () => Promise.reject(new TypeError("no")) });
  assert.deepEqual(await enterFullscreen(doc, nav), {
    fullscreen: false,
    escLocked: false,
  });
  assert.equal(asked, false);
  assert.deepEqual(await enterFullscreen(fakeDoc({ enabled: false }), nav), {
    fullscreen: false,
    escLocked: false,
  });
});

test("Esc-döntés: panel bezár, elfogott módban tipp, különben elenged", () => {
  const play = { panel: false, play: true };
  assert.equal(escAction({ ...play }), "release");
  assert.equal(escAction({ ...play, fullscreen: true }), "release");
  assert.equal(
    escAction({ ...play, fullscreen: true, escLocked: true }),
    "tip",
  );
  assert.equal(
    escAction({ panel: true, play: true, fullscreen: true, escLocked: true }),
    "hide",
  );
  assert.equal(escAction({ panel: false, play: false }), "hide");
});

test("a kézikönyv leírja a teljes képernyőt, a K-t és a hosszú Esc-et", async () => {
  const { G, ui } = await import("../src/state.js");
  const { freshClassic } = await import("../src/town.js");
  const { menu } = await import("../src/menu.js");
  await import("../src/actions.js");
  freshClassic(8);
  menu();
  const html = ui.innerHTML;
  assert.match(html, /K teljes képernyő/);
  assert.match(html, /nyomva tartott Esc/);
});
