// Minimális DOM-helyettesítő a Node-tesztekhez: a modulok betöltéskor a vásznat és a panelt keresik.
// A 2D-kontextus minden rajzolóhívást elfogad, a measureText méretet ad.
const context = new Proxy(
  {},
  {
    get: (target, key) =>
      key in target
        ? target[key]
        : key == "measureText"
          ? () => ({ width: 0 })
          : () => {},
    set: (target, key, value) => ((target[key] = value), true),
  },
);
function element() {
  const classes = new Set();
  return {
    classList: {
      add: (...names) => names.forEach((n) => classes.add(n)),
      remove: (...names) => names.forEach((n) => classes.delete(n)),
      contains: (name) => classes.has(name),
      toggle: (name, on = !classes.has(name)) => (
        on ? classes.add(name) : classes.delete(name), on
      ),
    },
    hidden: true,
    innerHTML: "",
    textContent: "",
    value: "",
    checked: false,
    style: {},
    dataset: {},
    width: 0,
    height: 0,
    getContext() {
      return context;
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
    removeEventListener() {},
    focus() {},
    appendChild() {},
  };
}
export function installDom() {
  if (globalThis.document) return;
  const cache = new Map();
  const get = (key) => {
    if (!cache.has(key)) cache.set(key, element());
    return cache.get(key);
  };
  globalThis.document = {
    querySelector: (selector) => get(selector),
    getElementById: (id) => get("#" + id),
    createElement: () => element(),
    addEventListener() {},
    pointerLockElement: null,
  };
  globalThis.window ??= globalThis;
  globalThis.requestAnimationFrame ??= () => 0;
}
