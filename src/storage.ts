import type {
  Fixture,
  HistoryEntry,
  MatchdayResult,
  Player,
  Position,
  Season,
  Team,
} from "./types";
import type { Idioma } from "./i18n";


export const SAVE_VERSION = 8;
const CLAVE_GUARDADO = "laliga-simulator-save-v8";
/// Claves anteriores: se leen para migrar partidas antiguas.
const CLAVES_LEGACY = [
  "laliga-simulator-save-v7",
  "laliga-simulator-save-v6",
  "laliga-simulator-save-v5",
  "laliga-simulator-save-v4",
  "laliga-simulator-save-v3",
  "laliga-simulator-save-v2",
  "laliga-simulator-save-v1",
];
const POSICIONES: Position[] = ["POR", "DEF", "MED", "DEL"];

export interface SaveData {
  version: number;
  equipoId: string;
  season: Season;
  idioma: Idioma;
}

function localStorageSeguro(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim() !== "" ? valor : null;
}

function numero(valor: unknown): number | null {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

function errorValidacion(mensaje: string): Error {
  return new Error(`Partida no válida: ${mensaje}`);
}

function validarJugador(valor: unknown, contexto: string): Player {
  if (!esRegistro(valor)) {
    throw errorValidacion(`${contexto} no es un jugador válido.`);
  }
  const posicion = texto(valor.posicion);
  if (!posicion || !(POSICIONES as string[]).includes(posicion)) {
    throw errorValidacion(`${contexto} tiene una posición no válida.`);
  }

  const requeridos: Array<[string, unknown]> = [
    ["edad", valor.edad],
    ["valoracionGeneral", valor.valoracionGeneral],
    ["ritmo", valor.ritmo],
    ["tiro", valor.tiro],
    ["pase", valor.pase],
    ["regate", valor.regate],
    ["defensa", valor.defensa],
    ["fisico", valor.fisico],
    ["valorMercado", valor.valorMercado],
    ["salarioAnual", valor.salarioAnual],
    ["anosContratoRestantes", valor.anosContratoRestantes],
  ];
  for (const [campo, dato] of requeridos) {
    if (numero(dato) === null) {
      throw errorValidacion(`${contexto} no tiene un valor válido en ${campo}.`);
    }
  }

  const id = texto(valor.id);
  const nombre = texto(valor.nombre);
  if (!id || !nombre) {
    throw errorValidacion(`${contexto} no tiene id o nombre.`);
  }

  return {
    id,
    nombre,
    posicion: posicion as Position,
    edad: valor.edad as number,
    valoracionGeneral: valor.valoracionGeneral as number,
    ritmo: valor.ritmo as number,
    tiro: valor.tiro as number,
    pase: valor.pase as number,
    regate: valor.regate as number,
    defensa: valor.defensa as number,
    fisico: valor.fisico as number,
    valorMercado: valor.valorMercado as number,
    salarioAnual: valor.salarioAnual as number,
    anosContratoRestantes: valor.anosContratoRestantes as number,
    forma: numero(valor.forma) ?? 70,
    cansancio: numero(valor.cansancio) ?? 0,
    lesionJornadasRestantes: numero(valor.lesionJornadasRestantes) ?? 0,
    nacionalidad: texto(valor.nacionalidad) ?? "N/D",
    dorsal: numero(valor.dorsal) ?? 0,
    ficticio: valor.ficticio === true,
    clausulaRescision: numero(valor.clausulaRescision) ?? 0,
    sancionJornadas: numero(valor.sancionJornadas) ?? 0,
    amarillasTemporada: numero(valor.amarillasTemporada) ?? 0,
    valorHistorial: Array.isArray(valor.valorHistorial)
      ? (valor.valorHistorial as unknown[]).filter(
          (x): x is number => numero(x) !== null,
        )
      : [],
  };
}

function validarEquipo(valor: unknown, indice: number): Team {
  const contexto = `el equipo ${indice + 1}`;
  if (!esRegistro(valor)) {
    throw errorValidacion(`${contexto} no es válido.`);
  }
  const id = texto(valor.id);
  const nombre = texto(valor.nombre);
  const nombreCorto = texto(valor.nombreCorto);
  const colorPrincipal = texto(valor.colorPrincipal);
  if (!id || !nombre || !nombreCorto || !colorPrincipal) {
    throw errorValidacion(`${contexto} no tiene id, nombre o color.`);
  }
  if (!Array.isArray(valor.jugadores)) {
    throw errorValidacion(`${contexto} no tiene jugadores.`);
  }
  const presupuesto = numero(valor.presupuestoFichajes);
  const tope = numero(valor.topeSalarial);
  const nivel = numero(valor.nivelGeneral);
  if (presupuesto === null || tope === null || nivel === null) {
    throw errorValidacion(`${contexto} no tiene cifras válidas.`);
  }

  return {
    id,
    nombre,
    nombreCorto,
    colorPrincipal,
    presupuestoFichajes: presupuesto,
    topeSalarial: tope,
    nivelGeneral: nivel,
    jugadores: valor.jugadores.map((j, i) =>
      validarJugador(j, `${contexto}, jugador ${i + 1}`),
    ),
    formacion: texto(valor.formacion) ?? "4-3-3",
    estilo: texto(valor.estilo) ?? "equilibrado",
    ciudad: texto(valor.ciudad) ?? "",
    colorSecundario: texto(valor.colorSecundario) ?? "",
    camisetaLocalPrincipal: texto(valor.camisetaLocalPrincipal) ?? "",
    camisetaLocalSecundaria: texto(valor.camisetaLocalSecundaria) ?? "",
    camisetaLocalPatron: texto(valor.camisetaLocalPatron) ?? "",
    camisetaVisitantePrincipal: texto(valor.camisetaVisitantePrincipal) ?? "",
    camisetaVisitanteSecundaria: texto(valor.camisetaVisitanteSecundaria) ?? "",
    camisetaVisitantePatron: texto(valor.camisetaVisitantePatron) ?? "",
    escudoForma: texto(valor.escudoForma) ?? "",
    escudoArchivo: texto(valor.escudoArchivo) ?? "",
    estadio: texto(valor.estadio) ?? "",
    aforo: numero(valor.aforo) ?? 0,
    patrocinador: texto(valor.patrocinador) ?? "",
  };
}

function validarResultado(valor: unknown, indice: number): MatchdayResult {
  const contexto = `el resultado ${indice + 1}`;
  if (!esRegistro(valor) || !esRegistro(valor.resultado)) {
    throw errorValidacion(`${contexto} no es válido.`);
  }
  const jornada = numero(valor.jornada);
  const localId = texto(valor.localId);
  const visitanteId = texto(valor.visitanteId);
  const golesLocal = numero(valor.resultado.golesLocal);
  const golesVisitante = numero(valor.resultado.golesVisitante);
  if (
    jornada === null ||
    !localId ||
    !visitanteId ||
    golesLocal === null ||
    golesVisitante === null
  ) {
    throw errorValidacion(`${contexto} no tiene jornada, equipos o goles válidos.`);
  }

  return {
    jornada,
    localId,
    visitanteId,
    resultado: {
      golesLocal,
      golesVisitante,
      golesEsperadosLocal: numero(valor.resultado.golesEsperadosLocal) ?? 0,
      golesEsperadosVisitante:
        numero(valor.resultado.golesEsperadosVisitante) ?? 0,
      eventos: Array.isArray(valor.resultado.eventos)
        ? (valor.resultado.eventos as MatchdayResult["resultado"]["eventos"])
        : [],
      jugadores: Array.isArray(valor.resultado.jugadores)
        ? (valor.resultado.jugadores as string[])
        : [],
      lesiones: Array.isArray(valor.resultado.lesiones)
        ? (valor.resultado.lesiones as string[])
        : [],
      narracion: Array.isArray(valor.resultado.narracion)
        ? (valor.resultado.narracion as NonNullable<
            MatchdayResult["resultado"]["narracion"]
          >)
        : [],
      tarjetasLocal: numero(valor.resultado.tarjetasLocal) ?? 0,
      tarjetasVisitante: numero(valor.resultado.tarjetasVisitante) ?? 0,
      rojasLocal: numero(valor.resultado.rojasLocal) ?? 0,
      rojasVisitante: numero(valor.resultado.rojasVisitante) ?? 0,
      penaltisLocal: numero(valor.resultado.penaltisLocal) ?? 0,
      penaltisVisitante: numero(valor.resultado.penaltisVisitante) ?? 0,
      cornersLocal: numero(valor.resultado.cornersLocal) ?? 0,
      cornersVisitante: numero(valor.resultado.cornersVisitante) ?? 0,
      posesionLocal: numero(valor.resultado.posesionLocal) ?? 50,
    },
  };
}

function validarHistorial(valor: unknown): HistoryEntry[] {
  if (valor === undefined || valor === null) {
    return [];
  }
  if (!Array.isArray(valor)) {
    throw errorValidacion("el historial no es una lista.");
  }
  return valor.map((entrada, indice) => {
    if (!esRegistro(entrada)) {
      throw errorValidacion(`la entrada ${indice + 1} del historial no es válida.`);
    }
    const campos = [
      entrada.temporada,
      entrada.posicion,
      entrada.puntos,
      entrada.golesFavor,
      entrada.golesContra,
      entrada.maximoGoles,
      entrada.presupuestoFinal,
    ];
    if (campos.some((c) => numero(c) === null)) {
      throw errorValidacion(`la entrada ${indice + 1} del historial no tiene cifras válidas.`);
    }
    return {
      temporada: entrada.temporada as number,
      posicion: entrada.posicion as number,
      puntos: entrada.puntos as number,
      golesFavor: entrada.golesFavor as number,
      golesContra: entrada.golesContra as number,
      campeonId: typeof entrada.campeonId === "string" ? entrada.campeonId : "",
      campeonNombre:
        typeof entrada.campeonNombre === "string" ? entrada.campeonNombre : "",
      maximoGoleador:
        typeof entrada.maximoGoleador === "string" ? entrada.maximoGoleador : "",
      maximoGoleadorEquipoId:
        typeof entrada.maximoGoleadorEquipoId === "string"
          ? entrada.maximoGoleadorEquipoId
          : "",
      maximoGoles: entrada.maximoGoles as number,
      presupuestoFinal: entrada.presupuestoFinal as number,
    };
  });
}

function validarSaveData(valor: unknown): SaveData {
  if (!esRegistro(valor)) {
    throw errorValidacion("el archivo no contiene una partida.");
  }
  // Migración: las partidas de versiones anteriores se aceptan y se
  // completan con los campos nuevos (tácticas, moral, noticias, cantera...).
  if (
    typeof valor.version !== "number" ||
    valor.version < 1 ||
    valor.version > SAVE_VERSION
  ) {
    throw new Error(
      `Versión de partida no compatible: se esperaba la ${SAVE_VERSION} y el archivo es la ${String(valor.version ?? "desconocida")}.`,
    );
  }
  const equipoId = texto(valor.equipoId);
  if (!equipoId) {
    throw errorValidacion("falta el equipo elegido.");
  }
  if (!esRegistro(valor.season)) {
    throw errorValidacion("falta la temporada guardada.");
  }
  const seasonRaw = valor.season;

  if (!Array.isArray(seasonRaw.equipos) || seasonRaw.equipos.length !== 20) {
    throw errorValidacion("la temporada debe tener 20 equipos.");
  }
  if (!Array.isArray(seasonRaw.calendario) || !Array.isArray(seasonRaw.resultados)) {
    throw errorValidacion("faltan el calendario o los resultados.");
  }
  const jornadaActual = numero(seasonRaw.jornadaActual);
  const semillaBase = numero(seasonRaw.semillaBase);
  if (
    jornadaActual === null ||
    jornadaActual < 1 ||
    jornadaActual > 39 ||
    semillaBase === null
  ) {
    throw errorValidacion("la jornada o la semilla no son válidas.");
  }

  const calendario: Fixture[] = seasonRaw.calendario.map((f, i) => {
    if (!esRegistro(f)) {
      throw errorValidacion(`el partido ${i + 1} del calendario no es válido.`);
    }
    const jornada = numero(f.jornada);
    const localId = texto(f.localId);
    const visitanteId = texto(f.visitanteId);
    if (jornada === null || !localId || !visitanteId) {
      throw errorValidacion(`el partido ${i + 1} del calendario no es válido.`);
    }
    return { jornada, localId, visitanteId };
  });

  return {
    version: SAVE_VERSION,
    equipoId,
    idioma: valor.idioma === "en" ? "en" : "es",
    season: {
      equipos: seasonRaw.equipos.map((e, i) => validarEquipo(e, i)),
      calendario,
      jornadaActual,
      resultados: seasonRaw.resultados.map((r, i) => validarResultado(r, i)),
      semillaBase,
      equipoUsuarioId:
        texto(seasonRaw.equipoUsuarioId) ?? equipoId,
      ventanasIaAplicadas: Array.isArray(seasonRaw.ventanasIaAplicadas)
        ? (seasonRaw.ventanasIaAplicadas as number[])
        : [],
      historial: validarHistorial(seasonRaw.historial),
      moral: numero(seasonRaw.moral) ?? 70,
      confianzaDirectiva: numero(seasonRaw.confianzaDirectiva) ?? 60,
      decisionPendiente:
        (seasonRaw.decisionPendiente as Season["decisionPendiente"]) ?? null,
      noticias: Array.isArray(seasonRaw.noticias)
        ? (seasonRaw.noticias as Season["noticias"])
        : [],
      eventosUsados: Array.isArray(seasonRaw.eventosUsados)
        ? (seasonRaw.eventosUsados as string[])
        : [],
      capitan: texto(seasonRaw.capitan) ?? "",
      copa: (seasonRaw.copa as Season["copa"]) ?? null,
      continental:
        (seasonRaw.continental as Season["continental"]) ?? null,
      descontentos: Array.isArray(seasonRaw.descontentos)
        ? (seasonRaw.descontentos as string[])
        : [],
      temporadaNumero: numero(seasonRaw.temporadaNumero) ?? 1,
      logros: Array.isArray(seasonRaw.logros)
        ? (seasonRaw.logros as string[])
        : [],
      palmares: Array.isArray(seasonRaw.palmares)
        ? (seasonRaw.palmares as string[])
        : [],
      cantera: Array.isArray(seasonRaw.cantera)
        ? (seasonRaw.cantera as Season["cantera"])
        : [],
      cesiones: Array.isArray(seasonRaw.cesiones)
        ? (seasonRaw.cesiones as Season["cesiones"])
        : [],
      ojeos: Array.isArray(seasonRaw.ojeos)
        ? (seasonRaw.ojeos as Season["ojeos"])
        : [],
      idioma: seasonRaw.idioma === "en" ? "en" : valor.idioma === "en" ? "en" : "es",
      ofertas: Array.isArray(seasonRaw.ofertas)
        ? (seasonRaw.ofertas as Season["ofertas"])
        : [],
      ofertasClave: numero(seasonRaw.ofertasClave),
      supercopa: (seasonRaw.supercopa as Season["supercopa"]) ?? null,
      segunda: (seasonRaw.segunda as Season["segunda"]) ?? null,
      premios: (seasonRaw.premios as Season["premios"]) ?? null,
      // Bloque A (guardado v5): carrera y directiva. Con valores por
      // defecto si la partida viene de v1-v4.
      objetivos:
        (seasonRaw.objetivos as Season["objetivos"]) ?? null,
      minutosCantera: numero(seasonRaw.minutosCantera) ?? 0,
      aficion: numero(seasonRaw.aficion) ?? 65,
      prensa: (seasonRaw.prensa as Season["prensa"]) ?? null,
      prensaUsadas: Array.isArray(seasonRaw.prensaUsadas)
        ? (seasonRaw.prensaUsadas as string[])
        : [],
      despido: (seasonRaw.despido as Season["despido"]) ?? null,
      ofertasClub: Array.isArray(seasonRaw.ofertasClub)
        ? (seasonRaw.ofertasClub as Season["ofertasClub"])
        : [],
      camisetasRetiradas: Array.isArray(seasonRaw.camisetasRetiradas)
        ? (seasonRaw.camisetasRetiradas as Season["camisetasRetiradas"])
        : [],
      // Bloque B (guardado v6): plan de partido.
      planPartido:
        typeof seasonRaw.planPartido === "string" ? seasonRaw.planPartido : null,
      planJornada: numero(seasonRaw.planJornada),
      // Pizarra avanzada (Bloque B): opcional dentro de v6.
      pizarra: validarPizarra(seasonRaw.pizarra),
      // Bloque C (guardado v7): cuerpo técnico, lesiones y entrenamiento.
      staff: validarStaff(seasonRaw.staff),
      lesiones: Array.isArray(seasonRaw.lesiones)
        ? (seasonRaw.lesiones as Season["lesiones"])
        : [],
      recaidas: Array.isArray(seasonRaw.recaidas)
        ? (seasonRaw.recaidas as Season["recaidas"])
        : [],
      entrenamientos: registroTextos(seasonRaw.entrenamientos),
      mentores: registroTextos(seasonRaw.mentores),
      sesionesEntrenamiento: registroNumeros(seasonRaw.sesionesEntrenamiento),
      // Bloque D (guardado v8): mercado con agentes, inversiones y selección.
      agentesContratados: Array.isArray(seasonRaw.agentesContratados)
        ? (seasonRaw.agentesContratados as unknown[]).filter(
            (a): a is string => typeof a === "string",
          )
        : [],
      recompra: Array.isArray(seasonRaw.recompra)
        ? validarRecompra(seasonRaw.recompra)
        : [],
      reventas: Array.isArray(seasonRaw.reventas)
        ? validarReventas(seasonRaw.reventas)
        : [],
      inversiones: validarInversiones(seasonRaw.inversiones),
      seleccion: validarSeleccion(seasonRaw.seleccion),
      // Bloque G (v8, con defectos): entrenador, dificultad y modo.
      entrenadorNombre: texto(seasonRaw.entrenadorNombre) ?? "",
      entrenadorNacionalidad: texto(seasonRaw.entrenadorNacionalidad) ?? "",
      dificultad: ["facil", "normal", "dificil", "leyenda"].includes(
        String(seasonRaw.dificultad ?? ""),
      )
        ? String(seasonRaw.dificultad)
        : "normal",
      modoJuego: [
        "clasica",
        "reto-segunda",
        "salvar-equipo",
        "solo-cantera",
        "presupuesto-cero",
        "leyenda",
        "reto-diario",
        "torneo-rapido",
      ].includes(String(seasonRaw.modoJuego ?? ""))
        ? String(seasonRaw.modoJuego)
        : "clasica",
      modoObjetivo: texto(seasonRaw.modoObjetivo) ?? "",
      torneo: validarTorneo(seasonRaw.torneo),
      notificacionesLeidas: Array.isArray(seasonRaw.notificacionesLeidas)
        ? (seasonRaw.notificacionesLeidas as unknown[]).filter(
            (x): x is string => typeof x === "string",
          )
        : [],
    },
  };
}

function validarTorneo(valor: unknown): Season["torneo"] {
  if (!esRegistro(valor)) {
    return null;
  }
  const lista = (v: unknown): string[] =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string")
      : [];
  return {
    participantes: lista(valor.participantes),
    vivos: lista(valor.vivos),
    ronda: Math.max(0, Math.round(numero(valor.ronda) ?? 0)),
    campeon: texto(valor.campeon),
    eliminado: valor.eliminado === true,
    ultimoResultado: texto(valor.ultimoResultado),
    jugados: Math.max(0, Math.round(numero(valor.jugados) ?? 0)),
  };
}

function validarConvocado(valor: unknown): NonNullable<Season["seleccion"]>["convocados"][number] | null {
  if (!esRegistro(valor)) return null;
  const jugadorId = texto(valor.jugadorId);
  if (!jugadorId) return null;
  return {
    jugadorId,
    nombre: texto(valor.nombre) ?? "",
    pais: texto(valor.pais) ?? "",
    riesgoPct: Math.max(0, Math.min(100, Math.round(numero(valor.riesgoPct) ?? 0))),
    lesionado: valor.lesionado === true,
  };
}

function validarSeleccion(valor: unknown): NonNullable<Season["seleccion"]> {
  const convocados = (bruto: unknown): NonNullable<Season["seleccion"]>["convocados"] => {
    if (!Array.isArray(bruto)) return [];
    const lista: NonNullable<Season["seleccion"]>["convocados"] = [];
    for (const item of bruto) {
      const c = validarConvocado(item);
      if (c) lista.push(c);
    }
    return lista;
  };
  if (!esRegistro(valor)) {
    return { convocados: [], historial: [], ventanasProcesadas: [] };
  }
  const historial: NonNullable<Season["seleccion"]>["historial"] = [];
  if (Array.isArray(valor.historial)) {
    for (const item of valor.historial) {
      if (!esRegistro(item)) continue;
      const jornada = numero(item.jornada);
      if (jornada === null) continue;
      historial.push({ jornada, jugadores: convocados(item.jugadores) });
    }
  }
  return {
    convocados: convocados(valor.convocados),
    historial,
    ventanasProcesadas: Array.isArray(valor.ventanasProcesadas)
      ? valor.ventanasProcesadas.filter((v): v is number => numero(v) !== null)
      : [],
  };
}

function validarObra(valor: unknown): { nivelObjetivo: number; temporadasRestantes: number } | null {
  if (!esRegistro(valor)) return null;
  const objetivo = numero(valor.nivelObjetivo);
  const restantes = numero(valor.temporadasRestantes);
  if (objetivo === null || restantes === null) return null;
  return {
    nivelObjetivo: Math.max(1, Math.min(3, Math.round(objetivo))),
    temporadasRestantes: Math.max(1, Math.round(restantes)),
  };
}

function validarInversiones(valor: unknown): NonNullable<Season["inversiones"]> {
  const nivel = (n: unknown): number => {
    const v = numero(n);
    return v === null ? 0 : Math.max(0, Math.min(3, Math.round(v)));
  };
  if (!esRegistro(valor)) {
    return {
      estadioNivel: 0,
      ciudadNivel: 0,
      estadioObra: null,
      ciudadObra: null,
    };
  }
  return {
    estadioNivel: nivel(valor.estadioNivel),
    ciudadNivel: nivel(valor.ciudadNivel),
    estadioObra: validarObra(valor.estadioObra),
    ciudadObra: validarObra(valor.ciudadObra),
  };
}

function validarRecompra(valor: unknown[]): NonNullable<Season["recompra"]> {
  const lista: NonNullable<Season["recompra"]> = [];
  for (const item of valor) {
    if (!esRegistro(item)) continue;
    const jugadorId = texto(item.jugadorId);
    if (!jugadorId) continue;
    lista.push({
      jugadorId,
      jugadorNombre: texto(item.jugadorNombre) ?? "",
      equipoId: texto(item.equipoId) ?? "",
      precio: numero(item.precio) ?? 0,
      temporadaFin: numero(item.temporadaFin) ?? 1,
    });
  }
  return lista;
}

function validarReventas(valor: unknown[]): NonNullable<Season["reventas"]> {
  const lista: NonNullable<Season["reventas"]> = [];
  for (const item of valor) {
    if (!esRegistro(item)) continue;
    const jugadorId = texto(item.jugadorId);
    if (!jugadorId) continue;
    lista.push({
      jugadorId,
      jugadorNombre: texto(item.jugadorNombre) ?? "",
      porcentaje: numero(item.porcentaje) ?? 10,
    });
  }
  return lista;
}

function validarStaff(valor: unknown): NonNullable<Season["staff"]> {
  const nivel = (n: unknown): number => {
    const v = numero(n);
    return v === null ? 0 : Math.max(0, Math.min(3, Math.round(v)));
  };
  if (!esRegistro(valor)) {
    return {
      cuerpoMedico: 0,
      entrenadorPorteros: 0,
      preparadorFisico: 0,
      analista: 0,
    };
  }
  return {
    cuerpoMedico: nivel(valor.cuerpoMedico),
    entrenadorPorteros: nivel(valor.entrenadorPorteros),
    preparadorFisico: nivel(valor.preparadorFisico),
    analista: nivel(valor.analista),
  };
}

function registroTextos(valor: unknown): Record<string, string> {
  const resultado: Record<string, string> = {};
  if (esRegistro(valor)) {
    for (const [clave, texto] of Object.entries(valor)) {
      if (typeof texto === "string") {
        resultado[clave] = texto;
      }
    }
  }
  return resultado;
}

function registroNumeros(valor: unknown): Record<string, number> {
  const resultado: Record<string, number> = {};
  if (esRegistro(valor)) {
    for (const [clave, n] of Object.entries(valor)) {
      const v = numero(n);
      if (v !== null) {
        resultado[clave] = v;
      }
    }
  }
  return resultado;
}

function validarPizarra(valor: unknown): Season["pizarra"] {
  if (!esRegistro(valor)) {
    return null;
  }
  const acotar = (n: unknown): number => {
    const v = numero(n);
    return v === null ? 50 : Math.max(0, Math.min(100, v));
  };
  const ordenes: Record<string, string> = {};
  if (esRegistro(valor.ordenes)) {
    for (const [id, orden] of Object.entries(valor.ordenes)) {
      if (
        typeof orden === "string" &&
        ["equilibrado", "atacar", "defender"].includes(orden)
      ) {
        ordenes[id] = orden;
      }
    }
  }
  return {
    presion: acotar(valor.presion),
    anchura: acotar(valor.anchura),
    lineaDefensiva: acotar(valor.lineaDefensiva),
    balonParado: acotar(valor.balonParado),
    ordenes,
  };
}

export function guardarPartida(
  equipoId: string,
  season: Season,
  idioma: Idioma = "es",
): boolean {
  const almacenamiento = localStorageSeguro();
  if (!almacenamiento) {
    return false;
  }
  try {
    const datos: SaveData = { version: SAVE_VERSION, equipoId, season, idioma };
    almacenamiento.setItem(CLAVE_GUARDADO, JSON.stringify(datos));
    return true;
  } catch {
    return false;
  }
}

export function cargarPartida(): SaveData | null {
  const almacenamiento = localStorageSeguro();
  if (!almacenamiento) {
    return null;
  }
  try {
    let textoGuardado: string | null = null;
    for (const clave of [CLAVE_GUARDADO, ...CLAVES_LEGACY]) {
      textoGuardado = almacenamiento.getItem(clave);
      if (textoGuardado) {
        break;
      }
    }
    if (!textoGuardado) {
      return null;
    }
    return validarSaveData(JSON.parse(textoGuardado) as unknown);
  } catch {
    return null;
  }
}

export function hayPartidaGuardada(): boolean {
  return cargarPartida() !== null;
}

export function borrarPartida(): void {
  try {
    localStorageSeguro()?.removeItem(CLAVE_GUARDADO);
    for (const clave of CLAVES_LEGACY) {
      localStorageSeguro()?.removeItem(clave);
    }
  } catch {
    // Sin almacenamiento disponible no hay nada que borrar.
  }
}

// ===== Varias partidas (Bloque G, Punto 3) =====
// La partida principal sigue en CLAVE_GUARDADO (compatibilidad). Las copias
// viven en ranuras `laliga-simulator-slot-<id>` con índice en
// `laliga-simulator-saves-v8`. Cada ranura es una foto del momento en que
// se creó o duplicó; la partida principal se autosalva jornada a jornada.

const CLAVE_INDICE = "laliga-simulator-saves-v8";
const PREFIJO_RANURA = "laliga-simulator-slot-";

export interface PartidaGuardadaMeta {
  id: string;
  equipoId: string;
  equipoNombre: string;
  temporadaNumero: number;
  jornadaActual: number;
  entrenadorNombre: string;
  modoJuego: string;
  dificultad: string;
  esPrincipal: boolean;
}

function leerIndice(): string[] {
  try {
    const crudo = localStorageSeguro()?.getItem(CLAVE_INDICE);
    const datos = crudo ? (JSON.parse(crudo) as unknown) : [];
    return Array.isArray(datos)
      ? datos.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
}

function escribirIndice(ids: string[]): void {
  try {
    localStorageSeguro()?.setItem(CLAVE_INDICE, JSON.stringify(ids));
  } catch {
    // Sin almacenamiento no hay ranuras.
  }
}

function metaDe(datos: SaveData, id: string, esPrincipal: boolean): PartidaGuardadaMeta {
  const equipo = datos.season.equipos.find((e) => e.id === datos.equipoId);
  return {
    id,
    equipoId: datos.equipoId,
    equipoNombre: equipo?.nombre ?? datos.equipoId,
    temporadaNumero: datos.season.temporadaNumero ?? 1,
    jornadaActual: datos.season.jornadaActual,
    entrenadorNombre: datos.season.entrenadorNombre ?? "",
    modoJuego: datos.season.modoJuego ?? "clasica",
    dificultad: datos.season.dificultad ?? "normal",
    esPrincipal,
  };
}

/** Metadatos de la partida principal y de cada copia guardada. */
export function listarPartidasGuardadas(): PartidaGuardadaMeta[] {
  const metas: PartidaGuardadaMeta[] = [];
  const principal = cargarPartida();
  if (principal) {
    metas.push(metaDe(principal, "principal", true));
  }
  for (const id of leerIndice()) {
    try {
      const crudo = localStorageSeguro()?.getItem(`${PREFIJO_RANURA}${id}`);
      if (!crudo) continue;
      metas.push(metaDe(validarSaveData(JSON.parse(crudo) as unknown), id, false));
    } catch {
      // Ranura corrupta: se ignora en el listado.
    }
  }
  return metas;
}

/** Crea una copia nueva de la partida indicada y devuelve su id. */
export function guardarCopiaPartida(desdeId: string): string | null {
  const origen =
    desdeId === "principal"
      ? cargarPartida()
      : (() => {
          try {
            const crudo = localStorageSeguro()?.getItem(`${PREFIJO_RANURA}${desdeId}`);
            return crudo
              ? validarSaveData(JSON.parse(crudo) as unknown)
              : null;
          } catch {
            return null;
          }
        })();
  if (!origen) {
    return null;
  }
  const id = `ranura-${Date.now().toString(36)}-${leerIndice().length}`;
  try {
    localStorageSeguro()?.setItem(
      `${PREFIJO_RANURA}${id}`,
      JSON.stringify(origen),
    );
  } catch {
    return null;
  }
  escribirIndice([...leerIndice(), id]);
  return id;
}

/** Carga la partida principal ("principal") o una copia por id. */
export function cargarPartidaRanura(id: string): SaveData | null {
  if (id === "principal") {
    return cargarPartida();
  }
  try {
    const crudo = localStorageSeguro()?.getItem(`${PREFIJO_RANURA}${id}`);
    return crudo ? validarSaveData(JSON.parse(crudo) as unknown) : null;
  } catch {
    return null;
  }
}

/** Borra la partida principal o una copia. */
export function borrarPartidaRanura(id: string): void {
  if (id === "principal") {
    borrarPartida();
    return;
  }
  try {
    localStorageSeguro()?.removeItem(`${PREFIJO_RANURA}${id}`);
  } catch {
    // Sin almacenamiento no hay nada que borrar.
  }
  escribirIndice(leerIndice().filter((x) => x !== id));
}

export function exportarPartida(
  equipoId: string,
  season: Season,
  idioma: Idioma = "es",
): string {
  const datos: SaveData = { version: SAVE_VERSION, equipoId, season, idioma };
  return JSON.stringify(datos, null, 2);
}

export function importarPartida(textoJson: string): SaveData {
  let parsed: unknown;
  try {
    parsed = JSON.parse(textoJson) as unknown;
  } catch {
    throw new Error("El archivo seleccionado no es un JSON válido.");
  }
  return validarSaveData(parsed);
}
