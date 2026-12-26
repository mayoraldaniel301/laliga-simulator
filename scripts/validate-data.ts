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
  for (const jugador of equipo.jugadores) {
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

  for (const posicion of Object.keys(MINIMOS) as Position[]) {
    if (conteo[posicion] < MINIMOS[posicion]) {
      errores.push(
        `${equipo.id}: mínimo de ${posicion} es ${MINIMOS[posicion]} y hay ${conteo[posicion]}`,
      );
    }
  }
}

if (errores.length > 0) {
  console.error("Errores de validación de datos:");
  for (const error of errores) {
    console.error(`- ${error}`);
  }
  process.exit(1);
}

console.log(`Datos válidos: ${equipos.length} equipos, ${totalJugadores} jugadores.`);
