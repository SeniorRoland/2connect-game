import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { pwa } from "./tools/pwa/plugin.mjs";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);

// A mentés (localStorage field3) a címhez kötött: a host és a port maradjon 127.0.0.1:5173.
export default defineConfig({
  base: "./",
  plugins: [pwa()],
  // a kezdőképernyőn látszó verziószám (src/name.js)
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1500,
    rolldownOptions: {
      output: {
        // A three.js külön fájlban: kiadások között nem változik, a böngésző gyorsítótárban tartja.
        codeSplitting: {
          groups: [{ name: "three", test: /node_modules[\\/]three/ }],
        },
      },
    },
  },
});
