// Auditoría visual: capturas a 390, 768 y 1440 px y flujo completo.
// Uso: node scripts/auditoria.mjs [url]
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.argv[2] ?? "http://127.0.0.1:4173/";
const DIR = "docs/auditoria";
mkdirSync(DIR, { recursive: true });

const anchos = [390, 768, 1440];
const navegador = await chromium.launch();
const errores = [];

for (const ancho of anchos) {
  const pagina = await navegador.newPage({ viewport: { width: ancho, height: 900 } });
  pagina.on("console", (m) => {
    if (m.type() === "error") errores.push(`[${ancho}] console: ${m.text()}`);
  });
  pagina.on("pageerror", (e) => errores.push(`[${ancho}] pageerror: ${e.message}`));

  const overflow = async (vista) => {
    const hay = await pagina.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    if (hay) errores.push(`[${ancho}] desbordamiento horizontal en ${vista}`);
  };
  const foto = async (vista) => {
    await overflow(vista);
    // Esperar a que terminen las animaciones de entrada antes de capturar.
    await pagina.waitForTimeout(450);
    await pagina.screenshot({ path: `${DIR}/${ancho}-${vista}.png`, fullPage: true });
  };

  await pagina.goto(URL, { waitUntil: "networkidle" });
  await pagina.waitForSelector(".equipo-row");
  await foto("01-inicio");

  await pagina.locator(".equipo-row").nth(6).click();
  await pagina.getByRole("button", { name: "Empezar temporada" }).click();
  await pagina.waitForSelector(".club-hero");
  await foto("02-panel");

  await pagina.locator('.nav-button[data-vista="plantilla"]').click();
  await pagina.waitForSelector(".campo");
  await foto("03-plantilla");

  await pagina.locator(".plantilla-nombre").first().click();
  await pagina.waitForSelector(".ficha-carta");
  await foto("04-ficha-jugador");
  await pagina.getByRole("button", { name: "Volver a la plantilla" }).click();

  await pagina.locator('.nav-button[data-vista="mercado"]').click();
  await pagina.waitForSelector(".mercado-item");
  await foto("05-mercado");

  await pagina.locator(".mercado-jugador").first().click();
  await pagina.waitForSelector(".ficha-carta");
  await foto("06-ficha-mercado");
  await pagina.getByRole("button", { name: "Volver al mercado" }).click();

  await pagina.locator('.nav-button[data-vista="tabla"]').click();
  await pagina.waitForSelector("table");
  await foto("07-tabla");

  await pagina.locator('.nav-button[data-vista="calendario"]').click();
  await pagina.waitForSelector(".jornada-calendario");
  await foto("08-calendario");

  await pagina.locator('.nav-button[data-vista="historial"]').click();
  await pagina.waitForSelector("h2");
  await foto("09-historial");

  await pagina.locator('.nav-button[data-vista="mas"]').click();
  await pagina.waitForSelector("h2");
  await foto("09b-mas");

  await pagina.locator('.nav-button[data-vista="panel"]').click();
  await pagina.locator("#simular-cabecera").click();
  await pagina.waitForSelector(".vs-split");
  await pagina.getByRole("button", { name: "Saltar al final" }).click();
  await foto("10-partido");

  // Simular hasta terminar la temporada.
  await pagina.getByRole("button", { name: "Ver panel" }).click();
  const t0 = Date.now();
  for (let i = 0; i < 39; i++) {
    const boton = pagina.locator("#simular-cabecera");
    if (await boton.isDisabled()) break;
    await boton.click();
    await pagina.waitForTimeout(30);
    if (await pagina.locator(".vs-split").count()) {
      await pagina.getByRole("button", { name: "Ver panel" }).click();
    }
  }
  const ms = Date.now() - t0;
  await pagina.waitForSelector(".fin-posicion", { timeout: 5000 }).catch(() => {});
  await foto("11-fin-temporada");
  if (ancho === 390) {
    console.log(`Simular temporada restante (38 jornadas) desde el navegador: ${ms} ms`);
  }

  // Empezar la temporada siguiente.
  const nueva = pagina.getByRole("button", { name: "Empezar nueva temporada" });
  if (await nueva.count()) {
    await nueva.click();
    await pagina.waitForSelector(".club-hero");
    await foto("12-panel-temporada-2");
  }

  console.log(`Ancho ${ancho}px: capturas hechas`);
  await pagina.close();
}

await navegador.close();
if (errores.length) {
  console.log("INCIDENCIAS:");
  for (const e of errores) console.log("- " + e);
  process.exitCode = 1;
} else {
  console.log("Sin errores de consola ni desbordamientos.");
}
