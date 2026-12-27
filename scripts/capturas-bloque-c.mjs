// Bloque C: capturas (390 y 1440 px, tema oscuro y claro), desbordes y
// tamaños táctiles de cada punto. Uso: PUNTO=c0|c1|c2|c3 node scripts/capturas-bloque-c.mjs
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const PUNTO = process.env.PUNTO || "c1";
mkdirSync("docs/auditoria", { recursive: true });

const browser = await chromium.launch();
let problemas = 0;

for (const ancho of [360, 390, 768, 1440]) {
  for (const tema of ["oscuro", "claro"]) {
    const context = await browser.newContext({
      viewport: { width: ancho, height: ancho >= 1440 ? 900 : 844 },
    });
    await context.addInitScript((t) => {
      try {
        localStorage.setItem("laliga-simulator-tema", t);
      } catch {
        // Sin almacenamiento: tema oscuro.
      }
    }, tema);
    const page = await context.newPage();
    const errores = [];
    page.on("pageerror", (e) => errores.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errores.push(m.text());
    });

    const equipoId = "rma";
    await page.goto(URL);
    await page.waitForSelector(".equipo-row");
    await page.locator(`.equipo-row[data-equipo-id="${equipoId}"]`).click();
    await page.getByRole("button", { name: "Empezar temporada" }).click();
    await page.waitForSelector(".club-hero");

    let capturas = [];
    let tactilesSelector =
      ".staff-contratar, .parte-medico-equipo button, .parte-medico-equipo summary";

    if (PUNTO === "c0") {
      await page.locator("#simular-cabecera").click();
      await page.waitForSelector(".vs-split");
      await page.getByRole("button", { name: "Ver panel" }).click();
      await page.getByRole("button", { name: "Ver último partido" }).click();
      await page.waitForSelector(".replay-2d");
      await page.evaluate(() => {
        const clave = "laliga-simulator-save-v8";
        const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
        const r = [...datos.season.resultados]
          .reverse()
          .find((x) => [x.localId, x.visitanteId].includes("rma"));
        const local = datos.season.equipos.find((e) => e.id === r.localId);
        r.resultado.golesLocal = 0;
        r.resultado.golesVisitante = 0;
        r.resultado.eventos = [];
        r.resultado.narracion = [
          {
            minuto: 60,
            tipo: "cambio",
            equipo: local.nombre,
            texto: "Cambio sin ocasiones de prueba.",
            jugadorId: "",
          },
        ];
        localStorage.setItem(clave, JSON.stringify(datos));
      });
      await page.reload();
      await page.waitForSelector(".equipo-row");
      await page.getByRole("button", { name: "Continuar partida" }).click();
      await page.waitForSelector(".club-hero");
      await page.getByRole("button", { name: "Ver último partido" }).click();
      await page.waitForSelector(".replay-2d .estado-vacio");
      capturas = [[".replay-2d", "repeticion-2d-vacia"]];
      tactilesSelector = ".replay-2d button";
    } else if (PUNTO === "c1") {
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".parte-medico-equipo");
      await page.locator('.staff-contratar[data-rol="cuerpo_medico"]').click();
      await page.waitForSelector('.staff-rol[data-rol="cuerpo_medico"] .staff-nivel');
      await page.evaluate(() => {
        const clave = "laliga-simulator-save-v8";
        const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
        const rma = datos.season.equipos.find((e) => e.id === "rma");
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
      await page.reload();
      await page.waitForSelector(".equipo-row");
      await page.getByRole("button", { name: "Continuar partida" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".parte-medico-equipo .lesion-row");
      capturas = [
        [".parte-medico-equipo", "lesiones-medico"],
        [".cuerpo-tecnico", "cuerpo-medico"],
      ];
    } else if (PUNTO === "c2") {
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".entrenamiento");
      await page.locator(".entrenamiento select").first().selectOption("ataque");
      const selects = page.locator(".entrenamiento select");
      if ((await selects.count()) > 1) {
        await selects.nth(1).selectOption({ index: 1 });
      }
      capturas = [[".entrenamiento", "entrenamiento"]];
      tactilesSelector =
        ".entrenamiento button, .entrenamiento select, .entrenamiento summary";
    } else if (PUNTO === "c3") {
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".cuerpo-tecnico");
      for (const rol of ["entrenador_porteros", "preparador_fisico", "analista"]) {
        const boton = page.locator(`.staff-contratar[data-rol="${rol}"]`);
        if (await boton.count()) {
          await boton.click();
          await page.waitForSelector(".cuerpo-tecnico");
        }
      }
      if (ancho === 390 || ancho === 1440) {
        await page.waitForTimeout(750);
        const bloqueStaff = page.locator(".cuerpo-tecnico").first();
        await bloqueStaff.scrollIntoViewIfNeeded();
        await bloqueStaff.screenshot({
          path: `docs/auditoria/bloque-c-cuerpo-tecnico-${tema}-${ancho}.png`,
        });
      }
      capturas = [];
      await page.locator('.nav-button[data-vista="panel"]').click();
      await page.waitForSelector(".rival-probabilidad");
      capturas.push([".informe-rival", "informe-probabilidad"]);
    }

    const desborde = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    if (desborde > 1) {
      problemas++;
      console.log(`DESBORDE ${PUNTO} ${ancho}px ${tema}: ${desborde}px`);
    }

    if (ancho === 390 || ancho === 1440) {
      await page.waitForTimeout(750);
      for (const [selector, nombre] of capturas) {
        const bloque = page.locator(selector).first();
        await bloque.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await bloque.screenshot({
          path: `docs/auditoria/bloque-c-${nombre}-${tema}-${ancho}.png`,
        });
      }
    }

    const tactiles = await page.evaluate(
      (sel) =>
        [...document.querySelectorAll(sel)].map((b) => {
          const r = b.getBoundingClientRect();
          return {
            clase: b.className || b.tagName,
            w: Math.round(r.width),
            h: Math.round(r.height),
          };
        }),
      tactilesSelector,
    );
    for (const t of tactiles) {
      if (t.w < 44 || t.h < 44) {
        problemas++;
        console.log(`TÁCTIL PEQUEÑO ${PUNTO} ${ancho}px ${tema}: ${JSON.stringify(t)}`);
      }
    }

    if (errores.length > 0) {
      problemas++;
      console.log(`ERRORES ${PUNTO} ${ancho}px ${tema}:`, errores);
    }
    await context.close();
  }
  console.log(`Ancho ${ancho}px comprobado en ambos temas`);
}

await browser.close();
console.log(problemas === 0 ? `BLOQUE C ${PUNTO} OK` : `PROBLEMAS: ${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
