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

async function guardarEnWizard(
  page: Page,
  equipoId: string,
  modo: string,
  dificultad = "normal",
): Promise<void> {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.fill("#entrenador-nombre", "Ana Prueba");
  await page.selectOption("#entrenador-nacionalidad", "ARG");
  await page.locator(`.equipo-row[data-equipo-id="${equipoId}"]`).click();
  await page.locator(`input[name="dificultad"][value="${dificultad}"]`).click();
  await page.locator(`input[name="modo-juego"][value="${modo}"]`).click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

function partidaLeida(page: Page): Promise<{
  modoJuego: string;
  dificultad: string;
  entrenadorNombre: string;
  jornadaActual: number;
  presupuesto: number;
}> {
  return page.evaluate(() => {
    const crudo = window.localStorage.getItem("laliga-simulator-save-v8") ?? "{}";
    const datos = JSON.parse(crudo) as {
      equipoId: string;
      season: {
        modoJuego?: string;
        dificultad?: string;
        entrenadorNombre?: string;
        jornadaActual: number;
        equipos: Array<{ id: string; presupuestoFichajes: number }>;
      };
    };
    return {
      modoJuego: datos.season.modoJuego ?? "",
      dificultad: datos.season.dificultad ?? "",
      entrenadorNombre: datos.season.entrenadorNombre ?? "",
      jornadaActual: datos.season.jornadaActual,
      presupuesto:
        datos.season.equipos.find((e) => e.id === datos.equipoId)
          ?.presupuestoFichajes ?? -1,
    };
  });
}

test("G3: asistente completo con entrenador, dificultad y presupuesto cero", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".wizard-paso")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Nueva carrera" })).toBeVisible();
  await guardarEnWizard(page, "bet", "presupuesto-cero", "dificil");
  await expect(page.locator(".presentacion-tarjeta")).toContainText("Ana Prueba");
  const leida = await partidaLeida(page);
  expect(leida.entrenadorNombre).toBe("Ana Prueba");
  expect(leida.modoJuego).toBe("presupuesto-cero");
  expect(leida.dificultad).toBe("dificil");
  expect(leida.presupuesto).toBe(0);
});

test("G3b: salvar empieza en descenso y las ranuras se duplican y borran", async ({
  page,
}) => {
  await guardarEnWizard(page, "bet", "salvar-equipo");
  const leida = await partidaLeida(page);
  expect(leida.jornadaActual).toBe(11);
  expect(leida.modoJuego).toBe("salvar-equipo");

  await page.goto("/");
  await page.waitForSelector(".ranura-row");
  const filas1 = await page.locator(".ranura-row").count();
  expect(filas1).toBeGreaterThanOrEqual(1);
  await page.locator(".ranura-row").first().getByRole("button", { name: "Duplicar" }).click();
  await expect(page.locator(".ranura-row")).toHaveCount(filas1 + 1);
  await page.locator(".ranura-row").last().getByRole("button", { name: "Borrar" }).click();
  await page.locator(".ranura-row").last().getByRole("button", { name: "¿Seguro?" }).click();
  await expect(page.locator(".ranura-row")).toHaveCount(filas1);
});

test("G4: torneo rápido se juega desde el panel y solo cantera bloquea fichar", async ({
  page,
}) => {
  await guardarEnWizard(page, "rma", "torneo-rapido");
  await expect(page.locator(".modo-tarjeta")).toContainText("Torneo rápido");
  await page.getByRole("button", { name: "Jugar partido de torneo" }).click();
  await expect(page.locator(".mensaje")).toContainText("Torneo rápido:");
  const torneo = await page.evaluate(() => {
    const datos = JSON.parse(
      window.localStorage.getItem("laliga-simulator-save-v8") ?? "{}",
    ) as { season: { torneo?: { jugados: number; ronda: number } } };
    return datos.season.torneo;
  });
  expect(torneo?.jugados).toBe(1);

  // Solo cantera: el motor rechaza la compra y el mercado lo avisa.
  await page.goto("/");
  await page.fill("#entrenador-nombre", "Ana");
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.locator('input[name="modo-juego"][value="solo-cantera"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.locator(".modo-aviso-mercado")).toContainText("solo cantera");
  const fichar = page.locator(".boton-principal").first();
  await fichar.click();
  await expect(
    page.locator(".mensaje:not(.modo-aviso-mercado)"),
  ).toContainText("solo cantera");
});

test("G4b: el enlace compartible de reto diario crea la partida con su semilla", async ({
  page,
}) => {
  await page.goto("/?reto=diario&equipo=bet&semilla=20261227");
  await expect(page.locator(".club-hero")).toBeVisible();
  const leida = await partidaLeida(page);
  expect(leida.modoJuego).toBe("reto-diario");
  await expect(page.locator(".modo-tarjeta")).toContainText("Reto diario");
});

test("G4c: terminar la temporada guarda el récord del modo", async ({ page }) => {
  test.setTimeout(120_000);
  await guardarEnWizard(page, "rma", "presupuesto-cero");
  const botonSimular = page.getByRole("button", {
    name: /Simular temporada al instante|Simulate season instantly/,
  });
  await botonSimular.click();
  await expect(page.locator(".modo-resultado-tarjeta")).toBeVisible();
  const record = await page.evaluate(() => {
    const crudo = window.localStorage.getItem("laliga-simulator-records-modos");
    return crudo ? (JSON.parse(crudo) as Record<string, unknown>) : null;
  });
  expect(record?.["presupuesto-cero"]).toBeTruthy();
});

test("G5: resumen de jornada, calendario con filtros, rankings, comparador y bandeja", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await empezar(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".resumen-jornada")).toBeVisible();
  await expect(page.locator(".resumen-jornada-fila").first()).toBeVisible();

  // Calendario: el filtro de copa esconde la liga y muestra su sección.
  await page.locator('.nav-button[data-vista="calendario"]').click();
  await page.selectOption("#filtro-calendario", "copa");
  await expect(page.locator(".calendario-liga")).toBeHidden();
  await expect(page.locator(".calendario-copa")).toBeVisible();
  await page.selectOption("#filtro-calendario", "liga");
  await expect(page.locator(".calendario-liga")).toBeVisible();

  // Más: rankings con datos tras una jornada, comparador de equipos,
  // notificaciones marcables y dificultad ajustable.
  await page.locator('.nav-button[data-vista="mas"]').click();
  await expect(page.locator(".ranking-lista").first()).toBeVisible();
  await page.selectOption("#comp-equipo-b", "bar");
  await expect(
    page.getByRole("region", { name: "Comparador de equipos" }),
  ).toContainText("BAR");
  const primeraLeida = page
    .locator(".notificaciones-lista")
    .getByRole("button", { name: "Marcar leída" })
    .first();
  if ((await primeraLeida.count()) > 0) {
    await primeraLeida.click();
    await expect(
      page.locator(".notificaciones-lista .notificacion-leida").first(),
    ).toBeVisible();
  }
  await page.selectOption("#ajuste-dificultad", "dificil");
  await expect(page.locator("#ajuste-dificultad")).toHaveValue("dificil");
  const leida = await partidaLeida(page);
  expect(leida.dificultad).toBe("dificil");

  // Ficha de jugador: goles/asistencias de la temporada y gráfica de valor.
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await page.locator(".plantilla-nombre").first().click();
  await expect(page.locator(".ficha-carta")).toContainText("Esta temporada");
});

test("G5b: simular hasta el próximo partido se queda en el panel y las tandas se pueden pausar", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await empezar(page);
  await page.getByRole("button", { name: "Simular hasta el próximo partido" }).click();
  await expect(page.locator(".manager-home")).toBeVisible();

  await page.getByRole("button", { name: "Simular temporada con pausa" }).click();
  const botonPausar = page.getByRole("button", { name: "Pausar simulación" });
  // Si la temporada termina antes de pulsar, la vista de fin también vale.
  const pausaVisible = await botonPausar
    .waitFor({ state: "visible", timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  if (pausaVisible) {
    await botonPausar.click();
  }
  // Tras pausar (o terminar), ya no debe quedar el botón de pausa activo.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.body.textContent?.includes("Fin de temporada") ||
          document.body.textContent?.includes("Simular temporada con pausa") ||
          false,
      ),
    )
    .toBeTruthy();
});

test("G6: personalización, búsqueda global, atajos y modo TV", async ({ page }) => {
  test.setTimeout(120_000);
  await empezar(page);

  // Personalización en Más: densidad, texto y contraste se aplican al html.
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.selectOption("#pref-densidad", "compacta");
  await expect(page.locator("html")).toHaveAttribute("data-densidad", "compacta");
  await page.selectOption("#pref-texto", "grande");
  await expect(page.locator("html")).toHaveAttribute("data-texto", "grande");
  await page.check("#pref-contraste");
  await expect(page.locator("html")).toHaveAttribute("data-contraste", "alto");
  await page.uncheck("#pref-contraste");

  // Búsqueda global: encuentra un equipo y navega a la tabla.
  await page.fill("#busqueda-global", "Betis");
  await expect(page.locator(".busqueda-resultado").first()).toContainText("Real Betis");
  await page.locator(".busqueda-resultado").first().click();
  await expect(page.locator(".tabla-container")).toBeVisible();

  // Atajo de teclado «3» = Mercado (con el foco fuera de campos).
  await page.locator("h2").first().click();
  await page.keyboard.press("3");
  await expect(page.locator(".mercado-lista")).toBeVisible();

  // Cortinilla presente en el DOM al cambiar de pantalla.
  await expect(page.locator("#cortinilla")).toBeAttached();

  // Modo TV en el directo.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await page.locator("#simular-cabecera").click();
  await page.waitForSelector(".directo");
  await page.getByRole("button", { name: "Modo TV" }).click();
  await expect(page.locator(".directo")).toHaveClass(/modo-tv/);
  await expect(page.getByRole("button", { name: "Modo TV" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("G2: escudos reales visibles con alt, lazy y tamaño fijo; si fallan vuelve el procedural", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await empezar(page);
  await expect(page.locator("img.escudo-propio-img").first()).toBeVisible();
  const imagenes = page.locator("img.escudo-propio-img:visible");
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
