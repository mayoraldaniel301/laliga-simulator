// Capturas antes/después de la Fase 6 en docs/auditoria/.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const prefijo = process.argv[2] || "despues";
mkdirSync("docs/auditoria", { recursive: true });

const browser = await chromium.launch();
for (const [ancho, alto, nombre] of [
  [390, 844, "390"],
  [1440, 900, "1440"],
]) {
  const context = await browser.newContext({
    viewport: { width: ancho, height: alto },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  await page.goto(URL);
  await page.waitForSelector(".equipo-row");
  await page.screenshot({
    path: `docs/auditoria/${prefijo}-inicio-${nombre}.png`,
    fullPage: false,
  });
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await page.waitForSelector(".club-hero");
  await page.waitForTimeout(400);
  await page.screenshot({
    path: `docs/auditoria/${prefijo}-panel-${nombre}.png`,
    fullPage: false,
  });
  // Desbordes horizontales.
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  console.log(`${prefijo} ${nombre}px desborde=${desborde}`);
  await context.close();
}
await browser.close();
