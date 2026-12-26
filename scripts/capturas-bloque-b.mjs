// Bloque B: capturas (390 y 1440 px, tema oscuro y claro), desbordes y
// tamaños táctiles de cada punto. Uso: PUNTO=b5|b6|b7|b8 node scripts/capturas-bloque-b.mjs
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const PUNTO = process.env.PUNTO || "b5";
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

    let selector = ".informe-rival";
    let nombre = "informe-rival";
    let tactilesSelector = ".plan-opcion, .rival-alineacion summary";

    if (PUNTO === "b5") {
      await page.waitForSelector(".informe-rival");
      await page.locator(".rival-alineacion summary").click();
    } else if (PUNTO === "b6") {
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".pizarra");
      await page.locator(".pizarra summary").click();
      selector = ".pizarra";
      nombre = "pizarra";
      tactilesSelector = ".pizarra input, .pizarra .opcion, .pizarra button, .pizarra select, .pizarra summary";
    } else if (PUNTO === "b7" || PUNTO === "b8") {
      await page.locator("#simular-cabecera").click();
      await page.waitForSelector(".vs-split");
      if (PUNTO === "b7") {
        await page.getByRole("button", { name: "Abrir cambios y ajustes" }).click();
        await page.waitForSelector(".panel-directo");
        selector = ".panel-directo";
        nombre = "cambios-directo";
        tactilesSelector = ".panel-directo button, .panel-directo .opcion, .panel-directo select";
      } else {
        await page.getByRole("button", { name: "Saltar al final" }).click();
        await page.waitForSelector(".replay-2d");
        selector = ".replay-2d";
        nombre = "repeticion-2d";
        tactilesSelector = ".replay-2d button, .replay-2d select, .replay-momento";
      }
    }

    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (desborde > 1) {
      problemas++;
      console.log(`DESBORDE ${PUNTO} ${ancho}px ${tema}: ${desborde}px`);
    }

    if (ancho === 390 || ancho === 1440) {
      await page.waitForTimeout(750);
      const bloque = page.locator(selector).first();
      await bloque.scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await bloque.screenshot({
        path: `docs/auditoria/bloque-b-${nombre}-${tema}-${ancho}.png`,
      });
    }

    const tactiles = await page.evaluate(
      (sel) =>
        [...document.querySelectorAll(sel)].map((b) => {
          const r = b.getBoundingClientRect();
          return { clase: b.className || b.tagName, w: Math.round(r.width), h: Math.round(r.height) };
        }),
      tactilesSelector,
    );
    for (const t of tactiles) {
      if (t.w < 44 || t.h < 44) {
        problemas++;
        console.log(`TÁCTIL PEQUEÑO ${PUNTO} ${ancho}px ${tema}: ${JSON.stringify(t)}`);
      }
    }

    if (errores.length > 0) {
      problemas++;
      console.log(`ERRORES ${PUNTO} ${ancho}px ${tema}:`, errores);
    }
    await context.close();
  }
  console.log(`Ancho ${ancho}px comprobado en ambos temas`);
}

await browser.close();
console.log(problemas === 0 ? `BLOQUE B ${PUNTO} OK` : `PROBLEMAS: ${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
