import type { ConfigCarrera, MarketFilters, Pizarra, Season } from "./types";

export type Vista =
  | "inicio"
  | "panel"
  | "plantilla"
  | "mercado"
  | "tabla"
  | "calendario"
  | "historial"
  | "fin-temporada"
  | "partido"
  | "carrera"
  | "mas";

/** Único objeto de estado de la aplicación. */
export interface AppState {
  equipoId: string;
  season: Season | null;
  vista: Vista;
  jugadorId: string | null;
  jugadorMercadoId: string | null;
  ventaPendienteId: string | null;
  filtrosMercado: MarketFilters;
  paginaMercado: number;
  mensaje: string | null;
  /** Verdadero mientras el Web Worker simula. */
  ocupado: boolean;
  /** Duración en milisegundos de la última simulación. */
  ultimaSimulacionMs: number | null;
  /** Reto diario activo (semilla fija del día). */
  retoDiario: { fecha: string; seed: number } | null;
  /** Simulación por tandas en curso (Bloque G P5) y pausa solicitada. */
  simulandoTandas: boolean;
  pausaSolicitada: boolean;
  /** Datos del último fichaje para descargar su ficha PNG. */
  ultimoFichaje: {
    nombre: string;
    posicion: string;
    valoracion: number;
    equipoNombre: string;
    equipoColor: string;
    precio: number;
  } | null;
}

export interface AccionesVista {
  elegirEquipo: (equipoId: string) => void;
  empezarTemporada: (
    equipoId: string,
    seed: number,
    config?: ConfigCarrera,
  ) => void;
  continuarRanura: (ranuraId: string) => void;
  duplicarRanura: (ranuraId: string) => void;
  borrarRanura: (ranuraId: string) => void;
  jugarTorneo: () => void;
  marcarNotificacionLeida: (notificacionId: string) => void;
  marcarNotificacionesLeidas: (ids: string[]) => void;
  fijarDificultad: (dificultad: string) => void;
  simularJornada: () => void;
  simularTemporada: () => void;
  simularHastaProximo: () => void;
  simularTemporadaConPausa: () => void;
  pausarSimulacion: () => void;
  navegar: (vista: Vista) => void;
  seleccionarJugador: (jugadorId: string | null) => void;
  seleccionarJugadorMercado: (jugadorId: string | null) => void;
  comprarJugador: (jugadorId: string) => void;
  pagarClausula: (jugadorId: string) => void;
  aceptarOferta: (ofertaId: string) => void;
  rechazarOferta: (ofertaId: string) => void;
  venderJugador: (jugadorId: string) => void;
  confirmarVenta: (jugadorId: string | null) => void;
  continuarPartida: () => void;
  nuevaPartida: () => void;
  guardarAhora: () => void;
  exportarPartida: () => void;
  importarPartidaArchivo: (archivo: File) => void;
  empezarSiguienteTemporada: () => void;
  cambiarTactica: (formacion: string, estilo: string) => void;
  resolverDecision: (opcionId: string) => void;
  empezarRetoDiario: (equipoId: string, seed: number) => void;
  subirCanterano: (youthId: string) => void;
  cederJugador: (jugadorId: string) => void;
  enviarOjeador: (posicion: string, edadMaxima: number, potencialMinimo: number) => void;
  ficharOjeado: (informeId: string, candidatoId: string) => void;
  renovarContrato: (jugadorId: string, salario: number, anos: number) => void;
  cambiarIdiomaApp: (idioma: "es" | "en") => void;
  responderPrensa: (opcionId: string) => void;
  aceptarOfertaClub: (equipoId: string) => void;
  elegirPlanPartido: (plan: string) => void;
  guardarPizarra: (pizarra: Pizarra) => void;
  aplicarAjusteDirecto: (
    minuto: number,
    saleId: string | null,
    entraId: string | null,
    ajuste: string,
  ) => void;
  mejorarStaff: (rol: string) => void;
  fijarEntrenamiento: (jugadorId: string, foco: string) => void;
  fijarMentor: (jugadorId: string, mentorId: string) => void;
  contratarAgente: (agenteId: string) => void;
  ejecutarRecompra: (jugadorId: string) => void;
  ejecutarTrueque: (saleId: string, entraId: string, dinero: number) => void;
  invertirObra: (tipo: string) => void;
}

export function crearEstadoInicial(equipoId: string): AppState {
  return {
    equipoId,
    season: null,
    vista: "inicio",
    jugadorId: null,
    jugadorMercadoId: null,
    ventaPendienteId: null,
    filtrosMercado: {
      posicion: null,
      valoracionMinima: null,
      valoracionMaxima: null,
      edadMaxima: null,
      precioMaximo: null,
      texto: null,
    },
    paginaMercado: 0,
    mensaje: null,
    ocupado: false,
    ultimaSimulacionMs: null,
    retoDiario: null,
    simulandoTandas: false,
    pausaSolicitada: false,
    ultimoFichaje: null,
  };
}
