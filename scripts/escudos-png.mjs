// Convierte escudos SVG muy pesados a PNG de 256 px con fondo transparente.
// Uso: node scripts/escudos-png.mjs bet sev get
import { chromium } from "@playwright/test";
import { statSync, unlinkSync, writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const ids = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 256, height: 256 } });
for (const id of ids) {
  const svg = resolve(`public/escudos/${id}.svg`);
  const bytes = statSync(svg).size;
  let texto = readFileSync(svg, "utf-8");
  texto = texto.replace("<svg", '<svg style="width:256px;height:256px;display:block"');
  await page.setContent(
    `<body style="margin:0;background:transparent"><div id="marco" style="width:256px;height:256px">${texto}</div></body>`,
  );
  await page.waitForSelector("#marco svg");
  await page.waitForTimeout(300);
  await page.screenshot({
    path: `public/escudos/${id}.png`,
    omitBackground: true,
    clip: { x: 0, y: 0, width: 256, height: 256 },
  });
  unlinkSync(svg);
  console.log(`${id}: ${bytes} bytes SVG -> PNG 256 (${statSync(`public/escudos/${id}.png`).size} bytes)`);
}
await browser.close();

const manifestPath = "public/escudos/manifest.json";
const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
manifest.escudos = manifest.escudos
  .filter((f) => !ids.some((id) => f.startsWith(`${id}.`)))
  .concat(ids.map((id) => `${id}.png`))
  .sort();
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
let doc = readFileSync("docs/ESCUDOS.md", "utf-8");
for (const id of ids) {
  doc = doc.replaceAll(`${id}.svg`, `${id}.png`);
}
writeFileSync("docs/ESCUDOS.md", doc);
