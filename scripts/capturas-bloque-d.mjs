// Bloque D: capturas (390 y 1440 px, tema oscuro y claro), desbordes y
// tamaños táctiles de cada punto.
// Uso: PUNTO=d1|d2|d3|d4 node scripts/capturas-bloque-d.mjs
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const URL = process.env.DEMO_URL || "http://127.0.0.1:4173";
const PUNTO = process.env.PUNTO || "d1";
const CLAVE = "laliga-simulator-save-v8";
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

    await page.goto(URL);
    await page.waitForSelector(".equipo-row");
    await page.locator('.equipo-row[data-equipo-id="rma"]').click();
    await page.getByRole("button", { name: "Empezar temporada" }).click();
    await page.waitForSelector(".club-hero");

    let capturas = [];
    let tactilesSelector = "button";

    if (PUNTO === "d1") {
      await page.locator('.nav-button[data-vista="mercado"]').click();
      await page.waitForSelector(".mercado-extra");
      await page.locator('.agente-contratar[data-agente-id="agente_atacantes"]').click();
      await page.waitForSelector(".mercado-extra");
      await page.evaluate((clave) => {
        const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
        const rma = datos.season.equipos.find((e) => e.id === "rma");
        const bar = datos.season.equipos.find((e) => e.id === "bar");
        const joven = rma.jugadores.find((j) => j.posicion === "DEL");
        if (!datos.season.recompra?.length) {
          datos.season.recompra = [
            {
              jugadorId: joven.id,
              jugadorNombre: joven.nombre,
              equipoId: "bar",
              precio: 30,
              temporadaFin: 3,
            },
          ];
          datos.season.reventas = [
            { jugadorId: joven.id, jugadorNombre: joven.nombre, porcentaje: 10 },
          ];
          rma.jugadores = rma.jugadores.filter((x) => x.id !== joven.id);
          bar.jugadores.push(joven);
          localStorage.setItem(clave, JSON.stringify(datos));
        }
      }, CLAVE);
      await page.reload();
      await page.waitForSelector(".equipo-row");
      await page.getByRole("button", { name: "Continuar partida" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="mercado"]').click();
      await page.waitForSelector(".mercado-extra .recompra-row");
      capturas = [[".mercado-extra", "mercado-agentes"]];
      tactilesSelector =
        ".agente-contratar, .trueque-enviar, .trueque select, .trueque input, .recompra-ejecutar";
    } else if (PUNTO === "d2") {
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".inversiones");
      await page.evaluate((clave) => {
        const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
        const rma = datos.season.equipos.find((e) => e.id === "rma");
        rma.presupuestoFichajes = 100;
        datos.season.inversiones = {
          estadioNivel: 2,
          ciudadNivel: 1,
          estadioObra: null,
          ciudadObra: { nivelObjetivo: 2, temporadasRestantes: 1 },
        };
        localStorage.setItem(clave, JSON.stringify(datos));
      }, CLAVE);
      await page.reload();
      await page.waitForSelector(".equipo-row");
      await page.getByRole("button", { name: "Continuar partida" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".inversiones .inversion-svg");
      capturas = [[".inversiones", "inversiones"]];
      tactilesSelector = ".inv-invertir";
    } else if (PUNTO === "d3") {
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".seleccion");
      await page.evaluate((clave) => {
        const datos = JSON.parse(localStorage.getItem(clave) ?? "{}");
        const rma = datos.season.equipos.find((e) => e.id === "rma");
        const jugadores = rma.jugadores
          .filter((j) => j.valoracionGeneral >= 78)
          .slice(0, 3);
        const convocados = jugadores.map((j, i) => ({
          jugadorId: j.id,
          nombre: j.nombre,
          pais: j.nacionalidad || "ESP",
          riesgoPct: [8, 12, 15][i] ?? 10,
          lesionado: i === 0,
        }));
        datos.season.seleccion = {
          convocados,
          historial: [{ jornada: 8, jugadores: convocados }],
          ventanasProcesadas: [8],
        };
        if (convocados[0]) {
          const j0 = rma.jugadores.find((j) => j.id === convocados[0].jugadorId);
          j0.lesionJornadasRestantes = 2;
        }
        localStorage.setItem(clave, JSON.stringify(datos));
      }, CLAVE);
      await page.reload();
      await page.waitForSelector(".equipo-row");
      await page.getByRole("button", { name: "Continuar partida" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="plantilla"]').click();
      await page.waitForSelector(".seleccion .convocado-row");
      capturas = [[".seleccion", "seleccion"]];
      tactilesSelector = ".seleccion button";
    } else if (PUNTO === "d4") {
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
      await page.reload();
      await page.waitForSelector(".equipo-row");
      await page.getByRole("button", { name: "Continuar partida" }).click();
      await page.waitForSelector(".club-hero");
      await page.locator('.nav-button[data-vista="mas"]').click();
      await page.waitForSelector(".otras-ligas");
      capturas = [
        [".mas-competiciones, .competiciones", "continente"],
        [".otras-ligas", "otras-ligas"],
      ];
      tactilesSelector = ".otras-ligas button";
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
          path: `docs/auditoria/bloque-d-${nombre}-${tema}-${ancho}.png`,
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
console.log(problemas === 0 ? `BLOQUE D ${PUNTO} OK` : `PROBLEMAS: ${problemas}`);
process.exit(problemas === 0 ? 0 : 1);
