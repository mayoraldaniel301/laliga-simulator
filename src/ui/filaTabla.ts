import type { StandingRow, Team } from "../types";
import { escudoEquipo } from "./escudo";

/** Columnas secundarias que se ocultan en móvil (G, E, P, GF, GC). */
export const COLUMNAS_SECUNDARIAS = new Set(["G", "E", "P", "GF", "GC"]);

/** Aviso visible de desplazamiento horizontal para tablas anchas en móvil. */
export function indicacionScroll(texto = "Desliza para ver toda la tabla"): HTMLParagraphElement {
  const aviso = document.createElement("p");
  aviso.className = "scroll-hint";
  aviso.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
  const span = document.createElement("span");
  span.textContent = texto;
  aviso.append(span);
  return aviso;
}

function celda(
  valor: number | string,
  clase?: string,
): HTMLTableCellElement {
  const elemento = document.createElement("td");
  if (clase) {
    elemento.className = clase;
  }
  elemento.textContent = String(valor);
  return elemento;
}

/** Fila de la clasificación, con escudo, zona y equipo elegido marcados. */
export function filaTabla(
  fila: StandingRow,
  equipoElegidoId: string,
  equipo?: Team,
  movimiento = 0,
): HTMLTableRowElement {
  const elemento = document.createElement("tr");
  if (fila.zona !== "sinZona") {
    elemento.classList.add(`zona-${fila.zona}`);
  }
  if (fila.equipoId === equipoElegidoId) {
    elemento.classList.add("mi-equipo");
  }

  const valores: Array<{ titulo: string; valor: number | string }> = [
    { titulo: "#", valor: fila.posicion },
    { titulo: "Equipo", valor: fila.nombre },
    { titulo: "PJ", valor: fila.jugados },
    { titulo: "G", valor: fila.ganados },
    { titulo: "E", valor: fila.empatados },
    { titulo: "P", valor: fila.perdidos },
    { titulo: "GF", valor: fila.golesFavor },
    { titulo: "GC", valor: fila.golesContra },
    { titulo: "DG", valor: fila.diferenciaGoles },
    { titulo: "Pts", valor: fila.puntos },
  ];

  for (const { titulo, valor } of valores) {
    const clase = COLUMNAS_SECUNDARIAS.has(titulo)
      ? "col-secundaria"
      : undefined;
    if (titulo === "#" ) {
      const celdaPos = celda("", "celda-posicion");
      celdaPos.append(document.createTextNode(String(fila.posicion)));
      if (movimiento !== 0) {
        const flecha = document.createElement("span");
        flecha.className =
          movimiento > 0
            ? "flecha-posicion flecha-subida"
            : "flecha-posicion flecha-bajada";
        flecha.textContent = movimiento > 0 ? "▲" : "▼";
        flecha.setAttribute(
          "aria-label",
          movimiento > 0
            ? `Sube ${movimiento} ${movimiento === 1 ? "puesto" : "puestos"}`
            : `Baja ${-movimiento} ${-movimiento === 1 ? "puesto" : "puestos"}`,
        );
        flecha.title = flecha.getAttribute("aria-label") ?? "";
        celdaPos.append(flecha);
      }
      elemento.append(celdaPos);
    } else if (titulo === "Equipo" && equipo) {
      const celdaEquipo = celda("", clase);
      celdaEquipo.className += celdaEquipo.className ? " celda-equipo" : "celda-equipo";
      const nombre = document.createElement("span");
      nombre.textContent = fila.nombre;
      celdaEquipo.append(escudoEquipo(equipo), nombre);
      elemento.append(celdaEquipo);
    } else {
      elemento.append(celda(valor, clase));
    }
  }
  return elemento;
}
