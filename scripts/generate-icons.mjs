// Genera los iconos PNG de la PWA sin dependencias externas.
// Diseño: fondo negro, círculo lima y dos barras formando "LL".
// Uso: node scripts/generate-icons.mjs
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

const NEGRO = [0, 0, 0, 255];
const LIMA = [182, 242, 74, 255];
const VERDE_OSC = [5, 5, 5, 255];

function crc32(buf) {
  let c;
  const tabla = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = tabla[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(tipo, datos) {
  const largo = Buffer.alloc(4);
  largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, "ascii"), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
}

function png(ancho, alto, pixel) {
  const crudo = Buffer.alloc((ancho * 4 + 1) * alto);
  let pos = 0;
  for (let y = 0; y < alto; y++) {
    crudo[pos++] = 0;
    for (let x = 0; x < ancho; x++) {
      const [r, g, b, a] = pixel(x, y);
      crudo[pos++] = r;
      crudo[pos++] = g;
      crudo[pos++] = b;
      crudo[pos++] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0);
  ihdr.writeUInt32BE(alto, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(crudo, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function icono(tamano, maskable) {
  const radio = maskable ? 0.4 : 0.36;
  return png(tamano, tamano, (x, y) => {
    const u = (x + 0.5) / tamano;
    const v = (y + 0.5) / tamano;
    const dx = u - 0.5;
    const dy = v - 0.5;
    const enCirculo = Math.hypot(dx, dy) <= radio;
    if (!enCirculo) return NEGRO;
    // Marca "LL": dos trazos verticales con pie, en negro sobre el lima.
    const enBarra1 = u >= 0.32 && u <= 0.40 && v >= 0.3 && v <= 0.7;
    const pie1 = u >= 0.32 && u <= 0.52 && v >= 0.62 && v <= 0.7;
    const enBarra2 = u >= 0.52 && u <= 0.6 && v >= 0.3 && v <= 0.7;
    const pie2 = u >= 0.52 && u <= 0.72 && v >= 0.62 && v <= 0.7;
    if (enBarra1 || pie1 || enBarra2 || pie2) return VERDE_OSC;
    return LIMA;
  });
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", icono(192, false));
writeFileSync("public/icons/icon-512.png", icono(512, false));
writeFileSync("public/icons/icon-maskable-512.png", icono(512, true));
console.log("Iconos generados en public/icons/");
