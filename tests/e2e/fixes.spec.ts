import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

async function empezarPartida(page: Page, indiceEquipo = 6): Promise<void> {
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator(".equipo-row").nth(indiceEquipo).click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
}

test("límites pendientes: arrastre táctil del campo y PNG según el tema", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".campo")).toBeVisible();

  // Arrastre táctil: eventos pointer con pointerType "touch" entre dos
  // cartas de la misma línea (DEL).
  const resultado = await page.evaluate(() => {
    const linea = document.querySelector<HTMLElement>(
      '.campo-linea[data-posicion="DEL"]',
    );
    if (!linea) return null;
    linea.scrollIntoView({ block: "center" });
    const cartas = linea.querySelectorAll<HTMLElement>(".carta-campo");
    if (cartas.length < 2) return null;
    const origen = cartas[0];
    const destino = cartas[1];
    const antes = [...cartas].map((c) => c.dataset.jugadorId);
    const r = destino.getBoundingClientRect();
    const base = { pointerId: 77, pointerType: "touch", bubbles: true, cancelable: true };
    origen.dispatchEvent(
      new PointerEvent("pointerdown", {
        ...base,
        clientX: r.left + 2,
        clientY: r.top + 2,
      }),
    );
    origen.dispatchEvent(
      new PointerEvent("pointermove", {
        ...base,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
      }),
    );
    origen.dispatchEvent(
      new PointerEvent("pointerup", {
        ...base,
        clientX: r.left + r.width / 2,
        clientY: r.top + r.height / 2,
      }),
    );
    const despues = [...linea.querySelectorAll<HTMLElement>(".carta-campo")].map(
      (c) => c.dataset.jugadorId,
    );
    const equipoId = document
      .querySelector<HTMLElement>(".campo")!
      .closest(".tarjeta")
      ?.querySelector<HTMLElement>(".camiseta-plantilla");
    void equipoId;
    return { antes, despues };
  });
  expect(resultado).not.toBeNull();
  expect(resultado!.antes.length).toBeGreaterThanOrEqual(2);
  expect(resultado!.despues[0]).not.toBe(resultado!.antes[0]);
  // El nuevo orden queda guardado en el navegador.
  const guardado = await page.evaluate(() => {
    const claves = Object.keys(localStorage).filter((k) =>
      k.startsWith("laliga-simulator-campo:"),
    );
    const clave = claves.find((k) => k.endsWith(":DEL"));
    return clave ? (JSON.parse(localStorage.getItem(clave) ?? "[]") as string[]) : [];
  });
  expect(guardado.length).toBeGreaterThanOrEqual(2);
  expect(guardado[0]).toBe(resultado!.despues[0]);

  // PNG según el tema: se captura el píxel de fondo del canvas al descargar.
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await page.locator("#mercado-precio-max").fill("5");
  await page.locator("#mercado-precio-max").press("Tab");
  const fichar = page.locator("button.boton-fichar:not([disabled])").first();
  await expect(fichar).toBeVisible();
  await fichar.click();
  await expect(page.locator(".mensaje")).toContainText("Fichaje completado");

  await page.evaluate(() => {
    const clave = "laliga-simulator-save-v7";
    const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
    void datos;
    const original = HTMLCanvasElement.prototype.toBlob;
    (window as unknown as { __fondoPng: number[] | null }).__fondoPng = null;
    HTMLCanvasElement.prototype.toBlob = function (
      this: HTMLCanvasElement,
      callback: BlobCallback,
      ...rest: unknown[]
    ) {
      const ctx = this.getContext("2d");
      if (ctx) {
        (window as unknown as { __fondoPng: number[] | null }).__fondoPng = [
          ...ctx.getImageData(5, 600, 1, 1).data,
        ];
      }
      return (original as (...args: unknown[]) => void).call(
        this,
        callback,
        ...rest,
      );
    } as typeof HTMLCanvasElement.prototype.toBlob;
  });

  // Tema oscuro: fondo #070b16.
  let descarga = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar ficha del fichaje (PNG)" })
    .click();
  await descarga;
  const oscuro = await page.evaluate(
    () => (window as unknown as { __fondoPng: number[] }).__fondoPng,
  );
  expect(oscuro[0]).toBeLessThan(30);
  expect(oscuro[2]).toBeLessThan(40);

  // Tema claro: fondo #f2f5ec.
  await page.locator("#tema-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
  descarga = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar ficha del fichaje (PNG)" })
    .click();
  await descarga;
  const claro = await page.evaluate(
    () => (window as unknown as { __fondoPng: number[] }).__fondoPng,
  );
  expect(claro[0]).toBeGreaterThan(220);
  expect(claro[1]).toBeGreaterThan(230);

  expect(errores).toEqual([]);
});
