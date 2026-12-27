import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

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

test("C1: cuerpo médico, lesiones con tipo y recaída, guardado v7", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".parte-medico-equipo")).toBeVisible();
  await expect(page.locator(".cuerpo-tecnico")).toBeVisible();
  await expect(page.locator(".parte-medico-equipo .estado-vacio")).toContainText(
    "Sin lesionados",
  );

  // Contrata el cuerpo médico: nivel 1 y 2 M€ menos de presupuesto.
  const antes = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return { presupuesto: rma.presupuestoFichajes, version: datos.version };
  });
  expect(antes.version).toBe(8);
  const botonMedico = page.locator('.staff-contratar[data-rol="cuerpo_medico"]');
  await expect(botonMedico).toContainText("Contratar (2 M€)");
  await botonMedico.click();
  await expect(page.locator(".mensaje")).toContainText("Cuerpo técnico actualizado");
  await expect(page.locator('.staff-rol[data-rol="cuerpo_medico"] .staff-nivel')).toContainText(
    "Nivel 1/3",
  );
  const despues = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      presupuesto: rma.presupuestoFichajes,
      staff: datos.season.staff,
      version: datos.version,
    };
  });
  expect(despues.version).toBe(8);
  expect(despues.staff.cuerpoMedico).toBe(1);
  expect(antes.presupuesto - despues.presupuesto).toBeCloseTo(2, 5);

  // Persiste tras recargar.
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator('.staff-rol[data-rol="cuerpo_medico"] .staff-nivel')).toContainText(
    "Nivel 1/3",
  );
  await expect(page.locator('.staff-contratar[data-rol="cuerpo_medico"]')).toContainText(
    "Mejorar (4 M€)",
  );

  // Inyecta una lesión con recaída y comprueba tarjeta y panel.
  await page.evaluate(() => {
    const clave = "laliga-simulator-save-v8";
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    const jugador = rma.jugadores[0];
    jugador.lesionJornadasRestantes = 4;
    datos.season.lesiones = [
      {
        jugadorId: jugador.id,
        jugadorNombre: jugador.nombre,
        tipo: "muscular",
        jornadasTotales: 4,
        jornadaLesion: 1,
        recaida: true,
      },
    ];
    localStorage.setItem(clave, JSON.stringify(datos));
  });
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  const filaLesion = page.locator(".parte-medico-equipo .lesion-row").first();
  await expect(filaLesion).toBeVisible();
  await expect(filaLesion.locator(".lesion-tipo")).toHaveText("Lesión muscular");
  await expect(filaLesion.locator(".lesion-recaida")).toHaveText("Recaída");
  await expect(filaLesion.locator(".lesion-baja")).toHaveText("4 jornadas");

  await page.locator('.nav-button[data-vista="panel"]').click();
  const filaPanel = page.locator(".parte-medico-list li").first();
  await expect(filaPanel).toBeVisible();
  await expect(filaPanel).toContainText("Lesión muscular");
  await expect(filaPanel).toContainText("Recaída");

  expect(errores).toEqual([]);
});

test("C1: guardado v6 se migra a v7 con cuerpo técnico neutro", async ({ page }) => {
  await empezar(page);
  await page.evaluate(() => {
    const clave = "laliga-simulator-save-v8";
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    datos.version = 6;
    delete datos.season.staff;
    delete datos.season.lesiones;
    delete datos.season.recaidas;
    delete datos.season.entrenamientos;
    delete datos.season.mentores;
    delete datos.season.sesionesEntrenamiento;
    localStorage.removeItem(clave);
    localStorage.setItem("laliga-simulator-save-v6", JSON.stringify(datos));
  });
  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".cuerpo-tecnico")).toContainText("Sin contratar");
  // Al guardar (contratar cuerpo médico) se escribe en v7.
  await page.locator('.staff-contratar[data-rol="cuerpo_medico"]').click();
  const migrado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}"),
  );
  expect(migrado.version).toBe(8);
  expect(migrado.season.staff.cuerpoMedico).toBe(1);
  expect(migrado.season.lesiones).toEqual([]);
  expect(migrado.season.entrenamientos).toEqual({});
});

test("C2: entrenamiento individual con foco y mentor persiste", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  await empezar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".entrenamiento")).toBeVisible();
  const fila = page.locator(".entreno-jugador").first();
  await expect(fila).toBeVisible();
  const jugadorId = await fila.getAttribute("data-jugador-id");
  expect(jugadorId).toBeTruthy();
  const selectFoco = fila.locator("select.entreno-foco");
  await expect(selectFoco.locator('option[value="ataque"]')).toHaveCount(1);
  await selectFoco.selectOption("ataque");
  const selectMentor = fila.locator("select.entreno-mentor");
  const opcionesMentor = await selectMentor.locator("option").count();
  expect(opcionesMentor).toBeGreaterThan(1);
  const mentorId = (await selectMentor.locator("option").nth(1).getAttribute("value")) ?? "";
  expect(mentorId).not.toBe("");
  await selectMentor.selectOption(mentorId);
  await page.waitForTimeout(150);

  const guardado = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}");
    return {
      version: datos.version,
      entrenamientos: datos.season.entrenamientos,
      mentores: datos.season.mentores,
    };
  });
  expect(guardado.version).toBe(8);
  expect(guardado.entrenamientos[jugadorId as string]).toBe("ataque");
  expect(guardado.mentores[jugadorId as string]).toBe(mentorId);

  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  const fila2 = page.locator(`.entreno-jugador[data-jugador-id="${jugadorId}"]`);
  await expect(fila2.locator("select.entreno-foco")).toHaveValue("ataque");
  await expect(fila2.locator("select.entreno-mentor")).toHaveValue(mentorId);

  // Quitar el foco lo borra del guardado.
  await fila2.locator("select.entreno-foco").selectOption("");
  await page.waitForTimeout(150);
  const tras = await page.evaluate(
    (id) => {
      const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}");
      return datos.season.entrenamientos[id] ?? null;
    },
    jugadorId,
  );
  expect(tras).toBeNull();
  expect(errores).toEqual([]);
});

test("C3: cuerpo técnico completo y probabilidad estimada de victoria", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  await empezar(page);
  await expect(page.locator(".rival-probabilidad")).toContainText(
    /Probabilidad estimada de victoria: \d+ %/,
  );
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  const roles = ["cuerpo_medico", "entrenador_porteros", "preparador_fisico", "analista"];
  const antes = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return rma.presupuestoFichajes as number;
  });
  for (const rol of roles) {
    await expect(page.locator(`.staff-rol[data-rol="${rol}"]`)).toBeVisible();
    const boton = page.locator(`.staff-contratar[data-rol="${rol}"]`);
    await expect(boton).toBeEnabled();
    await boton.click();
    await expect(
      page.locator(`.staff-rol[data-rol="${rol}"] .staff-nivel`),
    ).toContainText("Nivel 1/3");
  }
  const tras = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return { presupuesto: rma.presupuestoFichajes as number, staff: datos.season.staff };
  });
  expect(tras.staff).toEqual({
    cuerpoMedico: 1,
    entrenadorPorteros: 1,
    preparadorFisico: 1,
    analista: 1,
  });
  // Costes 2 + 2 + 2 + 2 = 8 M€.
  expect(antes - tras.presupuesto).toBeCloseTo(8, 5);

  await recargarYContinuar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  for (const rol of roles) {
    await expect(
      page.locator(`.staff-rol[data-rol="${rol}"] .staff-nivel`),
    ).toContainText("Nivel 1/3");
  }
  await page.locator('.nav-button[data-vista="panel"]').click();
  await expect(page.locator(".rival-probabilidad")).toContainText(
    /Probabilidad estimada de victoria: \d+ %/,
  );
  expect(errores).toEqual([]);
});
