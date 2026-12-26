// Bloque A: capturas (390 y 1440 px, tema oscuro y claro), desbordes y
// tamaños táctiles de la pantalla Carrera y directiva.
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
        // Sin almacenamiento: tema oscuro.
      }
    }, tema);
    const page = await context.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errores.push(m.text());
    });

    await page.goto(URL);
    await page.waitForSelector(".equipo-row");
    await page.locator('.equipo-row[data-equipo-id="rma"]').click();
    await page.getByRole("button", { name: "Empezar temporada" }).click();
    await page.waitForSelector(".club-hero");

    // Una jornada para que haya rueda de prensa y progreso en objetivos.
    await page.locator("#simular-cabecera").click();
    await page.waitForSelector(".vs-split");
    await page.getByRole("button", { name: "Ver panel" }).click();
    await page.getByRole("button", { name: "Atender rueda de prensa" }).click();
    await page.waitForSelector("#carrera-objetivos");

    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (desborde > 1) {
      problemas++;
      console.log(`DESBORDE ${ancho}px ${tema}: ${desborde}px`);
    }

    if (ancho === 390 || ancho === 1440) {
      await page.waitForTimeout(750);
      for (const [id, nombre] of [
        ["carrera-objetivos", "objetivos"],
        ["carrera-vestuario", "vestuario"],
        ["carrera-prensa", "prensa"],
        ["carrera-salon", "salon"],
      ]) {
        const bloque = page.locator(`#${id}`);
        await bloque.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await bloque.screenshot({
          path: `docs/auditoria/bloque-a-${nombre}-${tema}-${ancho}.png`,
        });
      }
    }

    // Objetivos táctiles mínimos de 44 px.
    const tactiles = await page.evaluate(() =>
      [...document.querySelectorAll(".carrera-salto, .opcion-prensa, .burbuja-grupo")].map(
        (b) => {
          const r = b.getBoundingClientRect();
          return { clase: b.className, w: Math.round(r.width), h: Math.round(r.height) };
        },
      ),
    );
    for (const t of tactiles) {
      if (t.w < 44 || t.h < 44) {
        problemas++;
        console.log(`TÁCTIL PEQUEÑO ${ancho}px ${tema}: ${JSON.stringify(t)}`);
      }
    }

    if (errores.length > 0) {
      problemas++;
      console.log(`ERRORES ${ancho}px ${tema}:`, errores);
    }
    await context.close();
  }
  console.log(`Ancho ${ancho}px comprobado en ambos temas`);
}

await browser.close();
console.log(problemas === 0 ? "BLOQUE A OK" : `PROBLEMAS: ${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
