// Verificación de la Fase 6: desbordes, tamaños táctiles y capturas finales.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
mkdirSync("docs/auditoria", { recursive: true });

const browser = await chromium.launch();
let problemas = 0;

for (const [ancho, alto] of [
  [360, 780],
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  const context = await browser.newContext({
    viewport: { width: ancho, height: alto },
  });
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
      console.log(`DESBORDE ${ancho}px ${vista}: ${desborde}px`);
    }
  };

  await page.goto(URL);
  await page.waitForSelector(".equipo-row");
  await medir("inicio");
  if (ancho === 390 || ancho === 1440) {
    await page.screenshot({
      path: `docs/auditoria/despues-inicio-${ancho}.png`,
    });
  }
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await page.waitForSelector(".club-hero");
  await page.waitForTimeout(750);
  await medir("panel");
  if (ancho === 390 || ancho === 1440) {
    await page.screenshot({
      path: `docs/auditoria/despues-panel-${ancho}.png`,
    });
  }

  // Navegación inferior: cada botón mide al menos 44 px de alto y ancho.
  const nav = await page.evaluate(() =>
    [...document.querySelectorAll(".nav-button")].map((b) => {
      const r = b.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height) };
    }),
  );
  for (const boton of nav) {
    if (boton.w < 44 || boton.h < 44) {
      problemas++;
      console.log(`BOTÓN PEQUEÑO ${ancho}px: ${JSON.stringify(boton)}`);
    }
  }

  for (const vista of ["plantilla", "mercado", "tabla", "calendario", "historial", "mas"]) {
    await page.locator(`.nav-button[data-vista="${vista}"]`).click();
    await page.waitForTimeout(120);
    await medir(vista);
    if ((ancho === 390 || ancho === 1440) && ["plantilla", "tabla"].includes(vista)) {
      await page.screenshot({
        path: `docs/auditoria/despues-${vista}-${ancho}.png`,
      });
    }
  }

  // Simular una jornada y revisar el directo.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await page.locator("#simular-cabecera").click();
  await page.waitForSelector(".vs-split");
  await page.getByRole("button", { name: "Saltar al final" }).click();
  await page.waitForTimeout(250);
  await medir("partido");
  if (ancho === 390 || ancho === 1440) {
    await page.screenshot({
      path: `docs/auditoria/despues-partido-${ancho}.png`,
    });
  }

  if (ancho === 1440) {
    // Captura del tema claro en el panel.
    await page.getByRole("button", { name: "Ver panel" }).click();
    await page.locator("#tema-toggle").click();
    await page.waitForTimeout(750);
    await medir("panel-claro");
    await page.screenshot({
      path: "docs/auditoria/despues-panel-claro-1440.png",
    });
    await page.locator("#tema-toggle").click();
  }

  if (errores.length > 0) {
    problemas++;
    console.log(`ERRORES ${ancho}px:`, errores);
  }
  console.log(`Ancho ${ancho}px: ${errores.length} errores de consola`);
  await context.close();
}

await browser.close();
console.log(problemas === 0 ? "VERIFICACIÓN OK" : `PROBLEMAS: ${problemas}`);
