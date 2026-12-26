// Verifica la demo publicada: datos externos, camisetas, fichaje PNG,
// cantera, ojeo, renovación e inglés. Guarda capturas finales.
import { chromium } from "@playwright/test";

const URL = process.argv[2] ?? "https://mayoraldaniel301.github.io/laliga-simulator/";
const b = await chromium.launch();
const errores = [];
for (const ancho of [390, 1440]) {
  const ctx = await b.newContext({ viewport: { width: ancho, height: 900 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errores.push(`[${ancho}] ${e.message}`));
  p.on("console", (m) => {
    if (m.type() === "error") errores.push(`[${ancho}] ${m.text()}`);
  });
  p.on("requestfailed", (r) => errores.push(`[${ancho}] fallo ${r.url()}`));
  const datos = p.waitForResponse((r) => r.url().includes("/data/teams.json"));
  await p.goto(URL, { waitUntil: "networkidle" });
  await p.waitForSelector(".equipo-row");
  const respDatos = await datos;
  console.log(`[${ancho}] data/teams.json: ${respDatos.status()}`);
  await p.locator(".equipo-row").nth(6).click();
  await p.getByRole("button", { name: "Empezar temporada" }).click();
  await p.locator(".club-hero").waitFor({ timeout: 15000 });
  await p.waitForTimeout(500);
  if ((await p.locator(".club-hero .camiseta-equipo svg").count()) !== 1) {
    errores.push(`[${ancho}] falta camiseta en panel`);
  }
  await p.screenshot({ path: `docs/auditoria/prod-${ancho}-panel.png`, fullPage: true });

  // Fichaje en el mercado y ficha PNG (con presupuesto intacto).
  await p.locator('.nav-button[data-vista="mercado"]').click();
  await p.locator("#mercado-precio-max").fill("5");
  await p.locator("#mercado-precio-max").press("Tab");
  await p.locator("button.boton-fichar:not([disabled])").first().click();
  await p.getByRole("heading", { name: "Último fichaje" }).waitFor();
  const descarga = p.waitForEvent("download");
  await p.getByRole("button", { name: "Descargar ficha del fichaje (PNG)" }).click();
  const archivo = await descarga;
  console.log(`[${ancho}] ficha: ${archivo.suggestedFilename()}`);
  await p.waitForTimeout(400);
  await p.screenshot({ path: `docs/auditoria/prod-${ancho}-mercado.png`, fullPage: true });

  // Plantilla: camiseta, cantera, ojeo y renovación.
  await p.locator('.nav-button[data-vista="plantilla"]').click();
  await p.locator(".camiseta-plantilla svg").waitFor();
  await p.getByRole("heading", { name: "Cantera" }).waitFor();
  await p.getByRole("button", { name: /Subir a .* al primer equipo/ }).first().click();
  await p.locator("#ojeo-posicion").selectOption("DEF");
  await p.locator("#ojeo-potencial").selectOption("65");
  await p.locator("#ojeo-edad").selectOption("30");
  await p.getByRole("button", { name: "Enviar ojeador (2 M€)" }).click();
  await p.locator(".mensaje").waitFor();
  await p.locator(".plantilla-nombre").first().click();
  await p.locator("#renovar-salario").fill("99");
  await p.locator("#renovar-anos").selectOption("4");
  await p.getByRole("button", { name: "Ofrecer renovación" }).click();
  await p.locator(".mensaje").waitFor();
  const textoRenovacion = await p.locator(".mensaje").innerText();
  console.log(`[${ancho}] renovación: ${textoRenovacion.slice(0, 40)}`);
  await p.getByRole("button", { name: "Volver a la plantilla" }).click();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `docs/auditoria/prod-${ancho}-plantilla.png`, fullPage: true });

  // Inglés: pantalla de plantilla.
  await p.locator('.nav-button[data-vista="mas"]').click();
  await p.locator("#ajuste-idioma").selectOption("en");
  await p.locator('.nav-button[data-vista="plantilla"]').click();
  await p.getByRole("heading", { name: /Squad of/ }).waitFor();
  await p.waitForTimeout(300);
  await p.screenshot({ path: `docs/auditoria/prod-${ancho}-english.png`, fullPage: true });
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  if (overflow) errores.push(`[${ancho}] desbordamiento horizontal en plantilla en inglés`);
  await ctx.close();
}
await b.close();
console.log(errores.length ? "ERRORES:\n" + errores.join("\n") : "Demo verificada sin errores.");
