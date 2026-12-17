import { defineConfig } from "vite";

// A mentés (localStorage field3) a címhez kötött: a host és a port maradjon 127.0.0.1:5173.
export default defineConfig({
  base: "./",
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
