// Bloque G P6: break-ui con el caso peor plausible inyectado por la misma
// frontera de datos que usa la app (la partida guardada en localStorage).
// No es un toggle del producto: es una auditoría, no se despliega.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
mkdirSync("docs/auditoria", { recursive: true });

const browser = await chromium.launch();
const hallazgos = [];
let desbordes = 0;

const NOMBRES_PEOR = [
  "Aleksandra Wiśniewska-Kowalczyk de los Ángeles Rosario",
  "Jo",
  "Bartholomew Fitzgerald-Windsor III",
  "José María Aznar Botella de la Vega",
  "李雷 Han Solo 🚀",
  "Una",
  "Jean-Baptiste Emmanuel Zorglub-Marie",
  "Victoria Eugenia de Todos los Santos",
];

for (const ancho of [390, 1440]) {
  const context = await browser.newContext({
    viewport: { width: ancho, height: ancho >= 1440 ? 900 : 844 },
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => hallazgos.push(`error JS ${ancho}px: ${e.message}`));
  await page.goto(URL);
  await page.waitForSelector(".equipo-row");
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await page.waitForSelector(".club-hero");

  // Inyecta el peor caso en la partida guardada (misma frontera de datos).
  await page.evaluate((nombres) => {
    const clave = "laliga-simulator-save-v8";
    const datos = JSON.parse(window.localStorage.getItem(clave) ?? "{}");
    const equipo = datos.season.equipos.find((e) => e.id === datos.equipoId);
    equipo.nombre = "Real Club Deportivo Ciudad Muy Larga del Norte de España";
    equipo.jugadores.forEach((j, i) => {
      j.nombre = nombres[i % nombres.length];
      j.valorMercado = i === 0 ? 9999.9 : j.valorMercado;
    });
    datos.season.entrenadorNombre = nombres[0];
    window.localStorage.setItem(clave, JSON.stringify(datos));
  }, NOMBRES_PEOR);
  await page.goto(URL);
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await page.waitForSelector(".club-hero");

  const vistas = [
    ["panel", ".manager-home"],
    ["plantilla", ".plantilla-tabla"],
    ["tabla", ".tabla-container"],
    ["mercado", ".mercado-lista"],
    ["mas", ".vista"],
  ];
  for (const [vista, selector] of vistas) {
    if (vista !== "panel") {
      await page.locator(`.nav-button[data-vista="${vista}"]`).click();
      await page.waitForSelector(selector);
    }
    await page.waitForTimeout(350);
    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (desborde > 1) {
      desbordes += 1;
      hallazgos.push(`DESBORDE ${vista} ${ancho}px: ${desborde}px`);
    }
    const cortados = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll(".vista span, .vista strong, .vista button, .vista h2, .vista h3, .vista p, .vista li")) {
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") continue;
        if (el.scrollWidth > el.clientWidth + 2 && cs.overflowX !== "visible") {
          out.push(`${el.tagName}.${el.className}: ${(el.textContent || "").trim().slice(0, 40)}`);
          if (out.length >= 4) break;
        }
      }
      return out;
    });
    for (const c of cortados) {
      hallazgos.push(`CORTADO ${vista} ${ancho}px: ${c}`);
    }
    await page.screenshot({
      path: `docs/auditoria/bloque-g-break-${vista}-${ancho}-oscuro.png`,
      fullPage: false,
    });
  }
  await context.close();
}
await browser.close();
console.log(hallazgos.length === 0 ? "BREAK-UI OK (sin hallazgos)" : hallazgos.join("\n"));
console.log(`desbordes de página: ${desbordes}`);
process.exit(desbordes === 0 ? 0 : 1);
