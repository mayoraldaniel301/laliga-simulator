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

async function recargarYContinuar(page: Page): Promise<void> {
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

test("D1: agentes, trueque, cláusula de recompra y porcentaje de reventa (guardado v8)", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.locator(".mercado-extra")).toBeVisible();
  await expect(page.locator(".agentes-mercado .agente-row")).toHaveCount(4);
  await expect(page.locator(".agente-row[data-agente-id=\"agente_atacantes\"]")).toBeVisible();
  await expect(page.locator(".trueque")).toBeVisible();
  await expect(page.locator(".recompra")).toContainText("Sin cláusulas de recompra");

  const antes = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return { version: datos.version, presupuesto: rma.presupuestoFichajes as number };
  }, CLAVE);
  expect(antes.version).toBe(8);

  // Contrata un agente: cuesta 2 M€ y queda guardado.
  await page.locator('.agente-contratar[data-agente-id="agente_atacantes"]').click();
  await expect(page.locator(".mensaje")).toContainText("Agente contratado por");
  await expect(
    page.locator('.agente-row[data-agente-id="agente_atacantes"] .agente-contratar'),
  ).toContainText("Contratado");
  const trasAgente = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      version: datos.version,
      presupuesto: rma.presupuestoFichajes as number,
      agentes: datos.season.agentesContratados as string[],
    };
  }, CLAVE);
  expect(trasAgente.agentes).toContain("agente_atacantes");
  expect(antes.presupuesto - trasAgente.presupuesto).toBeCloseTo(2, 5);

  // Prepara una recompra y una reventa: vende un delantero al bar inyectando
  // el estado como si la venta se hubiese cerrado.
  await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    const bar = datos.season.equipos.find((e: { id: string }) => e.id === "bar");
    const jugador = rma.jugadores.find((j: { posicion: string }) => j.posicion === "DEL");
    rma.jugadores = rma.jugadores.filter((j: { id: string }) => j.id !== jugador.id);
    bar.jugadores.push(jugador);
    datos.season.recompra = [
      {
        jugadorId: jugador.id,
        jugadorNombre: jugador.nombre,
        equipoId: "bar",
        precio: 30,
        temporadaFin: 3,
      },
    ];
    datos.season.reventas = [
      { jugadorId: jugador.id, jugadorNombre: jugador.nombre, porcentaje: 10 },
    ];
    rma.presupuestoFichajes = 5000;
    rma.topeSalarial = 5000;
    localStorage.setItem(clave, JSON.stringify(datos));
  }, CLAVE);
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.locator(".recompra .recompra-row")).toHaveCount(1);
  await expect(page.locator(".reventas .reventa-row")).toContainText("10 %");
  const recompraAntes = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return rma.presupuestoFichajes as number;
  }, CLAVE);
  await page.locator(".recompra-ejecutar").click();
  await expect(page.locator(".mensaje")).toContainText("Recompra completada");
  await expect(page.locator(".recompra")).toContainText("Sin cláusulas de recompra");
  const recompraDespues = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      presupuesto: rma.presupuestoFichajes as number,
      delanteros: rma.jugadores.filter((j: { posicion: string }) => j.posicion === "DEL").length,
      recompra: datos.season.recompra.length,
    };
  }, CLAVE);
  expect(recompraAntes - recompraDespues.presupuesto).toBeCloseTo(30, 5);
  expect(recompraDespues.recompra).toBe(0);

  // Trueque: jugador propio (primer defensa) + 500 M€ por un centrocampista rival.
  const idsAntes = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    const bar = datos.season.equipos.find((e: { id: string }) => e.id === "bar");
    return {
      sale: rma.jugadores.find((j: { posicion: string }) => j.posicion === "DEF").id as string,
      entra: bar.jugadores.find((j: { posicion: string }) => j.posicion === "MED").id as string,
    };
  }, CLAVE);
  await page.locator(".trueque-sale").selectOption(idsAntes.sale);
  await page.locator(".trueque-entra").selectOption(idsAntes.entra);
  await page.locator(".trueque-dinero").fill("500");
  await page.locator(".trueque-enviar").click();
  await expect(page.locator(".mensaje")).toContainText("Trueque aceptado");
  const trasTrueque = await page.evaluate(
    ({ clave, ids }) => {
      const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
      const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
      const bar = datos.season.equipos.find((e: { id: string }) => e.id === "bar");
      return {
        rmaTieneEntra: rma.jugadores.some((j: { id: string }) => j.id === ids.entra),
        barTieneSale: bar.jugadores.some((j: { id: string }) => j.id === ids.sale),
        presupuesto: rma.presupuestoFichajes as number,
      };
    },
    { clave: CLAVE, ids: idsAntes },
  );
  expect(trasTrueque.rmaTieneEntra).toBe(true);
  expect(trasTrueque.barTieneSale).toBe(true);
  expect(recompraDespues.presupuesto - trasTrueque.presupuesto).toBeCloseTo(500, 5);
  expect(errores).toEqual([]);
});

test("D2: inversión en estadio y ciudad deportiva a varias temporadas con SVG que crece", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  await empezar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".inversiones")).toBeVisible();
  const svg = page.locator(".inversion-svg");
  await expect(svg).toHaveAttribute("data-estadio-nivel", "0");
  await expect(svg).toHaveAttribute("data-ciudad-nivel", "0");
  await expect(svg.locator(".estadio-nivel.activo")).toHaveCount(0);
  const botonEstadio = page.locator('.inv-invertir[data-tipo="estadio"]');
  await expect(botonEstadio).toContainText("Invertir (15 M€)");
  const antes = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return { presupuesto: rma.presupuestoFichajes as number, aforo: rma.aforo as number };
  }, CLAVE);
  await botonEstadio.click();
  await expect(page.locator(".mensaje")).toContainText("Obra iniciada por");
  await expect(page.locator('.inv-invertir[data-tipo="estadio"]')).toBeDisabled();
  await expect(page.locator('.inversion-bloque[data-tipo="estadio"] .inv-obra')).toContainText(
    "nivel 1 en 1 temporada",
  );
  const tras = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      presupuesto: rma.presupuestoFichajes as number,
      inversiones: datos.season.inversiones,
    };
  }, CLAVE);
  expect(antes.presupuesto - tras.presupuesto).toBeCloseTo(15, 5);
  expect(tras.inversiones.estadioObra).toEqual({ nivelObjetivo: 1, temporadasRestantes: 1 });

  // La ilustración crece con los niveles ya terminados.
  await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    datos.season.inversiones = {
      estadioNivel: 2,
      ciudadNivel: 1,
      estadioObra: null,
      ciudadObra: null,
    };
    localStorage.setItem(clave, JSON.stringify(datos));
  }, CLAVE);
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".inversion-svg")).toHaveAttribute("data-estadio-nivel", "2");
  await expect(page.locator(".inversion-svg .estadio-nivel.activo")).toHaveCount(2);
  await expect(page.locator(".inversion-svg .ciudad-nivel.activo")).toHaveCount(1);
  await expect(page.locator('.inv-invertir[data-tipo="estadio"]')).toContainText(
    "Invertir (40 M€)",
  );
  await expect(page.locator('.inv-invertir[data-tipo="ciudad"]')).toContainText(
    "Invertir (18 M€)",
  );
  expect(errores).toEqual([]);
});

test("D3: selección nacional con convocatoria, riesgo de lesión e historial", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  await empezar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".seleccion")).toBeVisible();
  await expect(page.locator(".seleccion .seleccion-proxima")).toContainText(
    "Próxima ventana: jornada 8",
  );
  await expect(page.locator(".seleccion-convocados")).toContainText("Sin convocados");

  // Coloca la partida en la jornada 8 y simula el partido: se procesa la ventana.
  await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    datos.season.jornadaActual = 8;
    localStorage.setItem(clave, JSON.stringify(datos));
  }, CLAVE);
  await recargarYContinuar(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  const filas = page.locator(".seleccion .convocado-row");
  expect(await filas.count()).toBeGreaterThan(0);
  await expect(filas.first().locator(".convocado-riesgo")).toContainText(
    /Riesgo de lesión: \d+ %/,
  );
  await expect(page.locator(".seleccion .seleccion-historial-row")).toHaveCount(1);
  await expect(page.locator(".seleccion .seleccion-proxima")).toContainText(
    "Próxima ventana: jornada 16",
  );
  const guardado = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const seleccion = datos.season.seleccion;
    return {
      convocados: seleccion.convocados.length as number,
      historial: seleccion.historial.length as number,
      ventanas: seleccion.ventanasProcesadas as number[],
    };
  }, CLAVE);
  expect(guardado.convocados).toBeGreaterThan(0);
  expect(guardado.historial).toBe(1);
  expect(guardado.ventanas).toContain(8);
  expect(errores).toEqual([]);
});

test("D4: otras ligas estimadas para Europa y rivales con liga marcada", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  await empezar(page);
  await page.locator('.nav-button[data-vista="mas"]').click();
  const otras = page.locator(".otras-ligas");
  await expect(otras).toBeVisible();
  await expect(otras).toContainText("Otras ligas (datos estimados)");
  await expect(otras.locator(".nota-estimado")).toContainText("Datos estimados");
  await expect(otras.locator(".liga-row")).toHaveCount(4);
  for (const liga of ["premier", "seriea", "bundesliga", "ligue1"]) {
    await expect(otras.locator(`.liga-row[data-liga-id="${liga}"]`)).toContainText("Estimado");
  }
  await expect(otras.locator('.liga-row[data-liga-id="premier"]')).toContainText("Arsenal");

  // Inyecta una competición europea con un rival de otra liga y comprueba la lista.
  await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    datos.season.continental = {
      competicion: "Champions League",
      rondas: ["Fase de liga (6 partidos): 4V 1E 1D · 13 puntos"],
      campeon: false,
      premio: 12.5,
      eliminadoEn: "Octavos",
      estimado: true,
      rivales: [
        {
          liga: "Premier League",
          pais: "ENG",
          nombre: "Arsenal",
          nivel: 86,
          ronda: "Octavos",
          estimado: true,
        },
        {
          liga: "Serie A",
          pais: "ITA",
          nombre: "Inter de Milán",
          nivel: 85,
          ronda: "Fase de liga",
          estimado: true,
        },
      ],
    };
    localStorage.setItem(clave, JSON.stringify(datos));
  }, CLAVE);
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="mas"]').click();
  const rivales = page.locator(".continental-rivales .continental-rival");
  await expect(rivales).toHaveCount(2);
  await expect(rivales.first()).toContainText("Arsenal");
  await expect(rivales.first()).toContainText("Premier League");
  await expect(rivales.first()).toContainText("estimado");
  expect(errores).toEqual([]);
});

test("D1: guardado v7 se migra a v8 con las secciones nuevas vacías", async ({ page }) => {
  await empezar(page);
  await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    datos.version = 7;
    delete datos.season.agentesContratados;
    delete datos.season.recompra;
    delete datos.season.reventas;
    localStorage.removeItem(clave);
    localStorage.setItem("laliga-simulator-save-v7", JSON.stringify(datos));
  }, CLAVE);
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.locator(".mercado-extra")).toBeVisible();
  await expect(page.locator(".recompra")).toContainText("Sin cláusulas de recompra");
  await page.locator('.agente-contratar[data-agente-id="agente_atacantes"]').click();
  const migrado = await page.evaluate((clave) => {
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    return {
      version: datos.version as number,
      agentes: datos.season.agentesContratados as string[],
      recompra: datos.season.recompra,
      reventas: datos.season.reventas,
    };
  }, CLAVE);
  expect(migrado.version).toBe(8);
  expect(migrado.agentes).toEqual(["agente_atacantes"]);
  expect(migrado.recompra).toEqual([]);
  expect(migrado.reventas).toEqual([]);
});
