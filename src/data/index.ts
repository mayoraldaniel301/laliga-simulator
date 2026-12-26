import type { Team } from "../types";
import teamsJson from "./teams.json";

const equiposPorDefecto = teamsJson as unknown as Team[];
let equiposActivos: Team[] = equiposPorDefecto;

/** Datos de equipos activos (los externos si se cargaron, si no los incluidos). */
export function loadTeams(): Team[] {
  return equiposActivos;
}

function esNumero(valor: unknown): valor is number {
  return typeof valor === "number" && Number.isFinite(valor);
}

/** Valida la forma mínima del JSON externo de equipos. */
export function esListaEquiposValida(valor: unknown): valor is Team[] {
  if (!Array.isArray(valor) || valor.length !== 20) {
    return false;
  }
  const ids = new Set<string>();
  for (const equipo of valor as Array<Record<string, unknown>>) {
    if (typeof equipo !== "object" || equipo === null) return false;
    if (
      typeof equipo.id !== "string" ||
      typeof equipo.nombre !== "string" ||
      typeof equipo.nombreCorto !== "string" ||
      typeof equipo.colorPrincipal !== "string" ||
      !esNumero(equipo.presupuestoFichajes) ||
      !esNumero(equipo.topeSalarial) ||
      !esNumero(equipo.nivelGeneral) ||
      !Array.isArray(equipo.jugadores) ||
      equipo.jugadores.length === 0
    ) {
      return false;
    }
    if (ids.has(equipo.id)) return false;
    ids.add(equipo.id);
    for (const jugador of equipo.jugadores as Array<Record<string, unknown>>) {
      if (
        typeof jugador !== "object" ||
        jugador === null ||
        typeof jugador.id !== "string" ||
        typeof jugador.nombre !== "string" ||
        typeof jugador.posicion !== "string" ||
        !["POR", "DEF", "MED", "DEL"].includes(jugador.posicion) ||
        !esNumero(jugador.edad) ||
        !esNumero(jugador.valoracionGeneral) ||
        !esNumero(jugador.ritmo) ||
        !esNumero(jugador.tiro) ||
        !esNumero(jugador.pase) ||
        !esNumero(jugador.regate) ||
        !esNumero(jugador.defensa) ||
        !esNumero(jugador.fisico) ||
        !esNumero(jugador.valorMercado) ||
        !esNumero(jugador.salarioAnual) ||
        !esNumero(jugador.anosContratoRestantes) ||
        (jugador.nacionalidad !== undefined && typeof jugador.nacionalidad !== "string") ||
        (jugador.dorsal !== undefined && !esNumero(jugador.dorsal)) ||
        (jugador.ficticio !== undefined && typeof jugador.ficticio !== "boolean")
      ) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Carga los datos de jugadores desde `public/data/teams.json` si existe.
 * Ese archivo se puede actualizar sin recompilar la aplicación.
 * Si falla la red o el JSON no es válido, se mantienen los datos incluidos.
 */
export async function cargarEquiposExternos(
  base: string = "/",
): Promise<boolean> {
  try {
    const url = `${base}data/teams.json`;
    const respuesta = await fetch(url, { cache: "no-cache" });
    if (!respuesta.ok) {
      return false;
    }
    const datos: unknown = await respuesta.json();
    if (!esListaEquiposValida(datos)) {
      console.warn(`Datos externos no válidos en ${url}; se usan los incluidos.`);
      return false;
    }
    equiposActivos = datos;
    return true;
  } catch {
    // Sin red (o sin archivo): se usan los datos incluidos en la app.
    return false;
  }
}
