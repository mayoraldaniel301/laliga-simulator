import { existsSync, readFileSync } from "node:fs";
import { loadTeams } from "../src/data/index";
import type { Player, Position } from "../src/types";

const MINIMOS: Record<Position, number> = { POR: 2, DEF: 7, MED: 7, DEL: 5 };
const ATRIBUTOS: Array<keyof Player> = [
  "valoracionGeneral",
  "ritmo",
  "tiro",
  "pase",
  "regate",
  "defensa",
  "fisico",
];

const equipos = loadTeams();
const errores: string[] = [];

if (equipos.length !== 20) {
  errores.push(`Debe haber 20 equipos y hay ${equipos.length}`);
}

const idsEquipos = new Set<string>();
const idsJugadores = new Set<string>();
let totalJugadores = 0;

for (const equipo of equipos) {
  if (idsEquipos.has(equipo.id)) {
    errores.push(`Id de equipo duplicado: ${equipo.id}`);
  }
  idsEquipos.add(equipo.id);

  if (equipo.nivelGeneral < 1 || equipo.nivelGeneral > 99) {
    errores.push(`${equipo.id}: nivelGeneral fuera de 1-99 (${equipo.nivelGeneral})`);
  }

  totalJugadores += equipo.jugadores.length;
  if (equipo.jugadores.length !== 22) {
    errores.push(`${equipo.id}: debe tener 22 jugadores y tiene ${equipo.jugadores.length}`);
  }

  const conteo: Record<Position, number> = { POR: 0, DEF: 0, MED: 0, DEL: 0 };
  const dorsales = new Set<number>();
  if (typeof equipo.colorSecundario !== "string" || !/^#[0-9a-fA-F]{6}$/.test(equipo.colorSecundario)) {
    errores.push(`${equipo.id}: falta colorSecundario válido`);
  }
  if (typeof equipo.camisetaLocalPrincipal !== "string" || typeof equipo.camisetaVisitantePrincipal !== "string") {
    errores.push(`${equipo.id}: faltan colores de camiseta local/visitante`);
  }
  if (typeof equipo.estadio !== "string" || typeof equipo.aforo !== "number" || equipo.aforo < 5000) {
    errores.push(`${equipo.id}: estadio o aforo no válidos`);
  }
  if (typeof equipo.patrocinador !== "string" || equipo.patrocinador.trim() === "") {
    errores.push(`${equipo.id}: falta patrocinador`);
  }
  for (const jugador of equipo.jugadores) {
    if (typeof jugador.nacionalidad !== "string" || !(jugador.nacionalidad === "N/D" || /^[A-Z]{3}$/.test(jugador.nacionalidad))) {
      errores.push(`${jugador.id}: nacionalidad no válida (${String(jugador.nacionalidad)})`);
    }
    if (typeof jugador.dorsal !== "number" || jugador.dorsal < 1 || jugador.dorsal > 25) {
      errores.push(`${jugador.id}: dorsal fuera de 1-25`);
    } else if (dorsales.has(jugador.dorsal)) {
      errores.push(`${equipo.id}: dorsal ${jugador.dorsal} repetido`);
    } else {
      dorsales.add(jugador.dorsal);
    }
    if (typeof jugador.ficticio !== "boolean") {
      errores.push(`${jugador.id}: falta el indicador ficticio`);
    }
    if (idsJugadores.has(jugador.id)) {
      errores.push(`Id de jugador duplicado: ${jugador.id}`);
    }
    idsJugadores.add(jugador.id);
    conteo[jugador.posicion] += 1;

    for (const campo of ATRIBUTOS) {
      const valor = jugador[campo];
      if (typeof valor !== "number" || valor < 1 || valor > 99) {
        errores.push(`${jugador.id}: ${campo} fuera de 1-99 (${String(valor)})`);
      }
    }
  }

  // Bloque G P2: el escudo real referenciado debe existir en disco.
  if (equipo.escudoArchivo) {
    const ruta = `public/escudos/${equipo.escudoArchivo}`;
    if (!existsSync(ruta)) {
      errores.push(`${equipo.id}: escudoArchivo no existe (${ruta})`);
    }
    if (!equipo.escudoArchivo.startsWith(`${equipo.id}.`)) {
      errores.push(`${equipo.id}: escudoArchivo no lleva el id del equipo (${equipo.escudoArchivo})`);
    }
  }

  for (const posicion of Object.keys(MINIMOS) as Position[]) {
    if (conteo[posicion] < MINIMOS[posicion]) {
      errores.push(
        `${equipo.id}: mínimo de ${posicion} es ${MINIMOS[posicion]} y hay ${conteo[posicion]}`,
      );
    }
  }
}

// Bloque G P2: el manifiesto de escudos debe coincidir con los teams.json.
try {
  const manifiesto = JSON.parse(
    readFileSync("public/escudos/manifest.json", "utf-8"),
  ) as { escudos?: unknown };
  const enManifiesto = new Set(
    Array.isArray(manifiesto.escudos)
      ? manifiesto.escudos.filter((x): x is string => typeof x === "string")
      : [],
  );
  for (const equipo of equipos) {
    if (equipo.escudoArchivo && !enManifiesto.has(equipo.escudoArchivo)) {
      errores.push(`${equipo.id}: ${equipo.escudoArchivo} falta en public/escudos/manifest.json`);
    }
  }
  const referenciados = new Set(
    equipos.map((e) => e.escudoArchivo).filter(Boolean) as string[],
  );
  for (const archivo of enManifiesto) {
    if (!referenciados.has(archivo)) {
      errores.push(`manifest.json: ${archivo} no está referenciado en teams.json`);
    }
    if (!existsSync(`public/escudos/${archivo}`)) {
      errores.push(`manifest.json: ${archivo} no existe en public/escudos/`);
    }
  }
} catch {
  errores.push(`manifest.json: no se pudo leer public/escudos/manifest.json`);
}

if (errores.length > 0) {
  console.error("Errores de validación de datos:");
  for (const error of errores) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(`Datos válidos: ${equipos.length} equipos, ${totalJugadores} jugadores.`);
