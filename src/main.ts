import "./style.css";
import { loadTeams } from "./data";
import type { AccionesVista, AppState, Vista } from "./state";
import { crearEstadoInicial } from "./state";
import type { Season, TransferResult } from "./types";
import {
  borrarPartida,
  cargarPartida,
  exportarPartida as exportarPartidaTexto,
  guardarPartida,
  importarPartida,
} from "./storage";
import { pintarCalendario } from "./views/calendario";
import { pintarFinTemporada } from "./views/finTemporada";
import { pintarHistorial } from "./views/historial";
import { pintarInicio } from "./views/inicio";
import { pintarMercado } from "./views/mercado";
import { pintarPanel } from "./views/panel";
import { pintarPartido } from "./views/partido";
import { pintarPlantilla } from "./views/plantilla";
import { pintarTabla } from "./views/tabla";
// Generado por `npm run build:wasm` (wasm-pack) en engine/pkg/.
import {
  buy_player,
  create_season,
  play_matchday_wasm,
  sell_player,
  start_next_season,
} from "../engine/pkg/engine.js";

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

const equipos = loadTeams();
const estado: AppState = crearEstadoInicial(equipos[0].id);

function colorAcento(): string {
  const equipo =
    estado.season?.equipos.find((e) => e.id === estado.equipoId) ??
    equipos.find((e) => e.id === estado.equipoId);
  return equipo?.colorPrincipal ?? COLOR_ACENTO_POR_DEFECTO;
}

function mostrarVista(): void {
  document.documentElement.style.setProperty("--acento", colorAcento());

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
  }

  contenedorVista.querySelector<HTMLElement>("h2")?.focus();
}

const acciones: AccionesVista = {
  elegirEquipo: (equipoId) => {
    estado.equipoId = equipoId;
  },
  empezarTemporada: (equipoId, seed) => {
    estado.equipoId = equipoId;
    estado.season = JSON.parse(
      create_season(JSON.stringify(equipos), seed),
    ) as Season;
    estado.season.equipoUsuarioId = equipoId;
    estado.jugadorId = null;
    estado.jugadorMercadoId = null;
    estado.ventaPendienteId = null;
    estado.paginaMercado = 0;
    estado.mensaje = null;
    estado.vista = "panel";
    guardarPartida(equipoId, estado.season);
    mostrarVista();
  },
  simularJornada: () => {
    if (!estado.season || estado.season.jornadaActual > TOTAL_JORNADAS) {
      return;
    }
    estado.season = JSON.parse(
      play_matchday_wasm(JSON.stringify(estado.season)),
    ) as Season;
    guardarPartida(estado.equipoId, estado.season);
    estado.vista =
      estado.season.jornadaActual > TOTAL_JORNADAS ? "fin-temporada" : "partido";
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
      buy_player(JSON.stringify(estado.season), jugadorId),
    ) as TransferResult;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season);
      estado.jugadorMercadoId = null;
      estado.mensaje =
        `Fichaje completado` +
        (resultado.precio !== null ? ` por ${resultado.precio.toLocaleString("es-ES")} M€.` : ".");
    } else {
      estado.mensaje =
        resultado.error ?? "No se ha podido fichar a ese jugador.";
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
      sell_player(JSON.stringify(estado.season), jugadorId),
    ) as TransferResult;
    estado.ventaPendienteId = null;
    if (resultado.ok && resultado.season) {
      estado.season = resultado.season;
      guardarPartida(estado.equipoId, estado.season);
      if (estado.jugadorId === jugadorId) {
        estado.jugadorId = null;
      }
      estado.mensaje =
        `Has vendido a ${nombre}` +
        (resultado.precio !== null ? ` por ${resultado.precio.toLocaleString("es-ES")} M€.` : ".");
    } else {
      estado.mensaje =
        resultado.error ?? "No se ha podido vender a ese jugador.";
    }
    mostrarVista();
  },
  confirmarVenta: (jugadorId) => {
    estado.ventaPendienteId = jugadorId;
    mostrarVista();
  },
  continuarPartida: () => {
    const datos = cargarPartida();
    if (!datos) {
      estado.mensaje = "No hay ninguna partida guardada.";
      mostrarVista();
      return;
    }
    estado.equipoId = datos.equipoId;
    estado.season = datos.season;
    if (!estado.season.equipoUsuarioId) {
      estado.season.equipoUsuarioId = datos.equipoId;
    }
    estado.jugadorId = null;
    estado.jugadorMercadoId = null;
    estado.ventaPendienteId = null;
    estado.paginaMercado = 0;
    estado.mensaje = null;
    estado.vista =
      estado.season.jornadaActual > TOTAL_JORNADAS ? "fin-temporada" : "panel";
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
    mostrarVista();
  },
  guardarAhora: () => {
    if (!estado.season) {
      return;
    }
    const guardada = guardarPartida(estado.equipoId, estado.season);
    estado.mensaje = guardada
      ? "Partida guardada."
      : "No se pudo guardar: el almacenamiento no está disponible o está lleno.";
    mostrarVista();
  },
  exportarPartida: () => {
    if (!estado.season) {
      return;
    }
    const texto = exportarPartidaTexto(estado.equipoId, estado.season);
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
        estado.season = datos.season;
        estado.jugadorId = null;
        estado.jugadorMercadoId = null;
        estado.ventaPendienteId = null;
        estado.paginaMercado = 0;
        estado.mensaje = "Partida importada correctamente.";
        guardarPartida(estado.equipoId, estado.season);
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
    if (!estado.season || estado.season.jornadaActual <= TOTAL_JORNADAS) {
      return;
    }
    estado.season = JSON.parse(
      start_next_season(JSON.stringify(estado.season)),
    ) as Season;
    estado.jugadorId = null;
    estado.jugadorMercadoId = null;
    estado.ventaPendienteId = null;
    estado.paginaMercado = 0;
    estado.mensaje = null;
    estado.vista = "panel";
    guardarPartida(estado.equipoId, estado.season);
    mostrarVista();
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

mostrarVista();
