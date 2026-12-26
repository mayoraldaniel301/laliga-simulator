// Auditoría de accesibilidad con axe en tema oscuro y claro, a 390 y 1440 px.
// Escribe docs/AUDITORIA-AXE.md y termina con error si hay fallos graves.
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { writeFileSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const resultados = [];
let graves = 0;

const browser = await chromium.launch();

for (const ancho of [390, 1440]) {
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

    const auditar = async (vista) => {
      // Espera a que terminen las animaciones de entrada para medir el
      // contraste real y no el de un fundido a medias.
      await page.waitForTimeout(800);
      const { violations } = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"])
        .analyze();
      const relevantes = violations.map((v) => ({
        id: v.id,
        impact: v.impact ?? "minor",
        ayuda: v.help,
        nodos: v.nodes.map((n) => ({
          target: n.target.join(" "),
          resumen: (n.failureSummary ?? "").split("\n").slice(0, 4).join(" "),
        })),
      }));
      const serias = relevantes.filter((v) =>
        ["serious", "critical"].includes(v.impact),
      );
      graves += serias.length;
      resultados.push({ vista, ancho, tema, total: relevantes.length, serias, relevantes });
      console.log(
        `${ancho}px ${tema} ${vista}: ${relevantes.length} avisos, ${serias.length} graves`,
      );
    };

    await page.goto(URL);
    await page.waitForSelector(".equipo-row");
    await auditar("inicio");

    await page.locator('.equipo-row[data-equipo-id="rma"]').click();
    await page.getByRole("button", { name: "Empezar temporada" }).click();
    await page.waitForSelector(".club-hero");
    await page.waitForTimeout(750);
    await auditar("panel");

    // Directo con el partido terminado.
    await page.locator("#simular-cabecera").click();
    await page.waitForSelector(".vs-split");
    await page.getByRole("button", { name: "Saltar al final" }).click();
    await page.waitForTimeout(300);
    await auditar("partido");
    await page.getByRole("button", { name: "Ver panel" }).click();

    // Carrera.
    await page.locator('.nav-button[data-vista="mas"]').click();
    await page.getByRole("button", { name: "Abrir carrera y directiva" }).click();
    await page.waitForSelector("#carrera-objetivos");
    await auditar("carrera");

    // Plantilla y ficha de jugador.
    await page.locator('.nav-button[data-vista="plantilla"]').click();
    await page.waitForSelector(".campo");
    await auditar("plantilla");

    for (const vista of ["mercado", "tabla", "calendario", "historial", "mas"]) {
      await page.locator(`.nav-button[data-vista="${vista}"]`).click();
      await page.waitForTimeout(120);
      await auditar(vista);
    }
    await context.close();
  }
}

await browser.close();

const lineas = [
  "# Auditoría de accesibilidad con axe (Bloque F, punto 30)",
  "",
  `Fecha: ${new Date().toISOString().slice(0, 10)}. Herramienta: axe-core vía @axe-core/playwright.`,
  "Vistas auditadas en tema oscuro y claro, a 390 y 1440 px: inicio, panel, partido, carrera, plantilla, mercado, tabla, calendario, historial y Más.",
  "Reglas: WCAG 2.0/2.1 A y AA y best-practice. Solo los impactos serious/critical hacen fallar la auditoría.",
  "",
  `Resultado: **${graves === 0 ? "0 fallos graves" : `${graves} fallos graves`}**.`,
  "",
  "| Ancho | Tema | Vista | Avisos | Graves |",
  "| --- | --- | --- | --- | --- |",
  ...resultados.map(
    (r) =>
      `| ${r.ancho} | ${r.tema} | ${r.vista} | ${r.total} | ${r.serias.length} |`,
  ),
  "",
];
const todos = resultados.flatMap((r) =>
  r.relevantes.map((v) => ({ ...v, ancho: r.ancho, tema: r.tema, vista: r.vista })),
);
const unicos = new Map();
for (const v of todos) {
  for (const n of v.nodos) {
    const clave = `${v.id}|${v.impact}|${n.target}`;
    if (!unicos.has(clave)) {
      unicos.set(clave, { ...v, ...n, veces: 0, vistas: new Set(), resumenes: new Set() });
    }
    const u = unicos.get(clave);
    u.veces++;
    u.vistas.add(`${v.vista}/${v.tema}`);
    u.resumenes.add(n.resumen);
  }
}
lineas.push("## Detalle por regla y elemento", "");
if (unicos.size === 0) {
  lineas.push("Sin avisos de axe en ninguna vista.", "");
} else {
  for (const u of unicos.values()) {
    lineas.push(`### ${u.id} (${u.impact}) — ${u.ayuda}`, "");
    lineas.push(`Elemento: \`${u.target}\`. Apariciones: ${u.veces}. Vistas: ${[...u.vistas].slice(0, 8).join(", ")}.`, "");
    for (const r of u.resumenes) {
      lineas.push(`- ${r}`);
    }
    lineas.push("");
  }
}
writeFileSync("docs/AUDITORIA-AXE.md", lineas.join("\n"));
console.log(graves === 0 ? "AXE OK" : `AXE FALLOS GRAVES: ${graves}`);
process.exit(graves === 0 ? 0 : 1);
