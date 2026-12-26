// Mide cuánto tarda el Web Worker en simular una temporada completa.
// Uso: node scripts/medir.mjs [url]
import { chromium } from "@playwright/test";

const URL = process.argv[2] ?? "http://127.0.0.1:4173/";
const navegador = await chromium.launch();
const pagina = await navegador.newPage();
await pagina.goto(URL, { waitUntil: "networkidle" });
await pagina.locator(".equipo-row").nth(6).click();
await pagina.getByRole("button", { name: "Empezar temporada" }).click();
await pagina.locator(".club-hero").waitFor();
const inicio = Date.now();
await pagina.getByRole("button", { name: "Simular temporada al instante" }).click();
await pagina.locator(".fin-posicion").waitFor();
console.log(`Temporada completa simulada en el worker: ${Date.now() - inicio} ms (incluye el render).`);
await navegador.close();
