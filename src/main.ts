import "./fuentes.css";
import { esColorClaro } from "./ui/escudo";
import "./style.css";
import "./design.css";
import { cargarEquiposExternos, loadTeams } from "./data";
import type { AccionesVista, AppState, Vista } from "./state";
import { crearEstadoInicial } from "./state";
import type {
  ConfigCarrera,
  ResultadoAcademia,
  ResultadoRenovacion,
  Season,
  TransferResult,
} from "./types";
import {
  borrarPartida,
  borrarPartidaRanura,
  cargarPartida,
  cargarPartidaRanura,
  exportarPartida as exportarPartidaTexto,
  guardarCopiaPartida,
  guardarPartida,
  importarPartida,
} from "./storage";
import {
  crearTemporada,
  simularJornada as simularJornadaMotor,
  simularTemporada as simularTemporadaMotor,
  siguienteTemporada,
} from "./engineClient";
import { pintarCalendario } from "./views/calendario";
import { pintarCarrera } from "./views/carrera";
import { pintarFinTemporada } from "./views/finTemporada";
import { pintarHistorial } from "./views/historial";
import { pintarInicio } from "./views/inicio";
import { pintarMercado } from "./views/mercado";
import { pintarPanel } from "./views/panel";
import { pintarPartido } from "./views/partido";
import { cancelarDirecto } from "./views/partido";
import { pintarPlantilla } from "./views/plantilla";
import { pintarTabla } from "./views/tabla";
import {
  pintarMas,
  guardarRecordModo,
  guardarResultadoReto,
  fechaHoy,
  seedDelDia,
} from "./views/mas";
import { resultadoModo } from "./ui/modoResultado";
import { aplicarEscudosPropios, cargarEscudosPropios } from "./ui/escudo";
import {
  cambiarIdioma,
  idiomaActual,
  observarTraduccion,
  t,
  traducirDOM,
} from "./i18n";
import { cargarMotor, motorListo } from "./motor";

const COLOR_ACENTO_POR_DEFECTO = "#3b82f6";
const TOTAL_JORNADAS = 38;

function obtenerElemento<T extends Element>(selector: string): T {
  const elemento = document.querySelector<T>(selector);
  if (!elemento) {
    throw new Error(`Falta el elemento ${selector}`);
  }
  return elemento;
}

const contenedorVista = obtenerElemento<HTMLElement>("#vista");
const navegacion = obtenerElemento<HTMLElement>("#navegacion");
const botonesNav =
  navegacion.querySelectorAll<HTMLButtonElement>(".nav-button");

let equipos = loadTeams();
const estado: AppState = crearEstadoInicial(equipos[0].id);

function colorAcento(): string {
  const equipo =
    estado.season?.equipos.find((e) => e.id === estado.equipoId) ??
    equipos.find((e) => e.id === estado.equipoId);
  const color = equipo?.colorPrincipal ?? COLOR_ACENTO_POR_DEFECTO;
  // En tema claro un acento casi blanco no se ve: se usa el verde del tema.
  if (
    document.documentElement.dataset.tema === "claro" &&
    esColorClaro(color)
  ) {
    return "#2f6a00";
  }
  return color;
}

function mostrarVista(): void {
  document.documentElement.style.setProperty("--acento", colorAcento());
  document.body.classList.toggle("ocupado", estado.ocupado);

  navegacion.hidden = estado.season === null;
  const destinoNav: Vista =
    estado.vista === "partido" || estado.vista === "fin-temporada"
      ? "panel"
      : estado.vista;
  for (const boton of botonesNav) {
    const activa = boton.dataset.vista === destinoNav;
    boton.classList.toggle("activa", activa);
    if (activa) {
      boton.setAttribute("aria-current", "page");
    } else {
      boton.removeAttribute("aria-current");
    }
  }

  cancelarDirecto();
  // Etiquetas de navegación según el idioma elegido.
  const etiquetasNav: Record<string, string> = {
    panel: "nav.panel",
    plantilla: "nav.plantilla",
    mercado: "nav.mercado",
    tabla: "nav.tabla",
    calendario: "nav.calendario",
    historial: "nav.historial",
    mas: "nav.mas",
  };
  for (const boton of botonesNav) {
    const clave = etiquetasNav[boton.dataset.vista ?? ""];
    const span = boton.querySelector("span");
    if (clave && span) {
      span.textContent = t(clave);
    }
  }
  document.documentElement.lang = idiomaActual();
  document.getElementById("simular-cabecera")!.textContent = t("accion.simular");

  contenedorVista.classList.remove("vista-inicio");
  contenedorVista.replaceChildren();
  switch (estado.vista) {
    case "inicio":
      pintarInicio(contenedorVista, estado, acciones);
      break;
    case "panel":
      pintarPanel(contenedorVista, estado, acciones);
      break;
    case "plantilla":
      pintarPlantilla(contenedorVista, estado, acciones);
      break;
    case "mercado":
      pintarMercado(contenedorVista, estado, acciones);
      break;
    case "tabla":
      pintarTabla(contenedorVista, estado, acciones);
      break;
    case "calendario":
      pintarCalendario(contenedorVista, estado, acciones);
      break;
    case "historial":
      pintarHistorial(contenedorVista, estado, acciones);
      break;
    case "fin-temporada":
      pintarFinTemporada(contenedorVista, estado, acciones);
      break;
    case "partido":
      pintarPartido(contenedorVista, estado, acciones);
      break;
    case "carrera":
      pintarCarrera(contenedorVista, estado, acciones);
      break;
    case "mas":
      pintarMas(contenedorVista, estado, acciones);
      break;
  }

  // Traducción al inglés de todo lo pintado (si el idioma es inglés).
  traducirDOM(document.body);
  actualizarBotonTema();
  // Escudos propios de public/escudos/ (si los hay); si no, queda el procedural.
  aplicarEscudosPropios(document.body);
  animarCifras(contenedorVista);

  // En la pantalla de inicio no se roba el foco: el primer Tab debe llegar
  // al enlace «Saltar al contenido» (accesibilidad con teclado).
  if (estado.season) {
    contenedorVista.querySelector<HTMLElement>("h2")?.focus();
  }
}

/** Hace que las cifras principales cuenten desde 0 hasta su valor. */
function animarCifras(raiz: HTMLElement): void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }
  const selectores = ".fin-posicion strong, .club-nivel, .fin-stat strong, .cifra-grande";
  for (const elemento of raiz.querySelectorAll<HTMLElement>(selectores)) {
    if (elemento.dataset.animado === "1") {
      continue;
    }
    const texto = elemento.textContent?.trim() ?? "";
    if (!/^\d+$/.test(texto)) {
      continue;
    }
    const objetivo = Number(texto);
    if (objetivo <= 0) {
      continue;
    }
    elemento.dataset.animado = "1";
    const inicio = performance.now();
    const duracion = 650;
    const paso = (ahora: number) => {
      const avance = Math.min(1, (ahora - inicio) / duracion);
      const suavizado = 1 - Math.pow(1 - avance, 3);
      elemento.textContent = String(Math.round(objetivo * suavizado));
      if (avance < 1) {
        window.requestAnimationFrame(paso);
      } else {
        elemento.textContent = String(objetivo);
      }
    };
    elemento.textContent = "0";
    window.requestAnimationFrame(paso);
  }
}

function conCantera(season: Season): Season {
  try {
    return JSON.parse(motorListo().init_cantera(JSON.stringify(season))) as Season;
  } catch {
    return season;
  }
}

function conIdioma(season: Season): Season {
  season.idioma = idiomaActual();
  return season;
}

function refrescarVentana(season: Season): Season {
  try {
    return conIdioma(
      JSON.parse(motorListo().refresh_window(JSON.stringify(season))) as Season,
    );
  } catch {
    return season;
  }
}

function avisar(texto: string): void {
  estado.mensaje = texto;
  const region = document.querySelector<HTMLElement>("#anuncios");
  if (region) {
    region.textContent = "";
    window.setTimeout(() => {
      region.textContent = texto;
    }, 30);
  }
}

function registrarRetoSiTermino(): void {
  if (
    !estado.season ||
    !estado.retoDiario ||
    estado.season.jornadaActual <= TOTAL_JORNADAS
  ) {
    return;
  }
  try {
    const tabla = JSON.parse(
      motorListo().get_standings(JSON.stringify(estado.season)),
    ) as Array<{ equipoId: string; posicion: number; puntos: number }>;
    const fila = tabla.find((f) => f.equipoId === estado.equipoId);
    const equipo = estado.season.equipos.find((e) => e.id === estado.equipoId);
    if (fila && equipo) {
      guardarResultadoReto({
        fecha: estado.retoDiario.fecha,
        equipoNombre: equipo.nombre,
        seed: estado.retoDiario.seed,
        posicion: fila.posicion,
        puntos: fila.puntos,
      });
    }
  } catch {
    // Si algo falla, el reto no se registra pero la partida sigue.
  }
  estado.retoDiario = null;
}

/** Récord personal por modo al terminar la liga o el torneo (Bloque G P4). */
function registrarRecordModo(): void {
  if (!estado.season) {
    return;
  }
  const season = estado.season;
  const modo = season.modoJuego ?? "clasica";
  const torneoTerminado = Boolean(
    season.torneo && (season.torneo.campeon || season.torneo.eliminado),
  );
  if (season.jornadaActual <= TOTAL_JORNADAS && !torneoTerminado) {
    return;
  }
  try {
    const tabla = JSON.parse(
      motorListo().get_standings(JSON.stringify(season)),
    ) as Array<{ equipoId: string; posicion: number; puntos: number }>;
    const fila = tabla.find((f) => f.equipoId === estado.equipoId);
    const posicion = fila?.posicion ?? tabla.length;
    const puntos = fila?.puntos ?? 0;
    const { cumplido } = resultadoModo(season, posicion);
    guardarRecordModo(modo, posicion, puntos, cumplido);
    const logro = `Objetivo ${modo} cumplido`;
    if (cumplido && !(season.logros ?? []).includes(logro)) {
      season.logros = [...(season.logros ?? []), logro];
      guardarPartida(estado.equipoId, season, idiomaActual());
    }
  } catch {
    // Si algo falla, la partida sigue sin récord nuevo.
  }
}

async function ejecutarSimulacion(
  tarea: () => Promise<{ season: string; ms: number }>,
): Promise<void> {
  if (estado.ocupado) {
    return;
  }
  estado.ocupado = true;
  estado.mensaje = null;
  mostrarVista();
  try {
    const { season, ms } = await tarea();
    await cargarMotor();
    estado.season = refrescarVentana(JSON.parse(season) as Season);
    estado.ultimaSimulacionMs = Math.round(ms);
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
  } catch (error) {
    avisar(
      error instanceof Error
        ? `No se pudo simular: ${error.message}`
        : "No se pudo simular la temporada.",
    );
  } finally {
    estado.ocupado = false;
  }
}

const acciones: AccionesVista = {
  elegirEquipo: (equipoId) => {
    estado.equipoId = equipoId;
  },
  empezarTemporada: (equipoId, seed, config?: ConfigCarrera) => {
    if (estado.ocupado) {
      return;
    }
    void (async () => {
      estado.ocupado = true;
      estado.mensaje = null;
      mostrarVista();
      try {
        const [, { season }] = await Promise.all([
          cargarMotor(),
          crearTemporada(JSON.stringify(equipos), seed) as Promise<{ season: string; ms: number }>,
        ]);
        estado.equipoId = equipoId;
        estado.season = JSON.parse(season) as Season;
        estado.season.equipoUsuarioId = equipoId;
        // Bloque G: entrenador, dificultad y modo del asistente.
        if (config) {
          try {
            estado.season = JSON.parse(
              motorListo().configurar_carrera(
                JSON.stringify(estado.season),
                config.entrenadorNombre,
                config.entrenadorNacionalidad,
                config.dificultad,
                config.modo,
              ),
            ) as Season;
          } catch {
            // Si el modo falla, se juega la carrera clásica creada.
          }
          if (config.modo === "reto-diario") {
            estado.retoDiario = { fecha: fechaHoy(), seed };
          }
        }
        estado.season = conCantera(conIdioma(estado.season));
        estado.season = refrescarVentana(estado.season);
        estado.jugadorId = null;
        estado.jugadorMercadoId = null;
        estado.ventaPendienteId = null;
        estado.paginaMercado = 0;
        estado.ultimaSimulacionMs = null;
        estado.vista = "panel";
        guardarPartida(equipoId, estado.season, idiomaActual());
        // Foto de inicio como partida separada (Bloque G, Punto 3).
        guardarCopiaPartida("principal");
      } catch (error) {
        avisar(
          error instanceof Error
            ? `No se pudo crear la temporada: ${error.message}`
            : "No se pudo crear la temporada.",
        );
      } finally {
        estado.ocupado = false;
        mostrarVista();
      }
    })();
  },
  simularJornada: () => {
    if (
      !estado.season ||
      estado.ocupado ||
      estado.season.jornadaActual > TOTAL_JORNADAS
    ) {
      return;
    }
    void (async () => {
      await ejecutarSimulacion(async () => {
        const datos = JSON.stringify(estado.season);
        return simularJornadaMotor(datos);
      });
      if (estado.season) {
        estado.vista =
          estado.season.jornadaActual > TOTAL_JORNADAS
            ? "fin-temporada"
            : "partido";
        registrarRetoSiTermino();
        registrarRecordModo();
      }
      mostrarVista();
    })();
  },
  simularTemporada: () => {
    if (
      !estado.season ||
      estado.ocupado ||
      estado.season.jornadaActual > TOTAL_JORNADAS
    ) {
      return;
    }
    void (async () => {
      await ejecutarSimulacion(async () => {
        const datos = JSON.stringify(estado.season);
        return simularTemporadaMotor(datos);
      });
      if (estado.season) {
        estado.vista = "fin-temporada";
        registrarRetoSiTermino();
        registrarRecordModo();
        avisar(
          `Temporada simulada en ${estado.ultimaSimulacionMs ?? 0} ms.`,
        );
      }
      mostrarVista();
    })();
  },
  simularHastaProximo: () => {
    if (
      !estado.season ||
      estado.ocupado ||
      estado.season.jornadaActual > TOTAL_JORNADAS
    ) {
      return;
    }
    void (async () => {
      await ejecutarSimulacion(async () =>
        simularJornadaMotor(JSON.stringify(estado.season)),
      );
      if (estado.season) {
        // Sin entrar al partido: se queda en el panel, listo para el directo.
        estado.vista =
          estado.season.jornadaActual > TOTAL_JORNADAS
            ? "fin-temporada"
            : "panel";
        registrarRetoSiTermino();
        registrarRecordModo();
        avisar(
          `Jornada simulada hasta tu próximo partido (jornada ${Math.min(estado.season.jornadaActual, TOTAL_JORNADAS)}).`,
        );
      }
      mostrarVista();
    })();
  },
  simularTemporadaConPausa: () => {
    if (
      !estado.season ||
      estado.ocupado ||
      estado.simulandoTandas ||
      estado.season.jornadaActual > TOTAL_JORNADAS
    ) {
      return;
    }
    estado.simulandoTandas = true;
    estado.pausaSolicitada = false;
    void (async () => {
      try {
        while (
          estado.season &&
          estado.season.jornadaActual <= TOTAL_JORNADAS &&
          !estado.pausaSolicitada
        ) {
          const inicio = performance.now();
          const { season } = await simularJornadaMotor(
            JSON.stringify(estado.season),
          );
          estado.season = refrescarVentana(JSON.parse(season) as Season);
          estado.ultimaSimulacionMs = Math.round(performance.now() - inicio);
          guardarPartida(estado.equipoId, estado.season, idiomaActual());
          mostrarVista();
          // Pequeña pausa para que se vea el avance y dé tiempo a pausar.
          await new Promise((r) => window.setTimeout(r, 60));
        }
        if (estado.season) {
          if (estado.season.jornadaActual > TOTAL_JORNADAS) {
            estado.vista = "fin-temporada";
            registrarRetoSiTermino();
            registrarRecordModo();
            avisar("Temporada simulada por tandas.");
          } else {
            avisar(
              `Simulación en pausa en la jornada ${estado.season.jornadaActual}. Pulsa de nuevo para seguir.`,
            );
          }
        }
      } catch {
        avisar("La simulación por tandas se ha detenido por un error.");
      } finally {
        estado.simulandoTandas = false;
        estado.pausaSolicitada = false;
        mostrarVista();
      }
    })();
  },
  pausarSimulacion: () => {
    estado.pausaSolicitada = true;
    avisar("Pausando tras la jornada en curso…");
    mostrarVista();
  },
  navegar: (vista) => {
    estado.vista = vista;
    estado.mensaje = null;
    if (vista !== "plantilla") {
      estado.jugadorId = null;
      estado.ventaPendienteId = null;
    }
    if (vista !== "mercado") {
      estado.jugadorMercadoId = null;
    }
    mostrarVista();
  },
  seleccionarJugador: (jugadorId) => {
    estado.jugadorId = jugadorId;
    mostrarVista();
  },
  seleccionarJugadorMercado: (jugadorId) => {
    estado.jugadorMercadoId = jugadorId;
    mostrarVista();
  },
  comprarJugador: (jugadorId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().buy_player(JSON.stringify(estado.season), jugadorId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      const equipoUsuario = estado.season.equipos.find(
        (e) => e.id === estado.equipoId,
      );
      const fichado = equipoUsuario?.jugadores.find((j) => j.id === jugadorId);
      if (equipoUsuario && fichado && resultado.precio !== null) {
        estado.ultimoFichaje = {
          nombre: fichado.nombre,
          posicion: fichado.posicion,
          valoracion: fichado.valoracionGeneral,
          equipoNombre: equipoUsuario.nombre,
          equipoColor: equipoUsuario.colorPrincipal,
          precio: resultado.precio,
        };
      }
      estado.jugadorMercadoId = null;
      avisar(
        `Fichaje completado` +
          (resultado.precio !== null
            ? ` por ${resultado.precio.toLocaleString("es-ES")} M€.`
            : "."),
      );
    } else {
      avisar(resultado.error ?? "No se ha podido fichar a ese jugador.");
    }
    mostrarVista();
  },
  pagarClausula: (jugadorId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().buy_release_clause(JSON.stringify(estado.season), jugadorId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      estado.jugadorMercadoId = null;
      avisar(
        "Cláusula pagada: fichaje completado" +
          (resultado.precio !== null
            ? ` por ${resultado.precio.toLocaleString("es-ES")} M€.`
            : "."),
      );
    } else {
      avisar(resultado.error ?? "No se ha podido pagar la cláusula.");
    }
    mostrarVista();
  },
  aceptarOferta: (ofertaId) => {
    if (!estado.season) {
      return;
    }
    const oferta = estado.season.ofertas?.find((o) => o.id === ofertaId);
    const resultado = JSON.parse(
      motorListo().accept_offer(JSON.stringify(estado.season), ofertaId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar(
        `Has vendido a ${oferta?.jugadorNombre ?? "el jugador"}` +
          (resultado.precio !== null
            ? ` por ${resultado.precio.toLocaleString("es-ES")} M€.`
            : "."),
      );
    } else {
      avisar(resultado.error ?? "No se ha podido aceptar la oferta.");
    }
    mostrarVista();
  },
  rechazarOferta: (ofertaId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().reject_offer(JSON.stringify(estado.season), ofertaId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar("Oferta rechazada.");
    } else {
      avisar(resultado.error ?? "No se ha podido rechazar la oferta.");
    }
    mostrarVista();
  },
  venderJugador: (jugadorId) => {
    if (!estado.season) {
      return;
    }
    const nombre =
      estado.season.equipos
        .find((e) => e.id === estado.equipoId)
        ?.jugadores.find((j) => j.id === jugadorId)?.nombre ?? "ese jugador";
    const resultado = JSON.parse(
      motorListo().sell_player(JSON.stringify(estado.season), jugadorId),
    ) as TransferResult;
    estado.ventaPendienteId = null;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      if (estado.jugadorId === jugadorId) {
        estado.jugadorId = null;
      }
      avisar(
        `Has vendido a ${nombre}` +
          (resultado.precio !== null
            ? ` por ${resultado.precio.toLocaleString("es-ES")} M€.`
            : "."),
      );
    } else {
      avisar(resultado.error ?? "No se ha podido vender a ese jugador.");
    }
    mostrarVista();
  },
  confirmarVenta: (jugadorId) => {
    estado.ventaPendienteId = jugadorId;
    mostrarVista();
  },
  continuarPartida: () => {
    acciones.continuarRanura("principal");
  },
  continuarRanura: (ranuraId) => {
    const datos = cargarPartidaRanura(ranuraId);
    if (!datos) {
      avisar("No hay ninguna partida guardada.");
      mostrarVista();
      return;
    }
    if (estado.ocupado) {
      return;
    }
    estado.ocupado = true;
    mostrarVista();
    void (async () => {
      try {
        await cargarMotor();
        estado.equipoId = datos.equipoId;
        estado.season = datos.season;
        if (!estado.season.equipoUsuarioId) {
          estado.season.equipoUsuarioId = datos.equipoId;
        }
        cambiarIdioma(datos.idioma);
        estado.season = refrescarVentana(conCantera(estado.season));
        estado.jugadorId = null;
        estado.jugadorMercadoId = null;
        estado.ventaPendienteId = null;
        estado.paginaMercado = 0;
        estado.mensaje = null;
        estado.vista =
          estado.season.jornadaActual > TOTAL_JORNADAS ? "fin-temporada" : "panel";
      } catch (error) {
        avisar(
          error instanceof Error
            ? `No se pudo cargar la partida: ${error.message}`
            : "No se pudo cargar la partida.",
        );
      } finally {
        estado.ocupado = false;
        mostrarVista();
      }
    })();
  },
  duplicarRanura: (ranuraId) => {
    const nueva = guardarCopiaPartida(ranuraId);
    avisar(
      nueva
        ? "Copia guardada en tus partidas."
        : "No se pudo duplicar la partida.",
    );
    mostrarVista();
  },
  borrarRanura: (ranuraId) => {
    borrarPartidaRanura(ranuraId);
    avisar("Partida borrada.");
    mostrarVista();
  },
  jugarTorneo: () => {
    if (!estado.season || estado.ocupado) {
      return;
    }
    try {
      estado.season = JSON.parse(
        motorListo().jugar_torneo(JSON.stringify(estado.season)),
      ) as Season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      registrarRecordModo();
      const torneo = estado.season.torneo;
      avisar(
        torneo?.ultimoResultado
          ? `Torneo rápido: ${torneo.ultimoResultado}.`
          : "Torneo rápido jugado.",
      );
    } catch {
      avisar("No se pudo jugar el partido del torneo.");
    }
    mostrarVista();
  },
  marcarNotificacionLeida: (notificacionId) => {
    acciones.marcarNotificacionesLeidas([notificacionId]);
  },
  marcarNotificacionesLeidas: (ids) => {
    if (!estado.season) {
      return;
    }
    const leidas = new Set(estado.season.notificacionesLeidas ?? []);
    for (const id of ids) {
      leidas.add(id);
    }
    estado.season.notificacionesLeidas = [...leidas];
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    mostrarVista();
  },
  fijarDificultad: (dificultad) => {
    if (!estado.season || estado.ocupado) {
      return;
    }
    try {
      estado.season = JSON.parse(
        motorListo().configurar_carrera(
          JSON.stringify(estado.season),
          estado.season.entrenadorNombre ?? "",
          estado.season.entrenadorNacionalidad ?? "ESP",
          dificultad,
          estado.season.modoJuego ?? "clasica",
        ),
      ) as Season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar("Dificultad actualizada.");
    } catch {
      avisar("No se pudo cambiar la dificultad.");
    }
    mostrarVista();
  },
  nuevaPartida: () => {
    borrarPartida();
    const inicial = crearEstadoInicial(equipos[0].id);
    estado.equipoId = inicial.equipoId;
    estado.season = null;
    estado.vista = "inicio";
    estado.jugadorId = null;
    estado.jugadorMercadoId = null;
    estado.ventaPendienteId = null;
    estado.filtrosMercado = inicial.filtrosMercado;
    estado.paginaMercado = 0;
    estado.mensaje = null;
    estado.ultimaSimulacionMs = null;
    estado.ultimoFichaje = null;
    mostrarVista();
  },
  guardarAhora: () => {
    if (!estado.season) {
      return;
    }
    if (estado.season.modoJuego === "leyenda") {
      avisar("Modo leyenda: solo hay guardado automático.");
      mostrarVista();
      return;
    }
    const guardada = guardarPartida(estado.equipoId, estado.season, idiomaActual());
    estado.mensaje = guardada
      ? "Partida guardada."
      : "No se pudo guardar: el almacenamiento no está disponible o está lleno.";
    mostrarVista();
  },
  exportarPartida: () => {
    if (!estado.season) {
      return;
    }
    if (estado.season.modoJuego === "leyenda") {
      avisar("Modo leyenda: solo hay guardado automático.");
      mostrarVista();
      return;
    }
    const texto = exportarPartidaTexto(
      estado.equipoId,
      estado.season,
      idiomaActual(),
    );
    const blob = new Blob([texto], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "laliga-partida.json";
    enlace.click();
    URL.revokeObjectURL(url);
    estado.mensaje = "Archivo de partida exportado.";
    mostrarVista();
  },
  importarPartidaArchivo: (archivo) => {
    void (async () => {
      try {
        const texto = await archivo.text();
        const datos = importarPartida(texto);
        estado.equipoId = datos.equipoId;
        await cargarMotor();
        cambiarIdioma(datos.idioma);
        estado.season = refrescarVentana(conCantera(datos.season));
        estado.jugadorId = null;
        estado.jugadorMercadoId = null;
        estado.ventaPendienteId = null;
        estado.paginaMercado = 0;
        estado.mensaje = "Partida importada correctamente.";
        guardarPartida(estado.equipoId, estado.season, idiomaActual());
        estado.vista =
          estado.season.jornadaActual > TOTAL_JORNADAS
            ? "fin-temporada"
            : "panel";
      } catch (error) {
        estado.mensaje =
          error instanceof Error
            ? error.message
            : "No se pudo importar la partida.";
      }
      mostrarVista();
    })();
  },
  empezarSiguienteTemporada: () => {
    if (
      !estado.season ||
      estado.ocupado ||
      estado.season.jornadaActual <= TOTAL_JORNADAS
    ) {
      return;
    }
    void (async () => {
      await ejecutarSimulacion(async () =>
        siguienteTemporada(JSON.stringify(estado.season)),
      );
      if (estado.season) {
        await cargarMotor();
        estado.season = refrescarVentana(conCantera(estado.season));
      }
      estado.jugadorId = null;
      estado.jugadorMercadoId = null;
      estado.ventaPendienteId = null;
      estado.paginaMercado = 0;
      estado.vista = "panel";
      mostrarVista();
    })();
  },
  cambiarTactica: (formacion, estilo) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().set_tactics(JSON.stringify(estado.season), formacion, estilo),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    avisar(`Táctica actualizada: ${formacion} · ${estilo}.`);
    mostrarVista();
  },
  resolverDecision: (opcionId) => {
    if (!estado.season || !estado.season.decisionPendiente) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().resolve_decision(JSON.stringify(estado.season), opcionId),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    avisar("Decisión tomada. Mira la consecuencia en Noticias.");
    mostrarVista();
  },
  subirCanterano: (youthId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().promote_youth(JSON.stringify(estado.season), youthId),
    ) as ResultadoAcademia;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar("El canterano sube al primer equipo.");
    } else {
      avisar(resultado.error ?? "No se pudo subir al canterano.");
    }
    mostrarVista();
  },
  cederJugador: (jugadorId) => {
    if (!estado.season) {
      return;
    }
    const nombre =
      estado.season.equipos
        .find((e) => e.id === estado.equipoId)
        ?.jugadores.find((j) => j.id === jugadorId)?.nombre ?? "ese jugador";
    const resultado = JSON.parse(
      motorListo().loan_player(JSON.stringify(estado.season), jugadorId),
    ) as ResultadoAcademia;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      if (estado.jugadorId === jugadorId) {
        estado.jugadorId = null;
      }
      avisar(`${nombre} se marcha cedido hasta final de temporada.`);
    } else {
      avisar(resultado.error ?? "No se pudo ceder al jugador.");
    }
    mostrarVista();
  },
  enviarOjeador: (posicion, edadMaxima, potencialMinimo) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().send_scout(JSON.stringify(estado.season), posicion, edadMaxima, potencialMinimo),
    ) as ResultadoAcademia;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      const informe = estado.season.ojeos?.[0];
      avisar(
        `Informe recibido: ${informe?.candidatos.length ?? 0} candidatos · acierto ${informe?.aciertoPct ?? 0} %.`,
      );
    } else {
      avisar(resultado.error ?? "No se pudo enviar al ojeador.");
    }
    mostrarVista();
  },
  ficharOjeado: (informeId, candidatoId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().sign_scout(JSON.stringify(estado.season), informeId, candidatoId),
    ) as ResultadoAcademia;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar(
        estado.season.noticias?.[0]?.texto ?? "Fichaje cerrado.",
      );
    } else {
      avisar(resultado.error ?? "No se pudo fichar al candidato.");
    }
    mostrarVista();
  },
  renovarContrato: (jugadorId, salario, anos) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().renew_contract(JSON.stringify(estado.season), jugadorId, salario, anos),
    ) as ResultadoRenovacion;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
    }
    avisar(resultado.mensaje);
    mostrarVista();
  },
  cambiarIdiomaApp: (idioma) => {
    cambiarIdioma(idioma);
    if (estado.season) {
      estado.season.idioma = idiomaActual();
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
    }
    mostrarVista();
  },
  responderPrensa: (opcionId) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().responder_prensa(JSON.stringify(estado.season), opcionId),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    avisar("Respuesta dada. Mira la consecuencia en las noticias y en la confianza.");
    mostrarVista();
  },
  aceptarOfertaClub: (equipoId) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().aceptar_oferta_club(JSON.stringify(estado.season), equipoId),
    ) as Season;
    estado.equipoId = estado.season.equipoUsuarioId;
    estado.jugadorId = null;
    estado.jugadorMercadoId = null;
    estado.ventaPendienteId = null;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    avisar("Has aceptado la oferta: ya entrenas a tu nuevo club.");
    mostrarVista();
  },
  mejorarStaff: (rol) => {
    if (!estado.season) {
      return;
    }
    const antes = estado.season.staff ?? {
      cuerpoMedico: 0,
      entrenadorPorteros: 0,
      preparadorFisico: 0,
      analista: 0,
    };
    const nivel = (s: typeof antes): number =>
      ({ cuerpo_medico: s.cuerpoMedico, entrenador_porteros: s.entrenadorPorteros, preparador_fisico: s.preparadorFisico, analista: s.analista } as Record<string, number>)[rol] ?? 0;
    const nueva = JSON.parse(
      motorListo().mejorar_staff(JSON.stringify(estado.season), rol),
    ) as Season;
    estado.season = nueva;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    const despues = estado.season.staff ?? antes;
    avisar(
      nivel(despues) > nivel(antes)
        ? "Cuerpo técnico actualizado."
        : "No se pudo mejorar: falta presupuesto o ya está al máximo.",
    );
    mostrarVista();
  },
  fijarEntrenamiento: (jugadorId, foco) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().fijar_entrenamiento(
        JSON.stringify(estado.season),
        jugadorId,
        foco,
      ),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
  },
  fijarMentor: (jugadorId, mentorId) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().fijar_mentor(
        JSON.stringify(estado.season),
        jugadorId,
        mentorId,
      ),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
  },
  contratarAgente: (agenteId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().contratar_agente(JSON.stringify(estado.season), agenteId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar(`Agente contratado por ${resultado.precio ?? 0} M€.`);
    } else {
      avisar(resultado.error ?? "No se pudo contratar al agente.");
    }
    mostrarVista();
  },
  ejecutarRecompra: (jugadorId) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().ejecutar_recompra(JSON.stringify(estado.season), jugadorId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar(`Recompra completada por ${resultado.precio ?? 0} M€.`);
    } else {
      avisar(resultado.error ?? "No se pudo ejecutar la recompra.");
    }
    mostrarVista();
  },
  ejecutarTrueque: (saleId, entraId, dinero) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().ejecutar_trueque(
        JSON.stringify(estado.season),
        saleId,
        entraId,
        dinero,
      ),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar("Trueque aceptado por el club rival.");
    } else {
      avisar(resultado.error ?? "No se pudo cerrar el trueque.");
    }
    mostrarVista();
  },
  invertirObra: (tipo) => {
    if (!estado.season) {
      return;
    }
    const resultado = JSON.parse(
      motorListo().invertir_obra(JSON.stringify(estado.season), tipo),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season, idiomaActual());
      avisar(`Obra iniciada por ${resultado.precio ?? 0} M€.`);
    } else {
      avisar(resultado.error ?? "No se pudo iniciar la obra.");
    }
    mostrarVista();
  },
  aplicarAjusteDirecto: (minuto, saleId, entraId, ajuste) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().ajustar_partido_directo(
        JSON.stringify(estado.season),
        minuto,
        saleId ?? "",
        entraId ?? "",
        ajuste,
      ),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
  },
  guardarPizarra: (pizarra) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().set_pizarra(JSON.stringify(estado.season), JSON.stringify(pizarra)),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
  },
  elegirPlanPartido: (plan) => {
    if (!estado.season) {
      return;
    }
    estado.season = JSON.parse(
      motorListo().set_plan_partido(JSON.stringify(estado.season), plan),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season, idiomaActual());
    avisar("Plan del partido guardado.");
    mostrarVista();
  },
  empezarRetoDiario: (equipoId, seed) => {
    if (estado.ocupado) {
      return;
    }
    void (async () => {
      estado.ocupado = true;
      mostrarVista();
      try {
        const [, { season }] = await Promise.all([
          cargarMotor(),
          crearTemporada(JSON.stringify(equipos), seed) as Promise<{ season: string; ms: number }>,
        ]);
        estado.equipoId = equipoId;
        estado.season = JSON.parse(season) as Season;
        estado.season.equipoUsuarioId = equipoId;
        try {
          estado.season = JSON.parse(
            motorListo().configurar_carrera(
              JSON.stringify(estado.season),
              "",
              "ESP",
              "normal",
              "reto-diario",
            ),
          ) as Season;
        } catch {
          // Sin configuración del reto, se juega la temporada creada.
        }
        estado.season = refrescarVentana(conCantera(conIdioma(estado.season)));
        estado.retoDiario = { fecha: fechaHoy(), seed };
        estado.jugadorId = null;
        estado.jugadorMercadoId = null;
        estado.ventaPendienteId = null;
        estado.paginaMercado = 0;
        estado.ultimaSimulacionMs = null;
        estado.vista = "panel";
        avisar(
          `Reto diario iniciado con la semilla ${seed}. Simula la temporada para entrar en el ranking.`,
        );
        guardarPartida(equipoId, estado.season, idiomaActual());
      } finally {
        estado.ocupado = false;
        mostrarVista();
      }
    })();
  },
};

for (const boton of botonesNav) {
  boton.addEventListener("click", () => {
    const vista = boton.dataset.vista as Vista | undefined;
    if (vista) {
      acciones.navegar(vista);
    }
  });
}

// Enlace de salto: lleva el foco al contenido principal.
document.querySelector<HTMLAnchorElement>(".saltar")?.addEventListener(
  "click",
  (evento) => {
    evento.preventDefault();
    contenedorVista.focus();
    contenedorVista.scrollIntoView({ block: "start" });
  },
);

// Registro del service worker para la PWA (solo en producción).
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  const base = import.meta.env.BASE_URL;
  const registrar = () => {
    navigator.serviceWorker
      .register(`${base}sw.js`, { scope: base })
      .catch((error: unknown) => {
        console.warn("No se pudo registrar el service worker:", error);
      });
  };
  if (document.readyState === "complete") {
    registrar();
  } else {
    window.addEventListener("load", registrar, { once: true });
  }
}

// ===== Tema claro/oscuro (preferencia guardada) =====
type Tema = "oscuro" | "claro";
const CLAVE_TEMA = "laliga-simulator-tema";

function temaInicial(): Tema {
  try {
    const guardado = window.localStorage.getItem(CLAVE_TEMA);
    if (guardado === "claro" || guardado === "oscuro") {
      return guardado;
    }
  } catch {
    // Sin almacenamiento: tema oscuro.
  }
  return "oscuro";
}

function aplicarTema(tema: Tema): void {
  document.documentElement.dataset.tema = tema;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", tema === "claro" ? "#f2f5ec" : "#07100c");
  try {
    window.localStorage.setItem(CLAVE_TEMA, tema);
  } catch {
    // La preferencia dura solo la sesión.
  }
  actualizarBotonTema();
}

function actualizarBotonTema(): void {
  const boton = document.getElementById("tema-toggle");
  if (!boton) {
    return;
  }
  const claro = document.documentElement.dataset.tema === "claro";
  const etiqueta = claro ? "Cambiar a tema oscuro" : "Cambiar a tema claro";
  boton.setAttribute("aria-label", etiqueta);
  boton.setAttribute("title", etiqueta);
}

aplicarTema(temaInicial());
document.getElementById("tema-toggle")?.addEventListener("click", () => {
  const actual = document.documentElement.dataset.tema === "claro" ? "claro" : "oscuro";
  aplicarTema(actual === "claro" ? "oscuro" : "claro");
});

observarTraduccion();
document.documentElement.lang = idiomaActual();
mostrarVista();

// Bloque G Punto 4: enlace compartible de reto (?reto=diario&equipo=bet&semilla=…).
try {
  const params = new URLSearchParams(window.location.search);
  const reto = params.get("reto");
  const equipoParam = params.get("equipo");
  if (
    (reto === "diario" || reto === "semanal") &&
    equipoParam &&
    equipos.some((e) => e.id === equipoParam)
  ) {
    const semillaParam = Number(params.get("semilla"));
    const semilla =
      Number.isFinite(semillaParam) && semillaParam > 0
        ? Math.trunc(semillaParam) >>> 0
        : reto === "diario"
          ? seedDelDia()
          : new Date().getFullYear() * 1000 + 3;
    acciones.empezarRetoDiario(equipoParam, semilla);
  }
} catch {
  // Sin parámetros legibles, se abre el inicio normal.
}

// Escudos propios opcionales: public/escudos/manifest.json.
void cargarEscudosPropios(import.meta.env.BASE_URL).then(() => {
  aplicarEscudosPropios(document.body);
});

// Datos externos actualizables: public/data/teams.json (si existe y es válido).
void cargarEquiposExternos(import.meta.env.BASE_URL).then((cargado) => {
  if (!cargado) {
    return;
  }
  equipos = loadTeams();
  if (!estado.season && !equipos.some((e) => e.id === estado.equipoId)) {
    estado.equipoId = equipos[0].id;
  }
  mostrarVista();
});
