import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function empezar(page: Page, equipoId = "rma"): Promise<void> {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator(`.equipo-row[data-equipo-id="${equipoId}"]`).click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

test("B5: informe del rival, plan de partido y guardado v6", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);

  const informe = page.locator(".informe-rival");
  await expect(informe).toBeVisible();
  await expect(informe.locator(".rival-linea")).toHaveCount(4);
  await expect(informe.locator(".rival-forma-fila")).toHaveCount(2);
  await expect(informe.locator(".rival-debilidades li").first()).toBeVisible();
  await expect(informe.locator(".plan-opcion")).toHaveCount(5);

  // Alineación probable desplegable.
  await informe.locator(".rival-alineacion summary").click();
  await expect(informe.locator(".rival-alineacion li")).toHaveCount(11);

  // Elegir plan y comprobar persistencia en guardado v6.
  const presionar = page.locator('.plan-opcion[data-plan="presionar"]');
  await presionar.click();
  await expect(presionar).toHaveAttribute("aria-pressed", "true");
  await expect(presionar).toHaveClass(/activa/);
  await expect(page.locator(".mensaje")).toContainText("Plan del partido guardado");
  const guardado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(guardado.version).toBe(7);
  expect(guardado.season.planPartido).toBe("presionar");
  expect(guardado.season.planJornada).toBe(1);

  // Se mantiene tras recargar.
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator('.plan-opcion[data-plan="presionar"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // Tras jugar la jornada, el plan no se hereda a la siguiente.
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  // Cierra la rueda de prensa si aparece para volver al panel con el próximo rival.
  const prensa = page.getByRole("button", { name: "Atender rueda de prensa" });
  if (await prensa.count()) {
    await prensa.click();
    await page.waitForSelector("#carrera-objetivos");
    await page.locator('.nav-button[data-vista="panel"]').click();
  }
  await expect(page.locator('.plan-opcion[data-plan="equilibrado"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator(".rival-forma-chip").first()).toBeVisible();

  expect(errores).toEqual([]);
});

test("B6: pizarra avanzada con sliders, órdenes y persistencia", async ({ page }) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  const pizarra = page.locator(".pizarra");
  await expect(pizarra).toBeVisible();
  await expect(pizarra.locator('input[type="range"]')).toHaveCount(4);

  // Slider de presión a 100.
  await pizarra.locator("#pizarra-presion").evaluate((el) => {
    const input = el as HTMLInputElement;
    input.value = "100";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect(pizarra.locator('.pizarra-control:has(#pizarra-presion) output')).toHaveText("100");
  let guardado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(guardado.season.pizarra.presion).toBe(100);
  expect(guardado.season.pizarra.anchura).toBe(50);

  // Orden individual para el primer jugador.
  await pizarra.locator("summary").click();
  const select = pizarra.locator(".pizarra-jugador select").first();
  const idJugador = await select.getAttribute("data-jugador-id");
  await select.selectOption("atacar");
  guardado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(guardado.season.pizarra.ordenes[idJugador as string]).toBe("atacar");

  // Persiste tras recargar.
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".pizarra #pizarra-presion")).toHaveValue("100");
  await page.locator(".pizarra summary").click();
  await expect(
    page.locator(`.pizarra-jugador select[data-jugador-id="${idJugador}"]`),
  ).toHaveValue("atacar");

  // Volver a valores neutros.
  await page.getByRole("button", { name: "Volver a valores neutros" }).click();
  await expect(page.locator(".pizarra #pizarra-presion")).toHaveValue("50");
  await expect(
    page.locator(`.pizarra-jugador select[data-jugador-id="${idJugador}"]`),
  ).toHaveValue("equilibrado");
  guardado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(guardado.season.pizarra.presion).toBe(50);
  expect(Object.keys(guardado.season.pizarra.ordenes)).toHaveLength(0);

  expect(errores).toEqual([]);
});

test("B7: panel de cambios y ajustes en directo recalcula el resto", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();

  await page.getByRole("button", { name: "Abrir cambios y ajustes" }).click();
  const panel = page.locator(".panel-directo");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".panel-directo-energia li").first()).toBeVisible();
  await expect(panel.locator(".panel-directo-barra").first()).toHaveAttribute(
    "aria-label",
    /Energía \d+ %, forma \d+/,
  );

  // Cambio: sale un titular y entra un suplente disponible.
  const sale = panel.locator("#directo-sale");
  const entra = panel.locator("#directo-entra");
  await sale.selectOption({ index: 1 });
  const primeraEntra = await entra.locator("option:not([disabled])").nth(1).getAttribute("value");
  await entra.selectOption(primeraEntra as string);
  await panel.locator('.opcion[data-ajuste="ofensivo"]').click();
  await expect(panel.locator('.opcion[data-ajuste="ofensivo"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const nombreSale = ((await sale.locator("option:checked").textContent()) ?? "").split(" · ")[0];
  await page.getByRole("button", { name: "Aplicar cambio" }).click();
  await expect(page.locator(".panel-directo")).toHaveCount(0);

  // La narración y el guardado reflejan el cambio y el ajuste.
  await expect(page.locator(".narracion")).toContainText("Cambio en Real Madrid");
  await expect(page.locator(".narracion")).toContainText(
    "Ajuste táctico: planteamiento ofensivo.",
  );
  const guardado = await page.evaluate(() => {
    const datos = JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}");
    const r = [...datos.season.resultados]
      .reverse()
      .find((x: { localId: string; visitanteId: string }) =>
        [x.localId, x.visitanteId].includes("rma"),
      );
    const local = datos.season.equipos.find((e: { id: string }) => e.id === r.localId);
    const visitante = datos.season.equipos.find((e: { id: string }) => e.id === r.visitanteId);
    return {
      narracion: r.resultado.narracion as Array<{ texto: string; minuto: number }>,
      golesLocal: r.resultado.golesLocal,
      golesVisitante: r.resultado.golesVisitante,
      eventosLocal: (r.resultado.eventos as Array<{ equipo: string }>).filter(
        (e) => e.equipo === local.nombre,
      ).length,
      eventosVisitante: (r.resultado.eventos as Array<{ equipo: string }>).filter(
        (e) => e.equipo === visitante.nombre,
      ).length,
      version: datos.version,
    };
  });
  expect(guardado.version).toBe(7);
  expect(guardado.golesLocal).toBe(guardado.eventosLocal);
  expect(guardado.golesVisitante).toBe(guardado.eventosVisitante);
  expect(
    guardado.narracion.some(
      (e) => e.texto.includes("Cambio en Real Madrid") && e.texto.includes(nombreSale ?? ""),
    ),
  ).toBe(true);
  expect(guardado.narracion.every((e) => e.minuto <= 90)).toBe(true);

  // El directo sigue y termina con "Saltar al final".
  await page.getByRole("button", { name: "Saltar al final" }).click();
  await expect(page.locator(".directo-marcador")).toContainText(/90'/);

  expect(errores).toEqual([]);
});

test("B8: repetición 2D de goles y ocasiones con control de velocidad y reduced-motion", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Saltar al final" }).click();

  const replay = page.locator(".replay-2d");
  await expect(replay).toBeVisible();
  const momentos = replay.locator(".replay-momento");
  await expect(momentos.first()).toBeVisible();
  await expect(replay.locator("svg.replay-campo")).toBeVisible();
  await expect(replay.locator(".replay-jugador")).toHaveCount(22);
  await expect(replay.locator(".replay-marcador")).toContainText(/ - /);
  await expect(replay.locator(".replay-info")).toContainText(/'/);
  await expect(momentos.first()).toHaveAttribute("aria-pressed", "true");

  // Cambiar de momento actualiza jugadores, trayectoria y marcador.
  if ((await momentos.count()) > 1) {
    await momentos.nth(1).click();
    await expect(momentos.nth(1)).toHaveAttribute("aria-pressed", "true");
    await expect(momentos.first()).toHaveAttribute("aria-pressed", "false");
  }
  await expect(replay.locator(".replay-jugador")).toHaveCount(22);

  // Reproducción a 2x: el balón se mueve y vuelve a "Reproducir".
  await replay.locator('.chip[data-vel="2"]').click();
  await replay.getByRole("button", { name: "Reproducir" }).click();
  await expect(replay.getByRole("button", { name: "Pausar" })).toBeVisible();
  const pos0 = await replay.locator(".replay-balon").evaluate((el) => `${el.getAttribute("cx")},${el.getAttribute("cy")}`);
  await page.waitForTimeout(260);
  const pos1 = await replay.locator(".replay-balon").evaluate((el) => `${el.getAttribute("cx")},${el.getAttribute("cy")}`);
  expect(pos1).not.toBe(pos0);
  await expect(replay.getByRole("button", { name: "Reproducir" })).toBeVisible({ timeout: 4000 });

  // Pausar durante la reproducción.
  await replay.getByRole("button", { name: "Reproducir" }).click();
  await expect(replay.getByRole("button", { name: "Pausar" })).toBeVisible();
  await replay.getByRole("button", { name: "Pausar" }).click();
  await expect(replay.getByRole("button", { name: "Reproducir" })).toBeVisible();

  // Con prefers-reduced-motion no se anima: el balón queda al final.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await momentos.first().click();
  const estado = await replay.locator(".replay-lienzo").evaluate((lienzo) => {
    const balon = lienzo.querySelector(".replay-balon");
    const puntos = (lienzo.querySelector(".replay-trayectoria")?.getAttribute("points") ?? "")
      .trim()
      .split(/\s+/);
    const ultimo = puntos[puntos.length - 1] ?? "";
    return {
      balon: `${Number(balon?.getAttribute("cx")).toFixed(2)},${Number(balon?.getAttribute("cy")).toFixed(2)}`,
      ultimo: ultimo
        .split(",")
        .map((n) => Number(n).toFixed(2))
        .join(","),
    };
  });
  expect(estado.balon).toBe(estado.ultimo);
  await expect(replay.getByRole("button", { name: "Reproducir" })).toBeVisible();

  expect(errores).toEqual([]);
});

test("B8: estado vacío de la repetición 2D y botón Ver último partido", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezar(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  const verUltimo = page.getByRole("button", { name: "Ver último partido" });
  await expect(verUltimo).toBeVisible();
  await verUltimo.click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await expect(page.locator(".replay-2d .replay-momento").first()).toBeVisible();

  // Guarda un último partido sin goles, ocasiones ni penaltis en la narración.
  await page.evaluate(() => {
    const clave = "laliga-simulator-save-v7";
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    const r = [...datos.season.resultados]
      .reverse()
      .find((x: { localId: string; visitanteId: string }) =>
        [x.localId, x.visitanteId].includes("rma"),
      );
    const equipoLocal = datos.season.equipos.find(
      (e: { id: string }) => e.id === r.localId,
    );
    r.resultado.golesLocal = 0;
    r.resultado.golesVisitante = 0;
    r.resultado.eventos = [];
    r.resultado.narracion = [
      {
        minuto: 60,
        tipo: "cambio",
        equipo: equipoLocal.nombre,
        texto: "Cambio sin ocasiones de prueba.",
        jugadorId: "",
      },
    ];
    localStorage.setItem(clave, JSON.stringify(datos));
  });
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.getByRole("button", { name: "Ver último partido" }).click();
  await expect(page.locator(".vs-split")).toBeVisible();
  const replay = page.locator(".replay-2d");
  await expect(replay).toBeVisible();
  await expect(replay.locator(".replay-campo")).toHaveCount(0);
  await expect(replay.locator(".replay-momento")).toHaveCount(0);
  await expect(replay.locator(".estado-vacio")).toHaveText(
    "No hay ocasiones clave para repetir en este partido.",
  );

  expect(errores).toEqual([]);
});

test("B5: guardado v5 se migra a v6 con plan neutro", async ({ page }) => {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  // Copia el guardado actual como si fuese v5 (sin campos del Bloque B).
  const v5 = await page.evaluate(() => {
    const bruto = JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}");
    bruto.version = 5;
    delete bruto.season.planPartido;
    delete bruto.season.planJornada;
    localStorage.setItem("laliga-simulator-save-v5", JSON.stringify(bruto));
    localStorage.removeItem("laliga-simulator-save-v7");
    return bruto;
  });
  expect(v5.version).toBe(5);
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator(".informe-rival")).toBeVisible();
  await expect(page.locator('.plan-opcion[data-plan="equilibrado"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  // La migración se escribe en v6 al guardar (elegir el plan activo).
  await page.locator('.plan-opcion[data-plan="equilibrado"]').click();
  const migrado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(migrado.version).toBe(7);
  expect(migrado.season.planPartido).toBe("equilibrado");
  expect(migrado.season.planJornada).toBe(1);
});
