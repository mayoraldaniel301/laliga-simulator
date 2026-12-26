import { defineConfig } from "vite";
import wasm from "vite-plugin-wasm";

export default defineConfig({
  // En local la app va en "/"; en GitHub Pages se pasa VITE_BASE=/laliga-simulator/.
  base: process.env.VITE_BASE ?? "/",
  // Con `--target bundler` no hace falta top-level await: el WASM se
  // importa directamente desde TypeScript.
  plugins: [wasm()],
  // El Web Worker usa WASM con top-level await: necesita módulos ES.
  worker: {
    format: "es",
  },
});
