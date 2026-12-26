import type { Player } from "../types";

/** Rangos de color de carta según la valoración general. */
const UMBRAL_ORO = 82;
const UMBRAL_PLATA = 75;
const UMBRAL_ESPECIAL = 90;

export function rangoCarta(valoracionGeneral: number): string {
  if (valoracionGeneral >= UMBRAL_ESPECIAL) {
    return "especial";
  }
  if (valoracionGeneral >= UMBRAL_ORO) {
    return "oro";
  }
  if (valoracionGeneral >= UMBRAL_PLATA) {
    return "plata";
  }
  return "bronce";
}

function contenidoCarta(
  jugador: Player,
  etiqueta?: string,
): HTMLElement[] {
  const valoracion = document.createElement("strong");
  valoracion.className = "carta-valoracion";
  valoracion.textContent = String(jugador.valoracionGeneral);

  const posicion = document.createElement("span");
  posicion.className = "carta-posicion";
  posicion.textContent = jugador.posicion;

  const nombre = document.createElement("span");
  nombre.className = "carta-nombre";
  nombre.textContent = jugador.nombre;

  const elementos = [valoracion, posicion, nombre];
  if (etiqueta) {
    const marca = document.createElement("span");
    marca.className = "carta-etiqueta";
    marca.textContent = etiqueta;
    elementos.push(marca);
  }
  return elementos;
}

/**
 * Carta de jugador: botón si se pasa `alPulsar`, artículo en caso contrario.
 */
export function cartaJugador(
  jugador: Player,
  alPulsar?: () => void,
  etiqueta?: string,
): HTMLElement {
  const rango = `carta-${rangoCarta(jugador.valoracionGeneral)}`;

  if (!alPulsar) {
    const articulo = document.createElement("article");
    articulo.className = `carta-jugador ${rango}`;
    articulo.append(...contenidoCarta(jugador, etiqueta));
    return articulo;
  }

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = `carta-jugador ${rango}`;
  boton.setAttribute("aria-label", `Ver la ficha de ${jugador.nombre}`);
  boton.addEventListener("click", alPulsar);
  boton.append(...contenidoCarta(jugador, etiqueta));
  return boton;
}
