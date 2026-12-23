// Vite-bővítmény: a kész dist/ fájljaiból sw.js-t készít. A telepített játék
// így internet nélkül is indul. Hálózattal mindig a kiszolgáló változata jön
// (a tartalomjeles assets/ fájlok a tárból), ezért a kiadás azonnal látszik.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

export const swSource = (version, files) => `const CACHE = "gtmr-${version}";
const FILES = ${JSON.stringify(files)};
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))),
  );
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("gtmr-") && k != CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
// gyenge hálózaton 6 mp után a tárolt változat indul, nem marad üres a képernyő
const online = (request) =>
  Promise.race([
    fetch(request),
    new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 6000)),
  ]);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method != "GET" || url.origin != location.origin) return;
  const cached = () =>
    caches
      .open(CACHE)
      .then((c) =>
        c.match(e.request.mode == "navigate" ? "index.html" : e.request, {
          ignoreSearch: true,
          ignoreVary: true,
        }),
      );
  if (url.pathname.includes("/assets/"))
    e.respondWith(cached().then((r) => r || fetch(e.request)));
  else
    e.respondWith(
      online(e.request).catch(async (error) => {
        const r = await cached();
        if (r) return r;
        if (error.message == "timeout") return fetch(e.request);
        throw error;
      }),
    );
});
`;
export function pwa() {
  let out = "dist";
  return {
    name: "gtmr-pwa",
    apply: "build",
    configResolved: (c) => {
      out = resolve(c.root, c.build.outDir);
    },
    async closeBundle() {
      const files = (
          await readdir(out, { recursive: true, withFileTypes: true })
        )
          .filter((f) => f.isFile() && f.name != "sw.js")
          .map((f) =>
            relative(out, join(f.parentPath, f.name)).replaceAll("\\", "/"),
          )
          .sort(),
        hash = createHash("sha256");
      for (const f of files)
        hash.update(f).update(await readFile(join(out, f)));
      await writeFile(
        join(out, "sw.js"),
        swSource(hash.digest("hex").slice(0, 12), files),
      );
    },
  };
}
