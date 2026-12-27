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

test("tácticas: cambiar formación y estilo se refleja en la plantilla", async ({
  page,
}) => {
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.getByRole("heading", { name: "Táctica" })).toBeVisible();
  await page.getByRole("button", { name: /3-5-2/ }).click();
  await expect(page.locator(".campo-wrap h3")).toContainText("3-5-2");
  await page.getByRole("button", { name: /Presión alta/ }).click();
  await expect(page.locator(".mensaje")).toContainText("presion");
  // La táctica queda guardada al recargar.
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".campo-wrap h3")).toContainText("3-5-2");
});

test("partido en directo: narración, velocidad y saltar", async ({ page }) => {
  await empezarPartida(page);
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".directo")).toBeVisible();
  await expect(page.locator(".directo-marcador")).toContainText("'");
  await page.getByRole("button", { name: "4x" }).click();
  await page.getByRole("button", { name: "Saltar al final" }).click();
  const eventos = await page.locator(".narracion li").count();
  expect(eventos).toBeGreaterThan(2);
  await expect(page.locator(".directo-marcador")).toContainText(/9[0-9]'/);
});

test("eventos: decisión en la jornada 6 con consecuencia real", async ({
  page,
}) => {
  await empezarPartida(page);
  for (let i = 0; i < 6; i++) {
    await page.locator("#simular-cabecera").click();
    if (await page.locator(".vs-split").count()) {
      await page.getByRole("button", { name: "Ver panel" }).click();
    }
  }
  await expect(page.locator(".decision")).toBeVisible();
  await page.locator(".decision .opcion").first().click();
  await expect(page.locator(".decision")).toHaveCount(0);
  await expect(page.locator(".lista-noticias")).toContainText(
    "Consecuencia de tu decisión",
  );
});

test("Más: competiciones, palmarés, comparador, reto diario e idioma", async ({
  page,
}) => {
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="mas"]').click();
  await expect(page.getByRole("heading", { name: "Competiciones" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Palmarés y logros" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Comparador de jugadores" }),
  ).toBeVisible();
  // Comparador: dos selects con jugadores.
  await expect(page.locator("#comparar-a option")).not.toHaveCount(0);
  await expect(page.locator("#comparar-a")).toHaveValue(/.+/);
  // Idioma: inglés y vuelta a español.
  await page.locator("#ajuste-idioma").selectOption("en");
  await expect(page.locator('.nav-button[data-vista="panel"] span')).toHaveText(
    "Home",
  );
  await page.locator("#ajuste-idioma").selectOption("es");
  await expect(page.locator('.nav-button[data-vista="panel"] span')).toHaveText(
    "Panel",
  );
  // Reto diario: empieza con la semilla del día.
  await page.getByRole("button", { name: "Empezar reto diario" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.getByRole("button", { name: "Simular temporada al instante" }).click();
  await expect(page.locator(".fin-posicion")).toBeVisible();
  await page.locator('.nav-button[data-vista="mas"]').click();
  await expect(page.locator(".tarjeta", { hasText: "Ranking local" })).toContainText(
    "pts",
  );
});

test("una partida antigua (versión 1) sigue cargando tras migrar", async ({
  page,
}) => {
  await empezarPartida(page);
  await page.evaluate(() => {
    const nueva = localStorage.getItem("laliga-simulator-save-v8");
    if (!nueva) throw new Error("sin guardado");
    const datos = JSON.parse(nueva);
    datos.version = 1;
    delete datos.idioma;
    delete datos.season.moral;
    delete datos.season.noticias;
    delete datos.season.tacticas;
    delete datos.season.cantera;
    delete datos.season.cesiones;
    delete datos.season.ojeos;
    delete datos.season.idioma;
    delete datos.season.ofertas;
    delete datos.season.supercopa;
    delete datos.season.segunda;
    delete datos.season.premios;
    for (const equipo of datos.season.equipos) {
      delete equipo.formacion;
      delete equipo.estilo;
      delete equipo.estadio;
      delete equipo.aforo;
      delete equipo.patrocinador;
      for (const jugador of equipo.jugadores) {
        delete jugador.nacionalidad;
        delete jugador.dorsal;
        delete jugador.clausulaRescision;
      }
    }
    localStorage.removeItem("laliga-simulator-save-v8");
    localStorage.setItem("laliga-simulator-save-v1", JSON.stringify(datos));
  });
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".campo-wrap h3")).toContainText("4-3-3");
});

test("cantera: subir un canterano y ceder un jugador", async ({ page }) => {
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.getByRole("heading", { name: "Cantera" })).toBeVisible();
  const canteranosAntes = await page.locator(".cantera-row").count();
  expect(canteranosAntes).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: /^Subir al primer equipo · / })
    .first()
    .click();
  await expect(page.locator(".mensaje")).toContainText("canterano");
  await expect(page.locator(".cantera-row")).toHaveCount(canteranosAntes - 1);

  // Abrir la ficha del último jugador y cederlo.
  await page.locator(".plantilla-nombre").last().click();
  await page.getByRole("button", { name: "Ceder hasta final de temporada" }).click();
  await expect(page.locator(".mensaje")).toContainText("cedido");
  await expect(page.getByRole("heading", { name: "Cedidos" })).toBeVisible();

  // La cesión y la cantera sobreviven a recargar la página.
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.getByRole("heading", { name: "Cedidos" })).toBeVisible();
  await expect(page.locator(".cantera-row")).toHaveCount(canteranosAntes - 1);
});

test("ojeadores: informe con filtros, coste y fichaje de candidato", async ({
  page,
}) => {
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.getByRole("heading", { name: "Ojeadores" })).toBeVisible();
  await page.locator("#ojeo-posicion").selectOption("DEL");
  await page.locator("#ojeo-edad").selectOption("21");
  await page.locator("#ojeo-potencial").selectOption("75");
  await page.getByRole("button", { name: "Enviar ojeador (2 M€)" }).click();
  await expect(page.locator(".mensaje")).toContainText("Informe recibido");
  await expect(page.locator(".mensaje")).toContainText("acierto");
  const candidatos = page.getByRole("button", { name: /^Fichar \(/ });
  await expect(candidatos.first()).toBeVisible();
  const texto = await page
    .locator(".tarjeta", { hasText: "Ojeadores" })
    .locator(".cantera-row")
    .first()
    .innerText();
  expect(texto).toContain("DEL");
  await candidatos.first().click();
  await expect(page.locator(".mensaje")).toContainText("firma por");
  // El informe se consume y el jugador queda en la plantilla.
  await expect(page.locator(".plantilla-nombre")).toHaveCount(23);
});

test("renovaciones: oferta alta aceptada y oferta baja rechazada", async ({
  page,
}) => {
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await page.locator(".plantilla-nombre").first().click();
  await expect(page.getByRole("heading", { name: "Renovar contrato" })).toBeVisible();

  // Oferta baja: el jugador se niega.
  await page.locator("#renovar-salario").fill("0.1");
  await page.locator("#renovar-anos").selectOption("1");
  await page.getByRole("button", { name: "Ofrecer renovación" }).click();
  await expect(page.locator(".mensaje")).toContainText("rechazado");

  // Oferta alta: renueva con la duración elegida.
  await page.locator("#renovar-salario").fill("99");
  await page.locator("#renovar-anos").selectOption("4");
  await page.getByRole("button", { name: "Ofrecer renovación" }).click();
  await expect(page.locator(".mensaje")).toContainText("Renovación cerrada");
  await expect(page.locator(".jugador-extra").first()).toContainText("Contrato: 4 años");
  // Persiste al recargar.
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await page.locator(".plantilla-nombre").first().click();
  await expect(page.locator(".jugador-extra").first()).toContainText("Contrato: 4 años");
});

test("inglés: todas las pantallas traducidas y el idioma se guarda en la partida", async ({
  page,
}) => {
  await empezarPartida(page);
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.locator("#ajuste-idioma").selectOption("en");

  // Navegación y títulos de todas las pantallas en inglés.
  const nav = await page.locator(".nav-button span").allInnerTexts();
  expect(nav).toEqual(["Home", "Squad", "Market", "Table", "Fixtures", "History", "More"]);
  await expect(page.getByRole("heading", { name: "More", exact: true })).toBeVisible();
  await expect(page.locator(".club-hero")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Competitions" })).toBeVisible();
  await expect(page.getByText("Competitions", { exact: true })).toBeVisible();

  await page.locator('.nav-button[data-vista="panel"]').click();
  await expect(page.getByRole("heading", { name: "Board and finances" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Simulate season instantly/ })).toBeVisible();
  await expect(page.getByText("Next match", { exact: true }).first()).toBeVisible();

  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.getByRole("heading", { name: /Squad of/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tactics" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Academy" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Scouts" })).toBeVisible();

  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.getByRole("heading", { name: "Market" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous" })).toBeVisible();
  await expect(page.getByText("Transfer window open", { exact: true })).toBeVisible();

  await page.locator('.nav-button[data-vista="tabla"]').click();
  await expect(page.getByRole("heading", { name: "Table" })).toBeVisible();
  await expect(page.locator("th").first()).toHaveText("#");

  await page.locator('.nav-button[data-vista="calendario"]').click();
  await expect(page.getByRole("heading", { name: "Fixtures" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Matchday 1\b/ })).toBeVisible();

  await page.locator('.nav-button[data-vista="historial"]').click();
  await expect(page.getByRole("heading", { name: "History" })).toBeVisible();
  await expect(page.getByText(/You have not finished a season yet/)).toBeVisible();

  // Simular jornada en inglés: mensajes dinámicos y directo traducidos.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await page.locator("#simular-cabecera").click();
  await expect(page.getByRole("heading", { name: "Matchday result" })).toBeVisible();
  await expect(page.getByText("Live match · minute by minute")).toBeVisible();
  await page.getByRole("button", { name: "Skip to the end" }).click();
  await expect(page.getByRole("button", { name: "View home" })).toBeVisible();
  await page.getByRole("button", { name: "View home" }).click();
  await expect(page.getByRole("heading", { name: "Last simulation", exact: false })).toHaveCount(0);
  await expect(page.locator(".subtitulo")).toHaveCount(0);

  // El idioma queda guardado en la partida (versión 5).
  const guardado = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}"),
  );
  expect(guardado.version).toBe(8);
  expect(guardado.idioma).toBe("en");

  await page.reload();
  await expect(page.getByRole("button", { name: "Continue game" })).toBeVisible();
  await page.getByRole("button", { name: "Continue game" }).click();
  await expect(page.locator('.nav-button[data-vista="plantilla"] span')).toHaveText("Squad");

  // Volver a español también se guarda.
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.locator("#ajuste-idioma").selectOption("es");
  await expect(page.locator('.nav-button[data-vista="panel"] span')).toHaveText("Panel");
  const guardadoEs = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("laliga-simulator-save-v8") ?? "{}"),
  );
  expect(guardadoEs.idioma).toBe("es");
});

test("producto: camisetas SVG, datos externos y ficha PNG de fichaje", async ({
  page,
}) => {
  const peticionDatos = page.waitForResponse((r) =>
    r.url().includes("/data/teams.json"),
  );
  await empezarPartida(page);
  expect((await peticionDatos).ok()).toBe(true);

  // Camiseta SVG visible en el panel y en la plantilla.
  await expect(page.locator(".club-hero .camiseta-local svg")).toBeVisible();
  await expect(page.locator(".club-hero .camiseta-visitante svg")).toBeVisible();
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".camiseta-plantilla svg")).toBeVisible();

  // Fichar al primer jugador asequible y descargar la ficha PNG.
  await page.locator('.nav-button[data-vista="mercado"]').click();
  // Filtrar por precio bajo para encontrar un fichaje asequible.
  await page.locator("#mercado-precio-max").fill("5");
  await page.locator("#mercado-precio-max").press("Tab");
  const fichar = page.locator("button.boton-fichar:not([disabled])").first();
  await expect(fichar).toBeVisible();
  await fichar.click();
  await expect(page.locator(".mensaje")).toContainText("Fichaje completado");
  await expect(page.getByRole("heading", { name: "Último fichaje" })).toBeVisible();
  const descarga = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Descargar ficha del fichaje (PNG)" })
    .click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/^fichaje-.*\.png$/);
  await archivo.saveAs("docs/auditoria/ficha-fichaje.png");

  // En inglés también se traduce la tarjeta del fichaje.
  await page.locator('.nav-button[data-vista="mas"]').click();
  await page.locator("#ajuste-idioma").selectOption("en");
  await page.locator('.nav-button[data-vista="mercado"]').click();
  await expect(page.getByRole("heading", { name: "Latest signing" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download signing card (PNG)" }),
  ).toBeVisible();
});

test("estética: escudos procedurales mejorados, camisetas local/visitante y escudos propios", async ({
  page,
}) => {
  // Con los escudos reales del Bloque G P2, el procedural solo se ve si la
  // imagen falla: primero desregistra el SW (su precache serviría el archivo
  // sin red) y aborta todas las peticiones de escudos.
  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.evaluate(async () => {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    const claves = await caches.keys();
    await Promise.all(claves.map((c) => caches.delete(c)));
  });
  await page.route("**/escudos/**", (route) => route.abort());
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await expect(page.locator(".equipo-row .escudo")).toHaveCount(20);

  // Formas variadas y detalles: al menos 3 formas distintas entre los 20.
  const formas = await page.evaluate(() =>
    Array.from(
      new Set(
        Array.from(document.querySelectorAll(".equipo-row .escudo svg")).map(
          (svg) => (svg as SVGElement).dataset.forma ?? "",
        ),
      ),
    ),
  );
  expect(formas.length).toBeGreaterThanOrEqual(3);
  // El escudo procedural usa el color secundario real del club.
  const bar = await page
    .locator('.equipo-row[data-equipo-id="bar"] .escudo svg')
    .innerHTML();
  expect(bar).toContain("#004D98");
  // Iniciales visibles.
  await expect(
    page.locator('.equipo-row[data-equipo-id="bar"] .escudo svg text'),
  ).toHaveText("BAR");

  // Sin red de escudos, todos quedan con el procedural (respaldo comprobado).
  await expect(
    page.locator('.equipo-row[data-equipo-id="bar"] .escudo svg'),
  ).toBeVisible();

  // Al volver la red, los 20 clubes usan su escudo real (Bloque G P2).
  await page.unroute("**/escudos/**");
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await expect(
    page.locator('.equipo-row[data-equipo-id="rma"] .escudo-propio img'),
  ).toHaveAttribute("src", /escudos\/rma\.svg$/);
  await expect(
    page.locator('.equipo-row[data-equipo-id="bar"] .escudo-propio img'),
  ).toHaveAttribute("src", /escudos\/bar\.svg$/);

  // Camisetas local y visitante con los colores reales del club.
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  const local = await page.locator(".club-hero .camiseta-local svg").innerHTML();
  expect(local).toContain("#FFFFFF");
  expect(local).toContain("#00529F");
  const visitante = await page
    .locator(".club-hero .camiseta-visitante svg")
    .innerHTML();
  expect(visitante).toContain("#111827");
  expect(visitante).toContain("#FEBE10");
});

test("Fase 4: ofertas recibidas, cláusula, premios, Supercopa y Segunda", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();

  // Insertar una oferta de la IA en la partida guardada y recargar.
  await page.evaluate(() => {
    const clave = "laliga-simulator-save-v8";
    const datos = JSON.parse(localStorage.getItem(clave) as string);
    const usuario = datos.season.equipos.find(
      (e: { id: string }) => e.id === "rma",
    );
    const minimos: Record<string, number> = { POR: 2, DEF: 6, MED: 6, DEL: 4 };
    const candidato = usuario.jugadores.find((j: { id: string; posicion: string }) => {
      const mismo = usuario.jugadores.filter(
        (x: { posicion: string }) => x.posicion === j.posicion,
      ).length;
      return mismo > minimos[j.posicion];
    });
    datos.season.ofertas = [
      {
        id: "of-test",
        jugadorId: candidato.id,
        jugadorNombre: candidato.nombre,
        equipoId: "bar",
        equipoNombre: "FC Barcelona",
        precio: 25,
        jornada: datos.season.jornadaActual,
      },
    ];
    datos.season.ofertasClave = 1;
    localStorage.setItem(clave, JSON.stringify(datos));
  });
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();

  // Alerta en el panel y gestión de la oferta desde el mercado.
  await expect(page.locator(".panel-ofertas")).toBeVisible();
  await page.getByRole("button", { name: "Ver ofertas en el mercado" }).click();
  await expect(page.locator(".ofertas-recibidas")).toBeVisible();
  await expect(page.locator(".ofertas-recibidas")).toContainText("FC Barcelona");
  const presupuestoAntes = await page.evaluate(() => {
    const datos = JSON.parse(
      localStorage.getItem("laliga-simulator-save-v8") as string,
    );
    return datos.season.equipos.find((e: { id: string }) => e.id === "rma")
      .presupuestoFichajes;
  });
  await page.locator(".boton-aceptar-oferta").click();
  await expect(page.locator(".mensaje")).toContainText("Has vendido");
  const presupuestoDespues = await page.evaluate(() => {
    const datos = JSON.parse(
      localStorage.getItem("laliga-simulator-save-v8") as string,
    );
    return datos.season.equipos.find((e: { id: string }) => e.id === "rma")
      .presupuestoFichajes;
  });
  expect(presupuestoDespues).toBeGreaterThan(presupuestoAntes);
  await expect(page.locator(".ofertas-recibidas")).toHaveCount(0);

  // Ficha de mercado con cláusula de rescisión y botón para pagarla.
  await expect(page.locator(".mercado-item").first()).toBeVisible();
  await page.locator(".mercado-jugador").first().click();
  await expect(page.locator(".mercado-clausula")).toContainText(
    "Cláusula de rescisión",
  );
  await expect(page.locator(".boton-clausula")).toBeVisible();
  await page.getByRole("button", { name: "Volver al mercado" }).click();

  // Fin de temporada: premios, once ideal, Supercopa y Segunda.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await page
    .getByRole("button", { name: "Simular temporada al instante" })
    .click();
  await expect(page.locator(".fin-posicion")).toBeVisible();
  await expect(page.locator(".fin-premios")).toBeVisible();
  await expect(page.locator(".fin-once-ideal li")).toHaveCount(11);
  await expect(page.locator(".fin-premios-lista")).toContainText("Balón de Oro");
  await expect(page.locator(".fin-supercopa")).toBeVisible();
  await expect(page.locator(".fin-segunda")).toContainText("Ascienden:");

  // La siguiente temporada arranca con los ascendidos de Segunda.
  await page.getByRole("button", { name: "Empezar nueva temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator("#cabecera-jornada")).toContainText("Jornada 1");

  expect(errores).toEqual([]);
});

test("guardado v4: migra v1/v2/v3 y conserva todos los campos nuevos", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();

  // El guardado nuevo es v5 y conserva estadio, camisetas y datos del jugador.
  const guardado = await page.evaluate(() => {
    const clave = "laliga-simulator-save-v8";
    const datos = JSON.parse(localStorage.getItem(clave) as string);
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      version: datos.version,
      estadio: rma.estadio,
      aforo: rma.aforo,
      camiseta: rma.camisetaLocalPrincipal,
      formacion: rma.formacion,
      jugador: rma.jugadores[0],
      idioma: datos.season.idioma,
    };
  });
  expect(guardado.version).toBe(8);
  expect(guardado.estadio).toContain("Santiago Bernabéu");
  expect(guardado.aforo).toBeGreaterThan(50000);
  expect(guardado.camiseta).toBe("#FFFFFF");
  expect(guardado.formacion).toBe("4-3-3");
  expect(typeof guardado.jugador.nacionalidad).toBe("string");
  expect(typeof guardado.jugador.clausulaRescision).toBe("number");
  expect(guardado.idioma).toBe("es");
  await expect(page.locator(".panel-estadio")).toContainText(
    "Santiago Bernabéu",
  );

  // Simular una jornada: las estadísticas del partido se guardan.
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  const resultado = await page.evaluate(() => {
    const datos = JSON.parse(
      localStorage.getItem("laliga-simulator-save-v8") as string,
    );
    const partido = datos.season.resultados[0];
    return {
      tarjetas: partido.resultado.tarjetasLocal,
      corners: partido.resultado.cornersLocal,
      posesion: partido.resultado.posesionLocal,
    };
  });
  expect(typeof resultado.tarjetas).toBe("number");
  expect(typeof resultado.corners).toBe("number");
  expect(resultado.posesion).toBeGreaterThan(20);

  // Recargar y continuar: no se pierden los campos nuevos al validar.
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator(".panel-estadio")).toContainText(
    "Santiago Bernabéu",
  );

  // Migración desde v3: sin campos de Fase 4 y con la clave antigua.
  await page.evaluate(() => {
    const v4 = "laliga-simulator-save-v8";
    const datos = JSON.parse(localStorage.getItem(v4) as string);
    datos.version = 3;
    delete datos.season.idioma;
    delete datos.season.ofertas;
    delete datos.season.ofertasClave;
    delete datos.season.supercopa;
    delete datos.season.segunda;
    delete datos.season.premios;
    localStorage.removeItem(v4);
    localStorage.setItem("laliga-simulator-save-v3", JSON.stringify(datos));
  });
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();
  await expect(page.locator("#cabecera-jornada")).toContainText("Jornada 2");
  // Al volver a guardar se escribe en la clave v5 con versión 5.
  await page.locator('.nav-button[data-vista="tabla"]').click();
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.getByRole("button", { name: "Ver panel" }).click();
  const migrado = await page.evaluate(() => {
    const datos = JSON.parse(
      localStorage.getItem("laliga-simulator-save-v8") as string,
    );
    const rma = datos.season.equipos.find((e: { id: string }) => e.id === "rma");
    return {
      version: datos.version,
      idioma: datos.season.idioma,
      ofertas: Array.isArray(datos.season.ofertas),
      estadio: rma.estadio,
      camiseta: rma.camisetaLocalPrincipal,
    };
  });
  expect(migrado.version).toBe(8);
  expect(migrado.idioma).toBe("es");
  expect(migrado.ofertas).toBe(true);
  expect(migrado.estadio).toContain("Santiago Bernabéu");
  expect(migrado.camiseta).toBe("#FFFFFF");

  // Una partida v2 con claves nuevas ausentes también se acepta.
  await page.evaluate(() => {
    const v4 = "laliga-simulator-save-v8";
    const datos = JSON.parse(localStorage.getItem(v4) as string);
    datos.version = 2;
    delete datos.season.idioma;
    delete datos.season.ofertas;
    delete datos.season.supercopa;
    delete datos.season.segunda;
    delete datos.season.premios;
    delete datos.season.palmares;
    localStorage.removeItem(v4);
    localStorage.setItem("laliga-simulator-save-v2", JSON.stringify(datos));
  });
  await page.reload();
  await page.getByRole("button", { name: "Continuar partida" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();

  expect(errores).toEqual([]);
});

test("Fase 6: tema claro/oscuro, radar, campo arrastrable, flechas y partido en directo", async ({
  page,
}) => {
  const errores: string[] = [];
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });

  await page.goto("/");
  await page.waitForSelector(".equipo-row");
  // Tema claro con el interruptor y preferencia guardada.
  const toggle = page.locator("#tema-toggle");
  await expect(toggle).toHaveAttribute("aria-label", "Cambiar a tema claro");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
  const fondoTema = await page.evaluate(() =>
    getComputedStyle(document.body).backgroundColor,
  );
  expect(fondoTema).not.toBe("rgb(7, 16, 12)");
  await page.reload();
  await page.waitForSelector(".equipo-row");
  await expect(page.locator("html")).toHaveAttribute("data-tema", "claro");
  await page.locator("#tema-toggle").click();
  await expect(page.locator("html")).toHaveAttribute("data-tema", "oscuro");
  // Las fuentes locales están definidas.
  const fuentes = await page.evaluate(() =>
    [...document.fonts].map((f) => f.family),
  );
  expect(fuentes.join(" ")).toContain("Manrope");
  expect(fuentes.join(" ")).toContain("Barlow Condensed");

  // Empezar con Real Madrid.
  await page.locator('.equipo-row[data-equipo-id="rma"]').click();
  await page.getByRole("button", { name: "Empezar temporada" }).click();
  await expect(page.locator(".club-hero")).toBeVisible();

  // Campo táctico: camisetas arrastrables y ficha con radar.
  await page.locator('.nav-button[data-vista="plantilla"]').click();
  await expect(page.locator(".campo-ayuda")).toContainText("Arrastra");
  const tarjetasCampo = page.locator(".campo .carta-campo");
  expect(await tarjetasCampo.count()).toBe(11);
  await expect(tarjetasCampo.first()).toHaveAttribute("draggable", "true");
  await page.locator(".plantilla-nombre").first().click();
  await expect(page.locator(".radar-jugador")).toBeVisible();
  await expect(page.locator(".radar-poligono")).toBeVisible();
  await page.getByRole("button", { name: "Volver a la plantilla" }).click();

  // Simular una jornada y comprobar el directo: iconos, posesión y mapa de calor.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await page.locator("#simular-cabecera").click();
  await expect(page.locator(".vs-split")).toBeVisible();
  await page.locator(".directo .chip").last().click();
  await page.getByRole("button", { name: "Saltar al final" }).click();
  await expect(page.locator(".posesion-barra")).toBeVisible();
  await expect(page.locator(".mapa-calor")).toBeVisible();
  await expect(page.locator(".directo-estadisticas")).toBeVisible();
  expect(await page.locator(".narracion li").count()).toBeGreaterThan(0);
  await expect(page.locator(".narracion li").first().locator("svg")).toBeVisible();

  // Clasificación con flechas tras una jornada.
  await page.getByRole("button", { name: "Ver panel" }).click();
  await page.locator('.nav-button[data-vista="tabla"]').click();
  expect(await page.locator("table tbody tr").count()).toBe(20);
  expect(await page.locator(".tabla-container tbody .flecha-posicion").count()).toBeGreaterThan(0);
  // Forma de los últimos cinco en el panel.
  await page.locator('.nav-button[data-vista="panel"]').click();
  await expect(page.locator(".forma-5")).toBeVisible();

  // Sin desbordes horizontales a 390 px.
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(desborde).toBeLessThanOrEqual(1);
  expect(errores).toEqual([]);
});
