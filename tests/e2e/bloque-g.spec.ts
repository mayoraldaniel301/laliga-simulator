import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const CLAVE = "laliga-simulator-save-v8";

async function empezar(page: Page, equipoId = "rma"): Promise<void> {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator(`.equipo-row[data-equipo-id="${equipoId}"]`).click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

interface Hallazgo {
  tipo: string;
  texto: string;
  clase: string;
}

/** Busca texto cortado, solapes entre celdas y desbordes dentro de una raíz. */
async function revisarRaiz(page: Page, selector: string): Promise<Hallazgo[]> {
  return page.evaluate((sel) => {
    const out: Hallazgo[] = [];
    const raiz = document.querySelector(sel);
    if (!raiz) return [{ tipo: "falta", texto: sel, clase: "" }];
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
          clase: String((el as HTMLElement).className || el.tagName).slice(0, 60),
        });
      }
    }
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
    const desborde = document.documentElement.scrollWidth - window.innerWidth;
    if (desborde > 1) out.push({ tipo: "desborde-pagina", texto: String(desborde), clase: "" });
    return out;
  }, selector);
}

test("G2: escudos reales visibles con alt, lazy y tamaño fijo; si fallan vuelve el procedural", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await empezar(page);
  await expect(page.locator("img.escudo-propio-img").first()).toBeVisible();
  const imagenes = page.locator("img.escudo-propio-img");
  const total = await imagenes.count();
  expect(total).toBeGreaterThan(0);
  for (let i = 0; i < Math.min(total, 5); i++) {
    const img = imagenes.nth(i);
    expect(await img.getAttribute("alt")).toBeTruthy();
    expect(await img.getAttribute("loading")).toBe("lazy");
    expect(await img.getAttribute("src")).toContain("/escudos/");
    const caja = await img.boundingBox();
    expect(caja?.width ?? 0).toBeGreaterThan(0);
    expect(caja?.height ?? 0).toBeGreaterThan(0);
  }

  // Fallo de carga: el escudo procedural regresa en vez de dejar un hueco.
  // Sin service worker: si no, la precache serviría el escudo igualmente.
  await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    const claves = await caches.keys();
    await Promise.all(claves.map((c) => caches.delete(c)));
  });
  await page.route("**/escudos/rma.svg", (ruta) => ruta.abort());
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await expect(
    page.locator('.escudo[data-escudo-equipo="rma"] svg').first(),
  ).toBeVisible();
  await page.unroute("**/escudos/rma.svg");
});

test("G0: tablas y listas sin texto cortado ni solapes a 360, 390, 768 y 1440 px", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const anchos = [360, 390, 768, 1440];
  for (const ancho of anchos) {
    await page.setViewportSize({ width: ancho, height: ancho >= 1440 ? 900 : 844 });
    await empezar(page);

    // Plantilla: cabeceras, filas y botón Vender.
    await page.locator('.nav-button[data-vista="plantilla"]').click();
    await expect(page.locator(".plantilla-tabla")).toBeVisible();
    const cabeceras = await page.locator(".plantilla-head").first().locator("span").allTextContents();
    if (ancho >= 760) {
      expect(cabeceras.join(" ")).toContain("Cans.");
      expect(cabeceras.join(" ")).toContain("Valor");
    }
    const vender = page.locator(".boton-vender").first();
    const cajaVender = await vender.boundingBox();
    expect(cajaVender?.width ?? 0).toBeGreaterThanOrEqual(44);
    expect(cajaVender?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(await vender.getAttribute("aria-label")).toContain("Vender a");
    for (const sel of [".plantilla-tabla", ".lista-cantera"]) {
      expect(await revisarRaiz(page, sel), `${ancho}px ${sel}`).toEqual([]);
    }

    // Clasificación.
    await page.locator('.nav-button[data-vista="tabla"]').click();
    await expect(page.locator(".tabla-container")).toBeVisible();
    expect(await revisarRaiz(page, ".tabla-container"), `${ancho}px tabla`).toEqual([]);
    if (ancho < 760) {
      await expect(page.locator(".scroll-hint").first()).toBeVisible();
    }

    // Mercado.
    await page.locator('.nav-button[data-vista="mercado"]').click();
    await expect(page.locator(".mercado-lista")).toBeVisible();
    expect(await revisarRaiz(page, ".mercado-lista"), `${ancho}px mercado`).toEqual([]);

    // Calendario.
    await page.locator('.nav-button[data-vista="calendario"]').click();
    await expect(page.locator(".jornada-calendario").first()).toBeVisible();
    expect(await revisarRaiz(page, ".vista"), `${ancho}px calendario`).toEqual([]);

    // Más: comparador, ajustes, competiciones y otras ligas.
    await page.locator('.nav-button[data-vista="mas"]').click();
    await expect(page.locator(".vista h2")).toBeVisible();
    expect(await revisarRaiz(page, ".vista"), `${ancho}px mas`).toEqual([]);
  }
});
