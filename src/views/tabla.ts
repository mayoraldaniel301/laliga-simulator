import type { AccionesVista, AppState } from "../state";
import { COLUMNAS_SECUNDARIAS, filaTabla } from "../ui/filaTabla";
import {
  actualizarCabecera,
  clasificacion,
  equipoPorId,
  TOTAL_JORNADAS,
} from "./helpers";

const COLUMNAS: Array<{ titulo: string; abreviatura: string }> = [
  { titulo: "#", abreviatura: "Posición" },
  { titulo: "Equipo", abreviatura: "Equipo" },
  { titulo: "PJ", abreviatura: "Partidos jugados" },
  { titulo: "G", abreviatura: "Partidos ganados" },
  { titulo: "E", abreviatura: "Partidos empatados" },
  { titulo: "P", abreviatura: "Partidos perdidos" },
  { titulo: "GF", abreviatura: "Goles a favor" },
  { titulo: "GC", abreviatura: "Goles en contra" },
  { titulo: "DG", abreviatura: "Diferencia de goles" },
  { titulo: "Pts", abreviatura: "Puntos" },
];

export function pintarTabla(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Clasificación";
  contenedor.append(titulo);

  const subtitulo = document.createElement("p");
  subtitulo.className = "subtitulo";
  subtitulo.textContent =
    estado.season && estado.season.jornadaActual > TOTAL_JORNADAS
      ? "Temporada terminada"
      : `Tras ${Math.max(0, (estado.season?.jornadaActual ?? 1) - 1)} jornadas`;
  contenedor.append(subtitulo);

  const leyenda = document.createElement("p");
  leyenda.className = "leyenda";
  for (const [zona, texto] of [
    ["champions", "Champions"],
    ["europaLeague", "Europa League"],
    ["conferenceLeague", "Conference League"],
    ["descenso", "Descenso"],
  ] as const) {
    const item = document.createElement("span");
    item.className = `leyenda-item zona-${zona}`;
    item.textContent = texto;
    leyenda.append(item);
  }
  contenedor.append(leyenda);

  const envoltorio = document.createElement("div");
  envoltorio.className = "tabla-container";

  const tabla = document.createElement("table");
  const cabecera = document.createElement("thead");
  const filaCabecera = document.createElement("tr");
  for (const columna of COLUMNAS) {
    const th = document.createElement("th");
    if (COLUMNAS_SECUNDARIAS.has(columna.titulo)) {
      th.className = "col-secundaria";
    }
    th.scope = "col";
    th.textContent = columna.titulo;
    th.title = columna.abreviatura;
    filaCabecera.append(th);
  }
  cabecera.append(filaCabecera);

  const cuerpo = document.createElement("tbody");
  for (const fila of clasificacion(estado)) {
    cuerpo.append(
      filaTabla(fila, estado.equipoId, equipoPorId(estado, fila.equipoId)),
    );
  }

  tabla.append(cabecera, cuerpo);
  envoltorio.append(tabla);
  contenedor.append(envoltorio);
}
