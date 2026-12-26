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

function hashTexto(texto: string): number {
  let h = 2166136261;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Color secundario determinista para el patrón del escudo/camiseta. */
function colorSecundario(hex: string, semilla: number): string {
  const claro = esColorClaro(hex);
  const base = claro ? "#0b0b0b" : "#ffffff";
  const alternativo = ["#facc15", "#38bdf8", "#ef4444", "#22c55e", "#a855f7"][
    semilla % 5
  ];
  return semilla % 3 === 0 ? alternativo : base;
}

/**
 * Escudo SVG procedural: forma de escudo, patrón (franjas, banda o mitades)
 * y siglas. Sin imágenes ni escudos oficiales; todo se dibuja con código.
 */
export function escudoSvg(equipo: Pick<Team, "id" | "nombreCorto" | "colorPrincipal">): string {
  const semilla = hashTexto(equipo.id);
  const fondo = equipo.colorPrincipal;
  const secundario = colorSecundario(fondo, semilla);
  const texto = esColorClaro(fondo) ? "#0b0b0b" : "#ffffff";
  const patron = semilla % 3;

  let relleno = "";
  if (patron === 0) {
    relleno = `<path d="M19 0h10v32H19zM39 0h10v32H39z" fill="${secundario}"/>`;
  } else if (patron === 1) {
    relleno = `<path d="M0 0h18L64 44v14H46L0 14z" fill="${secundario}"/>`;
  } else {
    relleno = `<path d="M32 0h32v60H32z" fill="${secundario}"/>`;
  }

  return `<svg viewBox="0 0 64 68" role="img" aria-hidden="true" focusable="false" style="width:100%;height:100%;display:block">
    <defs><clipPath id="esc-${semilla}"><path d="M4 3h56v32c0 15-13 24-28 30C17 59 4 50 4 35z"/></clipPath></defs>
    <path d="M4 3h56v32c0 15-13 24-28 30C17 59 4 50 4 35z" fill="${fondo}"/>
    <g clip-path="url(#esc-${semilla})">${relleno}</g>
    <path d="M4 3h56v32c0 15-13 24-28 30C17 59 4 50 4 35z" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2.5"/>
    <text x="32" y="37" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="${equipo.nombreCorto.length > 3 ? 14 : 18}" fill="${texto}" stroke="rgba(0,0,0,0.35)" stroke-width="0.6">${equipo.nombreCorto.slice(0, 3)}</text>
  </svg>`;
}

/** Escudo como elemento HTML (span con el SVG dentro). */
export function escudoEquipo(
  equipo: Pick<Team, "id" | "nombre" | "nombreCorto" | "colorPrincipal">,
): HTMLSpanElement {
  const escudo = document.createElement("span");
  escudo.className = "escudo escudo-svg";
  escudo.innerHTML = escudoSvg(equipo);
  escudo.setAttribute("aria-hidden", "true");
  escudo.title = equipo.nombre;
  return escudo;
}

/** Camiseta SVG como elemento HTML, con tamaño desde CSS. */
export function camisetaEquipo(
  equipo: Pick<Team, "id" | "nombre" | "colorPrincipal">,
): HTMLSpanElement {
  const camiseta = document.createElement("span");
  camiseta.className = "camiseta-equipo";
  camiseta.innerHTML = camisetaSvg(equipo);
  camiseta.setAttribute("aria-hidden", "true");
  camiseta.title = `Camiseta de ${equipo.nombre}`;
  return camiseta;
}

/** Camiseta SVG procedural (manga corta, franjas y cuello). */
export function camisetaSvg(equipo: Pick<Team, "id" | "colorPrincipal">): string {
  const semilla = hashTexto(equipo.id);
  const fondo = equipo.colorPrincipal;
  const secundario = colorSecundario(fondo, semilla);
  const patron = semilla % 3;
  let rayas = "";
  if (patron === 0) {
    rayas = [22, 34, 46, 58].map((x) => `<rect x="${x}" y="18" width="6" height="44" fill="${secundario}"/>`).join("");
  } else if (patron === 1) {
    rayas = `<path d="M12 62L62 18h8L20 62z" fill="${secundario}"/><path d="M12 36L40 18h10L22 36z" fill="${secundario}" opacity="0.7"/>`;
  } else {
    rayas = `<rect x="40" y="18" width="40" height="44" fill="${secundario}"/>`;
  }
  return `<svg viewBox="0 0 80 70" aria-hidden="true" focusable="false" style="width:100%;height:100%;display:block">
    <path d="M25 8 8 18l6 14 9-4v34h34V28l9 4 6-14L55 8 46 5c-2 5-10 5-12 0z" fill="${fondo}" stroke="rgba(255,255,255,0.65)" stroke-width="2"/>
    <defs><clipPath id="cam-${semilla}"><path d="M25 8 8 18l6 14 9-4v34h34V28l9 4 6-14L55 8 46 5c-2 5-10 5-12 0z"/></clipPath></defs>
    <g clip-path="url(#cam-${semilla})">${rayas}</g>
    <path d="M31 6c2 4 16 4 18 0" fill="none" stroke="rgba(0,0,0,0.4)" stroke-width="2"/>
  </svg>`;
}
