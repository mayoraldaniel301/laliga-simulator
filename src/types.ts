export type Position = "POR" | "DEF" | "MED" | "DEL";

export interface Player {
  id: string;
  nombre: string;
  posicion: Position;
  edad: number;
  valoracionGeneral: number;
  ritmo: number;
  tiro: number;
  pase: number;
  regate: number;
  defensa: number;
  fisico: number;
  valorMercado: number;
  salarioAnual: number;
  anosContratoRestantes: number;
  forma: number;
  cansancio: number;
  lesionJornadasRestantes: number;
}

export interface PlayerCondition {
  jugadorId: string;
  forma: number;
  cansancio: number;
  lesionJornadasRestantes: number;
  lesionado: boolean;
}

export interface InjuryInfo {
  jugador: Player;
  jornadasRestantes: number;
}

export interface GoalEvent {
  minuto: number;
  equipo: string;
  jugador: string;
}

export interface MatchResult {
  golesLocal: number;
  golesVisitante: number;
  golesEsperadosLocal: number;
  golesEsperadosVisitante: number;
  eventos: GoalEvent[];
  jugadores: string[];
  lesiones: string[];
}

export type Zone =
  | "champions"
  | "europaLeague"
  | "conferenceLeague"
  | "descenso"
  | "sinZona";

export interface Fixture {
  jornada: number;
  localId: string;
  visitanteId: string;
}

export interface MatchdayResult {
  jornada: number;
  localId: string;
  visitanteId: string;
  resultado: MatchResult;
}

export interface StandingRow {
  posicion: number;
  equipoId: string;
  nombre: string;
  nombreCorto: string;
  jugados: number;
  ganados: number;
  empatados: number;
  perdidos: number;
  golesFavor: number;
  golesContra: number;
  diferenciaGoles: number;
  puntos: number;
  zona: Zone;
}

export interface Season {
  equipos: Team[];
  calendario: Fixture[];
  jornadaActual: number;
  resultados: MatchdayResult[];
  semillaBase: number;
  equipoUsuarioId: string;
  ventanasIaAplicadas: number[];
  historial: HistoryEntry[];
}

export interface TopScorer {
  jugadorId: string;
  nombre: string;
  equipoId: string;
  goles: number;
}

export interface SeasonSummary {
  campeonId: string;
  campeonNombre: string;
  champions: string[];
  europaLeague: string[];
  conferenceLeague: string[];
  descenso: string[];
  maximoGoleador: TopScorer | null;
  posicion: number;
  puntos: number;
  golesFavor: number;
  golesContra: number;
  diferenciaGoles: number;
  presupuestoFinal: number;
  premio: number;
  presupuestoSiguiente: number;
}

export interface HistoryEntry {
  temporada: number;
  posicion: number;
  puntos: number;
  golesFavor: number;
  golesContra: number;
  campeonId: string;
  campeonNombre: string;
  maximoGoleador: string;
  maximoGoleadorEquipoId: string;
  maximoGoles: number;
  presupuestoFinal: number;
}

export interface MarketPlayer {
  jugador: Player;
  equipoId: string;
  equipoNombre: string;
  precio: number;
  puedeComprarlo: boolean;
  motivo: string | null;
}

export interface MarketFilters {
  posicion: Position | null;
  valoracionMinima: number | null;
  valoracionMaxima: number | null;
  edadMaxima: number | null;
  precioMaximo: number | null;
  texto: string | null;
}

export interface TransferResult {
  ok: boolean;
  error: string | null;
  season: Season | null;
  precio: number | null;
}

export interface SquadStatus {
  equipoId: string;
  presupuesto: number;
  masaSalarial: number;
  topeSalarial: number;
  jugadores: number;
  ventanaAbierta: boolean;
  avisos: string[];
}

export interface Team {
  id: string;
  nombre: string;
  nombreCorto: string;
  colorPrincipal: string;
  presupuestoFichajes: number;
  topeSalarial: number;
  nivelGeneral: number;
  jugadores: Player[];
}
