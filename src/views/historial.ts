import type { AccionesVista, AppState } from "../state";
import { actualizarCabecera, millones } from "./helpers";

const ANCHO_PUNTO = 86;
const ALTO_GRAFICA = 200;
const MARGEN_X = 36;
const MARGEN_Y = 22;

function crearGrafica(estado: AppState): SVGElement {
  const historial = estado.season?.historial ?? [];
  const ancho = MARGEN_X * 2 + Math.max(1, historial.length - 1) * ANCHO_PUNTO;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${ancho} ${ALTO_GRAFICA}`);
  svg.setAttribute("role", "img");
  svg.setAttribute(
    "aria-label",
    `Evolución de tu posición: ${historial.map((h) => String(h.posicion)).join(", ")}`,
  );
  svg.classList.add("historial-grafica");

  const yDePosicion = (posicion: number) =>
    MARGEN_Y + ((posicion - 1) / 19) * (ALTO_GRAFICA - MARGEN_Y * 2 - 24);
  const xDeIndice = (indice: number) => MARGEN_X + indice * ANCHO_PUNTO;

  for (const posicion of [1, 10, 20]) {
    const linea = document.createElementNS("http://www.w3.org/2000/svg", "line");
    linea.setAttribute("x1", String(MARGEN_X - 12));
    linea.setAttribute("x2", String(ancho - MARGEN_X + 12));
    ponerY(linea, yDePosicion(posicion));
    linea.setAttribute("stroke", "#262626");
    svg.append(linea);
  }

  function ponerY(linea: SVGLineElement, y: number): void {
    linea.setAttribute("y1", String(y));
    linea.setAttribute("y2", String(y));
  }

  if (historial.length > 1) {
    const polilinea = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "polyline",
    );
    polilinea.setAttribute(
      "points",
      historial
        .map((h, i) => `${xDeIndice(i)},${yDePosicion(h.posicion)}`)
        .join(" "),
    );
    polilinea.setAttribute("fill", "none");
    polilinea.setAttribute("stroke", "#b6f24a");
    polilinea.setAttribute("stroke-width", "3");
    svg.append(polilinea);
  }

  historial.forEach((entrada, indice) => {
    const x = xDeIndice(indice);
    const y = yDePosicion(entrada.posicion);
    const circulo = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "circle",
    );
    circulo.setAttribute("cx", String(x));
    circulo.setAttribute("cy", String(y));
    circulo.setAttribute("r", "6");
    circulo.setAttribute("fill", "#b6f24a");
    svg.append(circulo);

    const textoPosicion = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    textoPosicion.setAttribute("x", String(x));
    textoPosicion.setAttribute("y", String(Math.max(14, y - 12)));
    textoPosicion.setAttribute("text-anchor", "middle");
    textoPosicion.setAttribute("fill", "#ffffff");
    textoPosicion.setAttribute("font-size", "17");
    textoPosicion.setAttribute("font-weight", "800");
    textoPosicion.textContent = String(entrada.posicion);
    svg.append(textoPosicion);

    const textoTemporada = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "text",
    );
    textoTemporada.setAttribute("x", String(x));
    textoTemporada.setAttribute("y", String(ALTO_GRAFICA - 4));
    textoTemporada.setAttribute("text-anchor", "middle");
    textoTemporada.setAttribute("fill", "#8f8f8f");
    textoTemporada.setAttribute("font-size", "14");
    textoTemporada.textContent = `T${entrada.temporada}`;
    svg.append(textoTemporada);
  });

  return svg;
}

export function pintarHistorial(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);

  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Historial";
  contenedor.append(titulo);

  const historial = estado.season?.historial ?? [];
  if (historial.length === 0) {
    const texto = document.createElement("p");
    texto.textContent =
      "Todavía no has terminado ninguna temporada. Tu historial aparecerá aquí.";
    contenedor.append(texto);
    return;
  }

  contenedor.append(crearGrafica(estado));

  const lista = document.createElement("div");
  lista.className = "historial-lista";
  for (const entrada of historial) {
    const fila = document.createElement("div");
    fila.className = "historial-row";

    const numero = document.createElement("span");
    numero.className = "historial-numero";
    numero.textContent = String(entrada.temporada).padStart(2, "0");
    numero.setAttribute("aria-hidden", "true");

    const info = document.createElement("div");
    info.className = "historial-info";
    const principal = document.createElement("strong");
    principal.textContent =
      `${entrada.posicion}.º · ${entrada.puntos} pts · ` +
      `${entrada.golesFavor}-${entrada.golesContra}`;
    const detalle = document.createElement("small");
    detalle.textContent =
      `Campeón: ${entrada.campeonNombre} · Máx. goleador: ` +
      `${entrada.maximoGoleador} (${entrada.maximoGoles})`;
    info.append(principal, detalle);

    const presupuesto = document.createElement("strong");
    presupuesto.className = "historial-presupuesto";
    presupuesto.textContent = millones(entrada.presupuestoFinal);

    fila.append(numero, info, presupuesto);
    lista.append(fila);
  }
  contenedor.append(lista);
}
