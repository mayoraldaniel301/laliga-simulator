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
  /** Código ISO de 3 letras; "N/D" si no consta. */
  nacionalidad?: string;
  /** Dorsal; 0 si no consta. */
  dorsal?: number;
  /** Verdadero si el jugador es generado (no real). */
  ficticio?: boolean;
  /** Cláusula de rescisión en M€. */
  clausulaRescision?: number;
  /** Jornadas de sanción por tarjetas. */
  sancionJornadas?: number;
  /** Amarillas acumuladas en la temporada. */
  amarillasTemporada?: number;
  /** Historial de valor de mercado por jornada (Bloque G P5). */
  valorHistorial?: number[];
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
  /** Nombre del asistente; ausente en partidas anteriores a Bloque G. */
  asistente?: string;
}

export interface MatchEvent {
  minuto: number;
  tipo: "gol" | "ocasion" | "tarjeta" | "roja" | "penalti" | "corner" | "cambio" | "lesion" | string;
  jugadorId?: string;
  equipo: string;
  texto: string;
}

export interface MatchResult {
  golesLocal: number;
  golesVisitante: number;
  golesEsperadosLocal: number;
  golesEsperadosVisitante: number;
  eventos: GoalEvent[];
  jugadores: string[];
  lesiones: string[];
  narracion?: MatchEvent[];
  tarjetasLocal?: number;
  tarjetasVisitante?: number;
  rojasLocal?: number;
  rojasVisitante?: number;
  penaltisLocal?: number;
  penaltisVisitante?: number;
  cornersLocal?: number;
  cornersVisitante?: number;
  posesionLocal?: number;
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

export interface Noticia {
  id: string;
  jornada: number;
  titulo: string;
  texto: string;
}

export interface DecisionOpcion {
  id: string;
  etiqueta: string;
  descripcion: string;
  efecto: string;
  moral: number;
  confianza: number;
  presupuesto: number;
  moralFallo: number;
  confianzaFallo: number;
  presupuestoFallo: number;
  exitoPct: number;
  efectoFallo: string;
}

export interface Decision {
  id: string;
  titulo: string;
  texto: string;
  opciones: DecisionOpcion[];
}

export interface Eliminatoria {
  localId: string;
  localNombre: string;
  visitanteId: string;
  visitanteNombre: string;
  golesLocal: number;
  golesVisitante: number;
  penaltis: boolean;
  ganadorId: string;
}

export interface RondaCopa {
  nombre: string;
  eliminatorias: Eliminatoria[];
}

export interface Copa {
  rondas: RondaCopa[];
  campeonId: string;
  campeonNombre: string;
  subcampeonId?: string;
  subcampeonNombre: string;
  premioUsuario: number;
  campeonUsuario: boolean;
}

export interface OfertaFichaje {
  id: string;
  jugadorId: string;
  jugadorNombre: string;
  equipoId: string;
  equipoNombre: string;
  precio: number;
  jornada: number;
}

export interface JugadorPremio {
  jugadorId: string;
  nombre: string;
  equipoId: string;
  equipoNombre: string;
  posicion: Position;
  valoracion: number;
  goles: number;
  puntuacion: number;
}

export interface PremiosTemporada {
  balonOro: JugadorPremio | null;
  onceIdeal: JugadorPremio[];
  maximoGoleador: JugadorPremio | null;
  mejorPortero: JugadorPremio | null;
  mejorJoven: JugadorPremio | null;
}

export interface Supercopa {
  equipos: string[];
  semifinales: Eliminatoria[];
  final?: Eliminatoria | null;
  campeonId: string;
  campeonNombre: string;
  campeonUsuario: boolean;
  premioUsuario: number;
}

export interface SegundoEquipo {
  id: string;
  nombre: string;
  puntos: number;
  posicion: number;
}

export interface SegundaDivision {
  campeonId: string;
  campeonNombre: string;
  ascendidos: string[];
  ascendidosNombres: string[];
  tabla: SegundoEquipo[];
}

export interface RivalEuropeo {
  liga: string;
  pais: string;
  nombre: string;
  nivel: number;
  ronda: string;
  estimado: boolean;
}

export interface Continental {
  competicion: string;
  rondas: string[];
  campeon: boolean;
  premio: number;
  eliminadoEn: string;
  rivales?: RivalEuropeo[];
  estimado?: boolean;
}

export interface EquipoLigaVista {
  nombre: string;
  nivel: number;
  estimado: boolean;
}

export interface LigaVista {
  id: string;
  nombre: string;
  pais: string;
  estimado: boolean;
  equipos: EquipoLigaVista[];
}

export interface LigasVista {
  ligas: LigaVista[];
  nota: string;
  estimado: boolean;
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
  moral?: number;
  confianzaDirectiva?: number;
  decisionPendiente?: Decision | null;
  noticias?: Noticia[];
  eventosUsados?: string[];
  capitan?: string;
  copa?: Copa | null;
  continental?: Continental | null;
  descontentos?: string[];
  temporadaNumero?: number;
  logros?: string[];
  palmares?: string[];
  cantera?: CanteraJugador[];
  cesiones?: Cesion[];
  ojeos?: InformeOjeo[];
  idioma?: "es" | "en";
  ofertas?: OfertaFichaje[];
  ofertasClave?: number | null;
  supercopa?: Supercopa | null;
  segunda?: SegundaDivision | null;
  premios?: PremiosTemporada | null;
  objetivos?: ObjetivosTemporada | null;
  minutosCantera?: number;
  aficion?: number;
  prensa?: RuedaPrensa | null;
  prensaUsadas?: string[];
  despido?: Despido | null;
  ofertasClub?: OfertaClub[];
  camisetasRetiradas?: CamisetaRetirada[];
  planPartido?: string | null;
  planJornada?: number | null;
  pizarra?: Pizarra | null;
  staff?: Staff;
  lesiones?: LesionDetalle[];
  recaidas?: RiesgoRecaida[];
  entrenamientos?: Record<string, string>;
  mentores?: Record<string, string>;
  sesionesEntrenamiento?: Record<string, number>;
  /** Bloque D (v8): agentes contratados esta temporada. */
  agentesContratados?: string[];
  /** Cláusulas de recompra activas. */
  recompra?: ClausulaRecompra[];
  /** Porcentajes de reventa activos. */
  reventas?: PorcentajeReventa[];
  /** Inversiones en estadio y ciudad deportiva (Bloque D, D2). */
  inversiones?: Inversiones;
  /** Selección nacional: convocatorias (Bloque D, D3). */
  seleccion?: Seleccion;
  /** Bloque G: entrenador, dificultad y modo elegidos en el asistente. */
  entrenadorNombre?: string;
  entrenadorNacionalidad?: string;
  dificultad?: string;
  modoJuego?: string;
  modoObjetivo?: string;
  torneo?: TorneoRapido | null;
  notificacionesLeidas?: string[];
}

/** Torneo rápido de 16 equipos (Bloque G, Punto 4). */
export interface TorneoRapido {
  participantes: string[];
  vivos: string[];
  ronda: number;
  campeon: string | null;
  eliminado: boolean;
  ultimoResultado: string | null;
  jugados: number;
}

/** Datos del asistente de nueva carrera (Bloque G, Punto 3). */
export interface ConfigCarrera {
  entrenadorNombre: string;
  entrenadorNacionalidad: string;
  dificultad: string;
  modo: string;
  liga: "primera" | "segunda";
}

export interface Convocado {
  jugadorId: string;
  nombre: string;
  pais: string;
  riesgoPct: number;
  lesionado: boolean;
}

export interface Convocatoria {
  jornada: number;
  jugadores: Convocado[];
}

export interface Seleccion {
  convocados: Convocado[];
  historial: Convocatoria[];
  ventanasProcesadas: number[];
}

export interface SeleccionVista {
  ventanas: number[];
  proxima: number | null;
  convocados: Convocado[];
  historial: Convocatoria[];
}

export interface Obra {
  nivelObjetivo: number;
  temporadasRestantes: number;
}

export interface Inversiones {
  estadioNivel: number;
  ciudadNivel: number;
  estadioObra: Obra | null;
  ciudadObra: Obra | null;
}

export interface ObraVista {
  tipo: string;
  nivel: number;
  maxNivel: number;
  nivelObjetivo: number;
  temporadasRestantes: number;
  costeSiguiente: number;
  aforoActual: number;
  aforoSiguiente: number;
  efecto: string;
}

export interface InversionesVista {
  estadio: ObraVista;
  ciudad: ObraVista;
  presupuesto: number;
}

export interface ClausulaRecompra {
  jugadorId: string;
  jugadorNombre: string;
  equipoId: string;
  precio: number;
  temporadaFin: number;
}

export interface PorcentajeReventa {
  jugadorId: string;
  jugadorNombre: string;
  porcentaje: number;
}

export interface Agente {
  id: string;
  nombre: string;
  posicion: string;
  coste: number;
  descuentoPct: number;
  contratado: boolean;
}

export interface MercadoExtraVista {
  agentes: Agente[];
  recompra: ClausulaRecompra[];
  reventas: PorcentajeReventa[];
  presupuesto: number;
  ventanaAbierta: boolean;
}

export interface Staff {
  cuerpoMedico: number;
  entrenadorPorteros: number;
  preparadorFisico: number;
  analista: number;
}

export interface LesionDetalle {
  jugadorId: string;
  jugadorNombre: string;
  tipo: string;
  jornadasTotales: number;
  jornadaLesion: number;
  recaida: boolean;
}

export interface RiesgoRecaida {
  jugadorId: string;
  tipo: string;
  hastaJornada: number;
}

export interface RolStaff {
  id: string;
  nombre: string;
  descripcion: string;
  efecto: string;
  nivel: number;
  maxNivel: number;
  costeSiguiente: number;
}

export interface EntrenamientoVista {
  jugadorId: string;
  nombre: string;
  edad: number;
  posicion: string;
  valoracion: number;
  foco: string;
  mentorId: string;
  mentorNombre: string;
  sesiones: number;
}

export interface MentorVista {
  id: string;
  nombre: string;
  edad: number;
  valoracion: number;
}

export interface ClubVista {
  staff: RolStaff[];
  lesiones: LesionDetalle[];
  entrenamientos: EntrenamientoVista[];
  mentores: MentorVista[];
  presupuesto: number;
  jornada: number;
}

export interface PuntoReplay {
  x: number;
  y: number;
}

export interface JugadorReplay {
  x: number;
  y: number;
  equipo: number;
  nombre: string;
  dorsal: number;
  posicion: string;
}

export interface MomentoReplay {
  indice: number;
  minuto: number;
  tipo: string;
  equipo: string;
  jugador: string;
  golesLocal: number;
  golesVisitante: number;
  descripcion: string;
  camino: PuntoReplay[];
  jugadores: JugadorReplay[];
}

export interface ReplayPartido {
  jornada: number;
  localNombre: string;
  localCorto: string;
  localColor: string;
  visitanteNombre: string;
  visitanteCorto: string;
  visitanteColor: string;
  momentos: MomentoReplay[];
}

export interface Pizarra {
  presion: number;
  anchura: number;
  lineaDefensiva: number;
  balonParado: number;
  ordenes: Record<string, string>;
}

export interface LineaFuerza {
  nombre: string;
  propio: number;
  rival: number;
}

export interface JugadorProbable {
  nombre: string;
  posicion: string;
  valoracion: number;
  dorsal: number;
}

export interface Debilidad {
  titulo: string;
  detalle: string;
}

export interface PlanOpcion {
  id: string;
  etiqueta: string;
  descripcion: string;
  efecto: string;
}

export interface InformeRival {
  jornada: number;
  rivalId: string;
  rivalNombre: string;
  rivalCorto: string;
  colorRival: string;
  enCasa: boolean;
  lineas: LineaFuerza[];
  formaPropia: string[];
  formaRival: string[];
  alineacionProbable: JugadorProbable[];
  debilidades: Debilidad[];
  planActual: string;
  planes: PlanOpcion[];
  probabilidadVictoria: number;
}

export interface ObjetivosTemporada {
  posicion: number;
  presupuestoMeta: number;
  minutosCanteraMeta: number;
}

export interface ProgresoObjetivos {
  posicionActual: number;
  posicionObjetivo: number;
  posicionPct: number;
  presupuestoActual: number;
  presupuestoMeta: number;
  presupuestoPct: number;
  minutosCantera: number;
  minutosCanteraMeta: number;
  minutosCanteraPct: number;
  cumplidos: number;
  objetivoCumplido: boolean;
}

export interface Despido {
  temporada: number;
  jornada: number;
  motivo: string;
}

export interface OfertaClub {
  id: string;
  equipoId: string;
  equipoNombre: string;
  nivel: number;
  mensaje: string;
}

export interface GrupoVestuario {
  nombre: string;
  lider: string;
  tamano: number;
  moral: number;
  jugadores: string[];
}

export interface ConflictoVestuario {
  tipoConflicto: string;
  jugador: string;
  descripcion: string;
  gravedad: number;
}

export interface Vestuario {
  capitan: string;
  segundo: string;
  moral: number;
  grupos: GrupoVestuario[];
  conflictos: ConflictoVestuario[];
  efectoMoral: number;
}

export interface OpcionPrensa {
  id: string;
  etiqueta: string;
  consecuencia: string;
  moral: number;
  confianza: number;
  aficion: number;
}

export interface RuedaPrensa {
  id: string;
  jornada: number;
  pregunta: string;
  opciones: OpcionPrensa[];
}

export interface Leyenda {
  nombre: string;
  temporada: number;
  logro: string;
  valor: number;
}

export interface CamisetaRetirada {
  dorsal: number;
  nombre: string;
  temporada: number;
}

export interface HitoTemporada {
  temporada: number;
  posicion: number;
  puntos: number;
  campeon: string;
  maximoGoleador: string;
  goles: number;
}

export interface SalonFama {
  leyendas: Leyenda[];
  camisetas: CamisetaRetirada[];
  lineaTiempo: HitoTemporada[];
  palmares: string[];
  logros: string[];
}

export interface CarreraVista {
  objetivos: ObjetivosTemporada;
  progreso: ProgresoObjetivos;
  confianza: number;
  moral: number;
  aficion: number;
  destituido: boolean;
  despido: Despido | null;
  ofertasClub: OfertaClub[];
  vestuario: Vestuario;
  prensa: RuedaPrensa | null;
  salon: SalonFama;
}

export interface CanteraJugador {
  jugador: Player;
  potencial: number;
}

export interface Cesion {
  jugador: Player;
  equipoDestinoId: string;
  equipoDestinoNombre: string;
  jornadaInicio: number;
  tarifa: number;
}

export interface CandidatoOjeo {
  jugador: Player;
  potencial: number;
  coste: number;
}

export interface InformeOjeo {
  id: string;
  posicion: Position;
  edadMaxima: number;
  coste: number;
  aciertoPct: number;
  candidatos: CandidatoOjeo[];
}

export interface ResultadoAcademia {
  ok: boolean;
  error: string | null;
  season: Season | null;
}

export interface ResultadoRenovacion {
  ok: boolean;
  aceptada: boolean;
  mensaje: string;
  season: Season | null;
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
  taquilla: number;
  patrocinio: number;
  derechosTv: number;
  gastosSalarios: number;
  objetivo: string;
  objetivoCumplido: boolean;
  confianzaDirectiva: number;
  moral: number;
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
  clausula?: number;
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
  formacion?: string;
  estilo?: string;
  ciudad?: string;
  colorSecundario?: string;
  camisetaLocalPrincipal?: string;
  camisetaLocalSecundaria?: string;
  camisetaLocalPatron?: string;
  camisetaVisitantePrincipal?: string;
  camisetaVisitanteSecundaria?: string;
  camisetaVisitantePatron?: string;
  escudoForma?: string;
  /** Archivo en public/escudos/ (p. ej. "rma.svg"); vacío = procedural. */
  escudoArchivo?: string;
  estadio?: string;
  aforo?: number;
  patrocinador?: string;
}
