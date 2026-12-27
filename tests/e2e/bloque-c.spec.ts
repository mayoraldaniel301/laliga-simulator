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
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return { presupuesto: rma.presupuestoFichajes, version: datos.version };
  });
  expect(antes.version).toBe(7);
  const botonMedico = page.locator('.staff-contratar[data-rol="cuerpo_medico"]');
  await expect(botonMedico).toContainText("Contratar (2 M€)");
  await botonMedico.click();
  await expect(page.locator(".mensaje")).toContainText("Cuerpo técnico actualizado");
  await expect(page.locator('.staff-rol[data-rol="cuerpo_medico"] .staff-nivel')).toContainText(
    "Nivel 1/3",
  );
  const despues = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}");
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      presupuesto: rma.presupuestoFichajes,
      staff: datos.season.staff,
      version: datos.version,
    };
  });
  expect(despues.version).toBe(7);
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
    const clave = "laliga-simulator-save-v7";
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
    const clave = "laliga-simulator-save-v7";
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
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(migrado.version).toBe(7);
  expect(migrado.season.staff.cuerpoMedico).toBe(1);
  expect(migrado.season.lesiones).toEqual([]);
  expect(migrado.season.entrenamientos).toEqual({});
});
