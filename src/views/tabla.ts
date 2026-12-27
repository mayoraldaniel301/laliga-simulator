import type { AccionesVista, AppState } from "../state";
import { COLUMNAS_SECUNDARIAS, filaTabla, indicacionScroll } from "../ui/filaTabla";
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

/** Posiciones al terminar la penúltima jornada jugada (para las flechas). */
function posicionesAnteriores(
  equipos: Array<{ id: string }>,
  resultados: Array<{
    jornada: number;
    localId: string;
    visitanteId: string;
    resultado: { golesLocal: number; golesVisitante: number };
  }>,
  hastaJornada: number,
): Map<string, number> {
  const datos = new Map<string, { puntos: number; gf: number; gc: number }>();
  for (const equipo of equipos) {
    datos.set(equipo.id, { puntos: 0, gf: 0, gc: 0 });
  }
  for (const r of resultados) {
    if (r.jornada >= hastaJornada) continue;
    const local = datos.get(r.localId);
    const visitante = datos.get(r.visitanteId);
    if (!local || !visitante) continue;
    local.gf += r.resultado.golesLocal;
    local.gc += r.resultado.golesVisitante;
    visitante.gf += r.resultado.golesVisitante;
    visitante.gc += r.resultado.golesLocal;
    if (r.resultado.golesLocal > r.resultado.golesVisitante) {
      local.puntos += 3;
    } else if (r.resultado.golesLocal < r.resultado.golesVisitante) {
      visitante.puntos += 3;
    } else {
      local.puntos += 1;
      visitante.puntos += 1;
    }
  }
  const orden = [...datos.entries()].sort((a, b) => {
    const [ida, da] = a;
    const [idb, db] = b;
    return (
      db.puntos - da.puntos ||
      db.gf - db.gc - (da.gf - da.gc) ||
      db.gf - da.gf ||
      ida.localeCompare(idb)
    );
  });
  const mapa = new Map<string, number>();
  orden.forEach(([id], i) => mapa.set(id, i + 1));
  return mapa;
}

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
  envoltorio.tabIndex = 0;
  envoltorio.setAttribute("role", "region");
  envoltorio.setAttribute("aria-label", "Clasificación");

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
  const temporada = estado.season;
  const ultimaJornada = temporada
    ? Math.max(0, ...temporada.resultados.map((r) => r.jornada))
    : 0;
  const anteriores =
    temporada && ultimaJornada > 0
      ? posicionesAnteriores(temporada.equipos, temporada.resultados, ultimaJornada)
      : null;
  for (const fila of clasificacion(estado)) {
    const anterior = anteriores?.get(fila.equipoId);
    const movimiento = anterior ? anterior - fila.posicion : 0;
    cuerpo.append(
      filaTabla(fila, estado.equipoId, equipoPorId(estado, fila.equipoId), movimiento),
    );
  }

  tabla.append(cabecera, cuerpo);
  envoltorio.append(tabla);
  contenedor.append(indicacionScroll("Desliza para ver la clasificación completa"), envoltorio);
}
