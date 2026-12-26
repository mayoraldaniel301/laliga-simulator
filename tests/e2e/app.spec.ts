import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function empezarPartida(page: Page, indiceEquipo = 6): Promise<void> {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator(".equipo-row").nth(indiceEquipo).click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

test("flujo completo: elegir equipo, fichar, simular temporada y empezar otra", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezarPartida(page);

  // Plantilla y ficha de jugador.
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".campo")).toBeVisible();
  await page.locator(".plantilla-nombre").first().click();
  await expect(page.locator(".ficha-carta")).toBeVisible();
  await page.getByRole("button", { name: "Volver a la plantilla" }).click();

  // Mercado: filtro en vivo y fichaje asequible.
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.locator(".mercado-item").first()).toBeVisible();
  await page.locator("#mercado-precio-max").fill("3");
  await page.locator("#mercado-precio-max").press("Enter");
  await page.locator("#mercado-precio-max").blur();
  const antes = await page.locator(".mercado-item").count();
  expect(antes).toBeGreaterThan(0);
  await page.locator("#mercado-texto").fill("a");
  const despues = await page.locator(".mercado-item").count();
  expect(despues).toBeGreaterThan(0);
  await page.locator("#mercado-texto").fill("");
  await page.getByRole("button", { name: "Fichar" }).first().click();
  await expect(page.locator(".mensaje")).toContainText("Fichaje completado");

  // Tabla, calendario e historial.
  await page.locator('.nav-button[data-vista="tabla"]').click();
  await expect(page.locator("table tbody tr")).toHaveCount(20);
  await page.locator('.nav-button[data-vista="calendario"]').click();
  await expect(page.locator(".jornada-calendario")).toHaveCount(38);
  await page.locator('.nav-button[data-vista="historial"]').click();
  await expect(page.locator("h2")).toHaveText("Historial");

  // Simular una jornada: resultado en directo.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();

  // Simular el resto de la temporada con el Web Worker.
  await page
    .getByRole("button", { name: "Simular temporada al instante" })
    .click();
  await expect(page.locator(".fin-posicion")).toBeVisible();
  await expect(page.locator(".fin-posicion strong")).toContainText(/^\d+$/);

  // Empezar la temporada siguiente.
  await page.getByRole("button", { name: "Empezar nueva temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator("#cabecera-jornada")).toContainText("Jornada 1");

  expect(errores).toEqual([]);
});

test("cabecera, manifiesto PWA y enlace de salto", async ({ page }) => {
  await empezarPartida(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "manifest.webmanifest",
  );
  const manifiesto = await page.evaluate(async () => {
    const enlace = document.querySelector<HTMLLinkElement>(
      'link[rel="manifest"]',
    );
    const respuesta = await fetch(enlace?.href ?? "");
    return (await respuesta.json()) as {
      name: string;
      display: string;
      icons: unknown[];
    };
  });
  expect(manifiesto.name).toContain("LaLiga");
  expect(manifiesto.display).toBe("standalone");
  expect(manifiesto.icons.length).toBeGreaterThanOrEqual(3);

  // El service worker se registra en producción.
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const registros = await navigator.serviceWorker.getRegistrations();
          return registros.some((r) => Boolean(r.active));
        }),
      { timeout: 15_000 },
    )
    .toBe(true);

  // Enlace de salto: primer tabulador lleva el foco al enlace.
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.keyboard.press("Tab");
  await expect(page.locator(".saltar")).toBeFocused();
});

test("sin desbordamiento horizontal a 390, 768 y 1440 px", async ({ page }) => {
  for (const ancho of [390, 768, 1440]) {
    await page.setViewportSize({ width: ancho, height: 900 });
    await empezarPartida(page);
    for (const vista of [
      "panel",
      "plantilla",
      "mercado",
      "tabla",
      "calendario",
      "historial",
    ]) {
      await page.locator(`.nav-button[data-vista="${vista}"]`).click();
      await page.waitForTimeout(50);
      const desborda = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(desborda, `${ancho}px en ${vista}`).toBe(false);
    }
    await page.locator('.nav-button[data-vista="panel"]').click();
    await page.locator("#simular-cabecera").click();
    await expect(page.locator(".vs-split")).toBeVisible();
    const desbordaPartido = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(desbordaPartido, `${ancho}px en partido`).toBe(false);
  }
});

test("la app carga sin conexión tras la primera visita", async ({
  page,
  context,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect
    .poll(
      async () =>
        page.evaluate(async () => {
          const registros = await navigator.serviceWorker.getRegistrations();
          return registros.some((r) => Boolean(r.active));
        }),
      { timeout: 15_000 },
    )
    .toBe(true);
  // Una segunda carga deja los recursos con hash en la caché del SW.
  await page.reload({ waitUntil: "networkidle" });
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator(".equipo-row").first()).toBeVisible({
    timeout: 15_000,
  });
  await context.setOffline(false);
});

test("el guardado sobrevive a recargar la página", async ({ page }) => {
  await empezarPartida(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.reload();
  await expect(page.locator(".partida-guardada")).toBeVisible();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator("#cabecera-jornada")).toContainText("Jornada 2");
});
