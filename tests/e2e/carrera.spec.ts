import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function empezarPartida(page: Page, indiceEquipo = 6): Promise<void> {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator(".equipo-row").nth(indiceEquipo).click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

test("Bloque A: carrera, directiva, vestuario, prensa, despido y salón de la fama", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await empezarPartida(page);
  // La partida nueva se guarda en v5 con los campos de carrera.
  const inicial = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v7") ?? "{}"),
  );
  expect(inicial.version).toBe(7);
  expect(typeof inicial.season.objetivos?.posicion).toBe("number");
  expect(inicial.season.aficion).toBe(65);

  // Simular una jornada: aparece el aviso de rueda de prensa en el panel.
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  await expect(page.locator(".panel-prensa")).toBeVisible();
  await page.getByRole("button", { name: "Atender rueda de prensa" }).click();
  await expect(
    page.getByRole("heading", { name: "Carrera y directiva" }),
  ).toBeVisible();

  // Objetivos: tres barras de progreso y medidor de confianza.
  await expect(page.locator("#carrera-objetivos .carrera-objetivo")).toHaveCount(3);
  await expect(page.locator(".medidor-confianza")).toContainText("/100");
  await expect(page.locator(".medidor-barra")).toHaveAttribute("role", "progressbar");
  const ahora = await page.locator(".medidor-barra").getAttribute("aria-valuenow");
  expect(Number(ahora)).toBeGreaterThanOrEqual(0);

  // Vestuario: burbujas por grupo, capitanes y detalle al tocar.
  const burbujas = page.locator(".burbuja-grupo");
  expect(await burbujas.count()).toBeGreaterThanOrEqual(3);
  await expect(page.locator("#carrera-vestuario")).toContainText("Capitán:");
  await burbujas.first().click();
  await expect(page.locator(".vestuario-detalle")).not.toContainText(
    "Toca un grupo",
  );
  await expect(page.locator(".vestuario-detalle")).toContainText(":");
  await expect(page.locator(".conflictos-vestuario, .estado-vacio.con-icono").first()).toBeVisible();

  // Rueda de prensa tipo chat con consecuencias visibles.
  await expect(page.locator(".chat-prensa")).toBeVisible();
  await expect(page.locator(".opcion-prensa")).toHaveCount(3);
  await expect(page.locator(".prensa-consecuencia").first()).toContainText("moral");
  const antes = await page.evaluate(() => {
    const datos = JSON.parse(
      localStorage.getItem("laliga-simulator-save-v7") ?? "{}",
    );
    return {
      confianza: datos.season.confianzaDirectiva as number,
      moral: datos.season.moral as number,
      aficion: datos.season.aficion as number,
    };
  });
  await page.locator(".opcion-prensa").first().click();
  await expect(page.locator(".mensaje")).toContainText("Respuesta dada");
  await expect(page.locator(".chat-prensa")).toHaveCount(0);
  const despues = await page.evaluate(() => {
    const datos = JSON.parse(
      localStorage.getItem("laliga-simulator-save-v7") ?? "{}",
    );
    return {
      confianza: datos.season.confianzaDirectiva as number,
      aficion: datos.season.aficion as number,
      prensa: datos.season.prensa,
      noticias: (datos.season.noticias as Array<{ titulo: string }>).some(
        (n) => n.titulo === "Rueda de prensa",
      ),
    };
  });
  expect(despues.prensa).toBeNull();
  expect(despues.noticias).toBe(true);
  expect(despues.confianza).not.toBe(antes.confianza);
  expect(typeof despues.aficion).toBe("number");

  // Salón de la fama: estados vacíos con SVG.
  await expect(
    page.getByRole("heading", { name: "Historial y salón de la fama" }),
  ).toBeVisible();
  await expect(page.locator("#carrera-salon")).toContainText(
    "Todavía no has terminado",
  );
  await expect(page.locator("#carrera-salon svg").first()).toBeVisible();

  // Acceso desde Más y persistencia tras recargar.
  await page.locator('.nav-button[data-vista="mas"]').click();
  await expect(page.getByRole("heading", { name: "Carrera y directiva" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.getByRole("button", { name: "Abrir carrera y directiva" }).click();
  await expect(page.locator("#carrera-objetivos")).toBeVisible();

  // Inglés: títulos y textos nuevos traducidos.
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.locator("#ajuste-idioma").selectOption("en");
  await page.getByRole("button", { name: "Open career and board" }).click();
  await expect(
    page.getByRole("heading", { name: "Career and board" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Board objectives" }),
  ).toBeVisible();
  await expect(page.locator(".medidor-confianza")).toContainText(
    "Board confidence",
  );
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.locator("#ajuste-idioma").selectOption("es");

  // Despido: con la confianza al mínimo, la directiva destituye y oferta clubes.
  await page.evaluate(() => {
    const clave = "laliga-simulator-save-v7";
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    datos.season.confianzaDirectiva = 5;
    localStorage.setItem(clave, JSON.stringify(datos));
  });
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  await expect(page.locator(".panel-despido")).toBeVisible();
  await page.getByRole("button", { name: "Ver ofertas de clubes" }).click();
  await expect(page.locator(".carrera-despido")).toBeVisible();
  expect(await page.locator(".carrera-oferta").count()).toBeGreaterThanOrEqual(1);
  const clubAntes = await page.locator("#cabecera-equipo").innerText();
  await page.locator(".carrera-oferta button").first().click();
  await expect(page.locator(".mensaje")).toContainText("Has aceptado la oferta");
  await expect(page.locator(".carrera-despido")).toHaveCount(0);
  await expect(page.locator("#cabecera-equipo")).not.toHaveText(clubAntes);

  expect(errores).toEqual([]);
});
