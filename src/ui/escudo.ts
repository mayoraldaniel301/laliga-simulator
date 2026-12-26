import type { Team } from "../types";

/** Luminancia percibida de un color hex; elige texto oscuro o claro. */
export function esColorClaro(hex: string): boolean {
  const limpio = hex.replace("#", "");
  const expandido =
    limpio.length === 3
      ? limpio
          .split("")
          .map((c) => c + c)
          .join("")
      : limpio;
  if (expandido.length !== 6) {
    return false;
  }
  const rgb = [0, 2, 4].map((i) => parseInt(expandido.slice(i, i + 2), 16) / 255);
  const luminancia = rgb.reduce(
    (total, canal, i) =>
      total + (i === 1 ? 0.7152 : i === 2 ? 0.0722 : 0.2126) * canal,
    0,
  );
  return luminancia > 0.55;
}

/** Círculo con el color del equipo y sus siglas dentro. */
export function escudoEquipo(
  equipo: Pick<Team, "nombre" | "nombreCorto" | "colorPrincipal">,
): HTMLSpanElement {
  const escudo = document.createElement("span");
  escudo.className = "escudo";
  escudo.style.backgroundColor = equipo.colorPrincipal;
  escudo.style.color = esColorClaro(equipo.colorPrincipal) ? "#111827" : "#fff";
  if (equipo.nombreCorto.length > 3) {
    escudo.style.fontSize = "0.58rem";
  }
  escudo.textContent = equipo.nombreCorto;
  escudo.setAttribute("aria-hidden", "true");
  escudo.title = equipo.nombre;
  return escudo;
}
