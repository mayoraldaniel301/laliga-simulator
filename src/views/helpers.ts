import type { AccionesVista, AppState } from "../state";
import type {
  ClubVista,
  InformeRival,
  InjuryInfo,
  InversionesVista,
  LigasVista,
  MercadoExtraVista,
  SeleccionVista,
  Pizarra,
  ReplayPartido,
  MarketFilters,
  MarketPlayer,
  PlayerCondition,
  SeasonSummary,
  SquadStatus,
  StandingRow,
  Team,
} from "../types";
import { escudoEquipo } from "../ui/escudo";
import { motorListo } from "../motor";

export const TOTAL_JORNADAS = 38;

export function equipoPorId(estado: AppState, equipoId: string): Team | undefined {
  return estado.season?.equipos.find((e) => e.id === equipoId);
}

export function miEquipo(estado: AppState): Team | undefined {
  return equipoPorId(estado, estado.equipoId);
}

export function clasificacion(estado: AppState): StandingRow[] {
  if (!estado.season) {
    return [];
  }
  return JSON.parse(motorListo().get_standings(JSON.stringify(estado.season))) as StandingRow[];
}

export function miFila(estado: AppState): StandingRow | undefined {
  return clasificacion(estado).find((f) => f.equipoId === estado.equipoId);
}

export function nombreCorto(estado: AppState, equipoId: string): string {
  return equipoPorId(estado, equipoId)?.nombreCorto ?? equipoId;
}

export function obtenerMercado(
  estado: AppState,
  filtros: MarketFilters,
): MarketPlayer[] {
  if (!estado.season) {
    return [];
  }
  return JSON.parse(
    motorListo().list_market(JSON.stringify(estado.season), JSON.stringify(filtros)),
  ) as MarketPlayer[];
}

export function estadoPlantilla(estado: AppState): SquadStatus | null {
  if (!estado.season) {
    return null;
  }
  return JSON.parse(motorListo().get_squad_status(JSON.stringify(estado.season))) as SquadStatus;
}

export function obtenerCondicion(
  estado: AppState,
  jugadorId: string,
): PlayerCondition | null {
  if (!estado.season) {
    return null;
  }
  const condicion = JSON.parse(
    motorListo().get_player_condition(JSON.stringify(estado.season), jugadorId),
  ) as PlayerCondition;
  return condicion.jugadorId ? condicion : null;
}

export function obtenerLesiones(
  estado: AppState,
  equipoId: string,
): InjuryInfo[] {
  if (!estado.season) {
    return [];
  }
  return JSON.parse(
    motorListo().get_injuries(JSON.stringify(estado.season), equipoId),
  ) as InjuryInfo[];
}

export function obtenerClub(estado: AppState): ClubVista | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().get_club(JSON.stringify(estado.season));
    return JSON.parse(bruto) as ClubVista;
  } catch {
    return null;
  }
}

export function obtenerMercadoExtra(estado: AppState): MercadoExtraVista | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().get_mercado_extra(JSON.stringify(estado.season));
    return JSON.parse(bruto) as MercadoExtraVista;
  } catch {
    return null;
  }
}

export function obtenerInversiones(estado: AppState): InversionesVista | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().get_inversiones(JSON.stringify(estado.season));
    return JSON.parse(bruto) as InversionesVista;
  } catch {
    return null;
  }
}

export function obtenerSeleccion(estado: AppState): SeleccionVista | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().get_seleccion(JSON.stringify(estado.season));
    return JSON.parse(bruto) as SeleccionVista;
  } catch {
    return null;
  }
}

export function obtenerLigas(estado: AppState): LigasVista | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().get_ligas(JSON.stringify(estado.season));
    return JSON.parse(bruto) as LigasVista;
  } catch {
    return null;
  }
}

export function obtenerInformeRival(estado: AppState): InformeRival | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().informe_rival(JSON.stringify(estado.season));
    const informe = JSON.parse(bruto) as InformeRival | null;
    return informe;
  } catch {
    return null;
  }
}

export const PIZARRA_NEUTRA: Pizarra = {
  presion: 50,
  anchura: 50,
  lineaDefensiva: 50,
  balonParado: 50,
  ordenes: {},
};

export function obtenerPizarra(estado: AppState): Pizarra {
  const p = estado.season?.pizarra;
  if (!p) {
    return { ...PIZARRA_NEUTRA, ordenes: {} };
  }
  return {
    presion: p.presion ?? 50,
    anchura: p.anchura ?? 50,
    lineaDefensiva: p.lineaDefensiva ?? 50,
    balonParado: p.balonParado ?? 50,
    ordenes: { ...(p.ordenes ?? {}) },
  };
}

export function obtenerReplay(estado: AppState): ReplayPartido | null {
  if (!estado.season) {
    return null;
  }
  try {
    const bruto = motorListo().replay_partido(JSON.stringify(estado.season));
    return JSON.parse(bruto) as ReplayPartido | null;
  } catch {
    return null;
  }
}

export function obtenerResumen(estado: AppState): SeasonSummary | null {
  if (!estado.season) {
    return null;
  }
  return JSON.parse(
    motorListo().get_season_summary(JSON.stringify(estado.season)),
  ) as SeasonSummary;
}

export function millones(valor: number): string {
  return `${valor.toLocaleString("es-ES")} M€`;
}

const MIGAS: Record<AppState["vista"], string> = {
  inicio: "Inicio",
  panel: "Inicio › Panel",
  plantilla: "Inicio › Plantilla",
  mercado: "Inicio › Mercado",
  tabla: "Inicio › Tabla",
  calendario: "Inicio › Calendario",
  historial: "Inicio › Historial",
  "fin-temporada": "Inicio › Fin de temporada",
  partido: "Inicio › Panel › Partido",
  carrera: "Inicio › Carrera y directiva",
  mas: "Inicio › Más",
};

/** Actualiza la cabecera fija (escudo, equipo, nivel, jornada y progreso). */
export function actualizarCabecera(
  estado: AppState,
  acciones?: AccionesVista,
): void {
  const migas = document.querySelector<HTMLElement>("#migas");
  if (migas) {
    migas.textContent = MIGAS[estado.vista];
  }
  const botonSimular =
    document.querySelector<HTMLButtonElement>("#simular-cabecera");
  if (botonSimular) {
    const terminada =
      !estado.season || estado.season.jornadaActual > TOTAL_JORNADAS;
    botonSimular.hidden = !estado.season;
    botonSimular.disabled = terminada || estado.ocupado;
    if (acciones) {
      botonSimular.onclick = () => acciones.simularJornada();
    }
  }
  const escudo = document.querySelector<HTMLElement>("#cabecera-escudo");
  const nombreEquipo =
    document.querySelector<HTMLElement>("#cabecera-equipo");
  const info = document.querySelector<HTMLElement>("#cabecera-info");
  const nivel = document.querySelector<HTMLElement>("#cabecera-nivel");
  const jornada = document.querySelector<HTMLElement>("#cabecera-jornada");
  const progresoWrap = document.querySelector<HTMLElement>(
    "#cabecera-progreso-wrap",
  );
  const barra = document.querySelector<HTMLElement>(
    "#cabecera-progreso-barra",
  );
  const dinero = document.querySelector<HTMLElement>("#cabecera-dinero");
  if (!escudo || !nombreEquipo || !info || !nivel || !jornada || !progresoWrap || !barra) {
    return;
  }

  const equipo = miEquipo(estado);
  escudo.replaceChildren();
  if (!estado.season || !equipo) {
    escudo.textContent = "LL";
    nombreEquipo.textContent = "Temporada 2026/27";
    info.hidden = true;
    progresoWrap.hidden = true;
    if (dinero) dinero.hidden = true;
    return;
  }

  escudo.append(escudoEquipo(equipo));
  nombreEquipo.textContent = equipo.nombre;
  nivel.textContent = `Nivel ${equipo.nivelGeneral}`;
  const terminada = estado.season.jornadaActual > TOTAL_JORNADAS;
  jornada.textContent = terminada
    ? "Temporada terminada"
    : `Jornada ${estado.season.jornadaActual} de ${TOTAL_JORNADAS}`;
  info.hidden = false;
  progresoWrap.hidden = false;
  if (dinero) {
    dinero.hidden = false;
    dinero.textContent = `Presupuesto ${millones(equipo.presupuestoFichajes)}`;
  }
  const jugadas = Math.min(
    Math.max(0, estado.season.jornadaActual - 1),
    TOTAL_JORNADAS,
  );
  barra.style.width = `${(jugadas / TOTAL_JORNADAS) * 100}%`;
}
