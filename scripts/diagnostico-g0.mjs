// Diagnóstico del Punto 0 (Bloque G): busca textos cortados, solapes y
// desbordes en tablas y listas a 360, 390, 768 y 1440 px.
// Uso: node scripts/diagnostico-g0.mjs
import { chromium } from "@playwright/test";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch();
let problemas = 0;

const revisar = async (page, etiqueta, raizSelector) => {
  const hallazgos = await page.evaluate((sel) => {
    const out = [];
    const raiz = document.querySelector(sel);
    if (!raiz) return [{ tipo: "falta", texto: sel }];
    // 1) Elementos de texto que se cortan (scroll > client) o se salen de su caja.
    const nodos = raiz.querySelectorAll(
      "span, strong, small, td, th, button, p, li, h3, h4, a, label",
    );
    for (const el of nodos) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 1 || r.height <= 1) continue;
      const texto = (el.textContent || "").trim();
      if (!texto) continue;
      // Solo hojas de texto (sin hijos con texto propio) para no duplicar.
      const tieneHijosTexto = [...el.children].some(
        (c) => (c.textContent || "").trim().length > 0,
      );
      if (tieneHijosTexto) continue;
      const cortadoX = el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== "visible";
      const cortadoY = el.scrollHeight > el.clientHeight + 1 && cs.overflowY !== "visible";
      const fueraPadre = el.parentElement
        ? (() => {
            const p = el.parentElement.getBoundingClientRect();
            return r.right > p.right + 1.5 || r.left < p.left - 1.5;
          })()
        : false;
      if (cortadoX || cortadoY || fueraPadre) {
        out.push({
          tipo: cortadoX ? "cortado-x" : cortadoY ? "cortado-y" : "fuera-padre",
          texto: texto.slice(0, 60),
          clase: el.className?.toString?.().slice(0, 50) || el.tagName,
        });
      }
    }
    // 2) Solapes entre celdas hermanas visibles.
    const filas = raiz.querySelectorAll(
      ".plantilla-head, .plantilla-row, tr, .cantera-row, .mercado-item, .fixture-row",
    );
    for (const fila of filas) {
      const hijos = [...fila.children].filter((h) => {
        const cs = getComputedStyle(h);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        const r = h.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !h.classList.contains("plantilla-confirm");
      });
      for (let i = 0; i < hijos.length; i++) {
        for (let j = i + 1; j < hijos.length; j++) {
          const a = hijos[i].getBoundingClientRect();
          const b = hijos[j].getBoundingClientRect();
          const solapaX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const solapaY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (solapaX > 1.5 && solapaY > 1.5) {
            out.push({
              tipo: "solape",
              texto: `${(hijos[i].textContent || "").trim().slice(0, 24)} / ${(hijos[j].textContent || "").trim().slice(0, 24)}`,
              clase: `${hijos[i].className} vs ${hijos[j].className}`.slice(0, 70),
            });
          }
        }
      }
    }
    // 3) Desborde de la página.
    const desborde = document.documentElement.scrollWidth - window.innerWidth;
    if (desborde > 1) out.push({ tipo: "desborde-pagina", texto: String(desborde) });
    return out;
  }, raizSelector);
  if (hallazgos.length > 0) {
    problemas += hallazgos.length;
    console.log(`  [${etiqueta}] ${JSON.stringify(hallazgos.slice(0, 8))}`);
  }
};

for (const ancho of [360, 390, 768, 1440]) {
  const context = await browser.newContext({
    viewport: { width: ancho, height: ancho >= 1440 ? 900 : 844 },
  });
  const page = await context.newPage();
  console.log(`--- ${ancho}px ---`);
  await page.goto(URL);
  await page.waitForSelector(".equipo-row");
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await page.waitForSelector(".club-hero");

  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await page.waitForSelector(".plantilla-tabla");
  await revisar(page, "plantilla", ".plantilla-tabla");
  await revisar(page, "cantera", ".lista-cantera");

  await page.locator('.nav-button[data-vista="tabla"]').click();
  await page.waitForSelector(".tabla-container");
  await revisar(page, "clasificacion", ".tabla-container");

  await page.locator('.nav-button[data-vista="mercado"]').click();
  await page.waitForSelector(".mercado-lista");
  await revisar(page, "mercado", ".mercado-lista");

  await page.locator('.nav-button[data-vista="calendario"]').click();
  await page.waitForSelector(".jornada-calendario");
  await revisar(page, "calendario", ".vista");

  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.waitForSelector(".vista h2");
  await revisar(page, "mas", ".vista");

  await context.close();
}
await browser.close();
console.log(problemas === 0 ? "SIN PROBLEMAS" : `PROBLEMAS=${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
