// Copia los datos de equipos incluidos (src/data/teams.json) al JSON
// externo actualizable que sirve la app (public/data/teams.json).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const origen = resolve(raiz, "src/data/teams.json");
const destino = resolve(raiz, "public/data/teams.json");
mkdirSync(dirname(destino), { recursive: true });
copyFileSync(origen, destino);
console.log(`Datos copiados a ${destino}`);
