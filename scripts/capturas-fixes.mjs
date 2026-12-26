// Capturas del tema claro en móvil (390 px) y comprobación de desbordes
// a 360, 390, 768 y 1440 px en ambos temas.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
mkdirSync("docs/auditoria", { recursive: true });
const browser = await chromium.launch();
let problemas = 0;

for (const ancho of [360, 390, 768, 1440]) {
  for (const tema of ["oscuro", "claro"]) {
    const context = await browser.newContext({
      viewport: { width: ancho, height: ancho >= 1440 ? 900 : 844 },
    });
    await context.addInitScript((t) => {
      try {
        localStorage.setItem("laliga-simulator-tema", t);
      } catch {
        // Sin almacenamiento.
      }
    }, tema);
    const page = await context.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errores.push(m.text());
    });
    const medir = async (vista) => {
      const desborde = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (desborde > 1) {
        problemas++;
        console.log(`DESBORDE ${ancho}px ${tema} ${vista}: ${desborde}px`);
      }
      if (ancho === 390 && tema === "claro") {
        await page.screenshot({
          path: `docs/auditoria/despues-claro-${vista}-390.png`,
        });
      }
    };

    await page.goto(URL);
    await page.waitForSelector(".equipo-row");
    await medir("inicio");
    await page.locator('.equipo-row[data-equipo-id="rma"]').click();
    await page.getByRole("button", { name: "Empezar temporada" }).click();
    await page.waitForSelector(".club-hero");
    await page.waitForTimeout(700);
    await medir("panel");

    for (const vista of ["plantilla", "mercado", "tabla", "calendario", "historial", "mas"]) {
      await page.locator(`.nav-button[data-vista="${vista}"]`).click();
      await page.waitForTimeout(120);
      await medir(vista);
    }
    await page.locator('.nav-button[data-vista="mas"]').click();
    await page.getByRole("button", { name: "Abrir carrera y directiva" }).click();
    await page.waitForSelector("#carrera-objetivos");
    await medir("carrera");

    await page.locator('.nav-button[data-vista="panel"]').click();
    await page.locator("#simular-cabecera").click();
    await page.waitForSelector(".vs-split");
    await page.getByRole("button", { name: "Saltar al final" }).click();
    await page.waitForTimeout(300);
    await medir("partido");

    if (errores.length > 0) {
      problemas++;
      console.log(`ERRORES ${ancho}px ${tema}:`, errores);
    }
    await context.close();
  }
  console.log(`Ancho ${ancho}px revisado en ambos temas`);
}
await browser.close();
console.log(problemas === 0 ? "FIXES OK" : `PROBLEMAS: ${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
