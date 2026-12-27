import type { Season } from "../types";

export interface ResultadoModo {
  /** Código de objetivo del modo ("" en carrera clásica). */
  objetivo: string;
  /** true/false si ya se puede saber; null si la temporada sigue en curso. */
  cumplido: boolean | null;
}

/**
 * Espejo en TS de `resultado_modo` del motor: objetivo y cumplimiento
 * según la posición final, los minutos de cantera o el torneo rápido.
 */
export function resultadoModo(
  season: Season,
  posicion: number | null,
): ResultadoModo {
  const objetivo = season.modoObjetivo ?? "";
  if (!objetivo) {
    return { objetivo, cumplido: null };
  }
  if (season.modoJuego === "torneo-rapido") {
    const torneo = season.torneo;
    if (torneo?.campeon) {
      return { objetivo, cumplido: torneo.campeon === season.equipoUsuarioId };
    }
    if (torneo?.eliminado) {
      return { objetivo, cumplido: false };
    }
    return { objetivo, cumplido: null };
  }
  if (posicion === null) {
    return { objetivo, cumplido: null };
  }
  const cumplido =
    objetivo === "ascenso"
      ? posicion <= 2
      : objetivo === "supervivencia"
        ? posicion <= 17
        : objetivo === "cantera-300"
          ? (season.minutosCantera ?? 0) >= 300
          : objetivo === "top10-sin-gastar"
            ? posicion <= 10
            : objetivo === "top6"
              ? posicion <= 6
              : false;
  return { objetivo, cumplido };
}
