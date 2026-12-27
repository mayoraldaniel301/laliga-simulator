// Bloque G: capturas a 390 y 1440 px en tema oscuro y claro, con desbordes
// y tamaños táctiles. Uso: PUNTO=g0|g1|... node scripts/capturas-bloque-g.mjs
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const PUNTO = process.env.PUNTO || "g0";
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

    const capturar = async (nombre, selectores = []) => {
      await page.waitForTimeout(800);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(120);
      if (ancho === 390 || ancho === 1440) {
        await page.screenshot({
          path: `docs/auditoria/${nombre}-${ancho}-${tema}.png`,
          fullPage: false,
        });
      }
      const desborde = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      if (desborde > 1) {
        problemas += 1;
        console.log(`DESBORDE ${nombre} ${ancho}px ${tema}: ${desborde}px`);
      }
      for (const sel of selectores) {
        const tactiles = await page.evaluate((s) => {
          const raiz = document.querySelector(s) || document;
          return [...raiz.querySelectorAll("button, a, input, select, [role=button]")]
            .filter((el) => {
              const cs = getComputedStyle(el);
              const r = el.getBoundingClientRect();
              return (
                cs.display !== "none" &&
                cs.visibility !== "hidden" &&
                r.width > 1 &&
                r.height > 1 &&
                !el.closest(".saltar") &&
                !el.matches(".nav-button, .chip, .tema-toggle, input[type=checkbox], input[type=radio], .boton-vender")
              );
            })
            .filter((el) => el.getBoundingClientRect().height < 44)
            .map((el) => ({
              texto: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40),
              alto: Math.round(el.getBoundingClientRect().height),
            }));
        }, sel);
        if (tactiles.length > 0) {
          problemas += 1;
          console.log(`TACTIL ${nombre} ${ancho}px ${tema}: ${JSON.stringify(tactiles.slice(0, 6))}`);
        }
      }
    };

    await page.goto(URL);
    await page.waitForSelector(".equipo-row");

    if (PUNTO === "g6") {
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator("#simular-cabecera").click();
      await page.waitForSelector(".directo");
      await page.getByRole("button", { name: "Saltar al final" }).click();
      await page.getByRole("button", { name: "Modo TV" }).click();
      await page.waitForTimeout(400);
      await capturar("bloque-g-tv", [".directo"]);
    }

    if (PUNTO === "g5") {
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator("#simular-cabecera").click();
      await page.waitForSelector(".resumen-jornada");
      await capturar("bloque-g-resumen", [".resumen-jornada"]);
      await page.locator('.nav-button[data-vista="mas"]').click();
      await page.waitForSelector(".ranking-lista");
      await capturar("bloque-g-rankings", [".ranking-lista"]);
    }

    if (PUNTO === "g4") {
      await page.waitForSelector(".wizard-paso");
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.locator('input[name="modo-juego"][value="torneo-rapido"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".modo-tarjeta");
      await capturar("bloque-g-torneo", [".modo-tarjeta"]);
      await page.goto(URL);
      await page.waitForSelector(".wizard-paso");
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.locator('input[name="modo-juego"][value="solo-cantera"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="mercado"]').click();
      await page.waitForSelector(".mercado-lista");
      await capturar("bloque-g-cantera", [".mercado-lista"]);
    }

    if (PUNTO === "g3") {
      await page.waitForSelector(".wizard-paso");
      await capturar("bloque-g-inicio", [".wizard"]);
      await page.fill("#entrenador-nombre", "Ana Prueba");
      await page.selectOption("#entrenador-nacionalidad", "ARG");
      await page.locator('.equipo-row[data-equipo-id="bet"]').click();
      await page.locator('input[name="dificultad"][value="dificil"]').click();
      await page.locator('input[name="modo-juego"][value="clasica"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".presentacion-tarjeta");
      await capturar("bloque-g-panel", [".presentacion-tarjeta"]);
    }

    if (PUNTO === "g2") {
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".manager-home");
      await page.waitForSelector("img.escudo-propio-img");
      await page.waitForTimeout(600);
      await capturar("bloque-g-escudos", [".manager-home"]);
      await page.locator('.nav-button[data-vista="tabla"]').click();
      await page.waitForSelector(".tabla-container");
      await page.waitForTimeout(400);
      await capturar("bloque-g-escudos-tabla", [".tabla-container"]);
    }

    if (PUNTO === "g0") {
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".plantilla-tabla");
      await page.locator(".plantilla-tabla").scrollIntoViewIfNeeded();
      await capturar("bloque-g-plantilla", [".plantilla-tabla", ".boton-cabecera"]);
      await page.locator('.nav-button[data-vista="tabla"]').click();
      await page.waitForSelector(".tabla-container");
      await capturar("bloque-g-clasificacion", [".tabla-container"]);
      await page.locator('.nav-button[data-vista="mercado"]').click();
      await page.waitForSelector(".mercado-lista");
      await capturar("bloque-g-mercado", [".mercado-lista"]);
    }

    if (PUNTO === "g1") {
      await page.locator('.equipo-row[data-equipo-id="rma"]').click();
      await page.getByRole("button", { name: "Empezar temporada" }).click();
      await page.waitForSelector(".manager-home");
      await capturar("bloque-g-home", [".manager-home"]);
      await page.locator("#simular-cabecera").click();
      await page.waitForSelector(".directo-marcador-fila");
      await page.getByRole("button", { name: "Saltar al final" }).click();
      await page.waitForTimeout(400);
      await capturar("bloque-g-partido", [".directo"]);
    }

    if (errores.length > 0) {
      problemas += 1;
      console.log(`ERRORES ${PUNTO} ${ancho}px ${tema}: ${errores.slice(0, 3).join(" | ")}`);
    }
    await context.close();
  }
}
await browser.close();
console.log(problemas === 0 ? "CAPTURAS OK" : `PROBLEMAS=${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
