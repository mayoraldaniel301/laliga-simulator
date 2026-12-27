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

type EquipoEscudo = Pick<
  Team,
  | "id"
  | "nombre"
  | "nombreCorto"
  | "colorPrincipal"
  | "colorSecundario"
  | "escudoForma"
  | "escudoArchivo"
  | "nivelGeneral"
  | "camisetaLocalPrincipal"
  | "camisetaLocalSecundaria"
  | "camisetaLocalPatron"
  | "camisetaVisitantePrincipal"
  | "camisetaVisitanteSecundaria"
  | "camisetaVisitantePatron"
>;

export type FormaEscudo = "escudo" | "circulo" | "rombo" | "hexagono" | "bandera";

const FORMAS: FormaEscudo[] = ["escudo", "circulo", "rombo", "hexagono", "bandera"];

function formaDe(equipo: EquipoEscudo): FormaEscudo {
  const forma = equipo.escudoForma as FormaEscudo | undefined;
  if (forma && FORMAS.includes(forma)) {
    return forma;
  }
  return FORMAS[hashTexto(equipo.id) % FORMAS.length];
}

function secuenciaForma(forma: FormaEscudo): string {
  switch (forma) {
    case "circulo":
      return `<circle cx="32" cy="36" r="29"/>`;
    case "rombo":
      return `<polygon points="32,2 62,36 32,70 2,36"/>`;
    case "hexagono":
      return `<polygon points="32,2 58,17 58,50 32,64 6,50 6,17"/>`;
    case "bandera":
      return `<path d="M5 6h54v54c0 5-4 8-9 8H14c-5 0-9-3-9-8z"/>`;
    default:
      return `<path d="M6 4h52v34c0 14-12 24-26 30C18 62 6 52 6 38z"/>`;
  }
}

/**
 * Escudo SVG procedural: forma (escudo, círculo, rombo, hexágono o
 * bandera), colores del club, patrón, detalles únicos y siglas. No usa
 * escudos oficiales: todo se dibuja con código.
 */
export function escudoSvg(equipo: EquipoEscudo): string {
  const semilla = hashTexto(equipo.id);
  const fondo = equipo.colorPrincipal;
  const secundario =
    equipo.colorSecundario && equipo.colorSecundario !== fondo
      ? equipo.colorSecundario
      : esColorClaro(fondo)
        ? "#0b0b0b"
        : "#ffffff";
  const texto = esColorClaro(fondo) ? "#0b0b0b" : "#ffffff";
  const forma = formaDe(equipo);
  const figura = secuenciaForma(forma);
  const clipId = `esc-${equipo.id}-${semilla}`;
  const detalle = semilla % 3;

  // Patrón: franjas verticales, banda diagonal o mitad.
  let relleno = "";
  if (detalle === 0) {
    relleno = [14, 26, 38, 50]
      .map((x) => `<rect x="${x}" y="0" width="6" height="74" fill="${secundario}"/>`)
      .join("");
  } else if (detalle === 1) {
    relleno = `<path d="M0 0h18L64 48v16H48L0 18z" fill="${secundario}"/>`;
  } else {
    relleno = `<rect x="32" y="0" width="32" height="74" fill="${secundario}"/>`;
  }

  // Detalles únicos: chevrón, estrella o doble filete.
  const detalles = [
    `<path d="M12 54l20 12 20-12v8L32 72 12 62z" fill="${secundario}" opacity="0.9"/>`,
    `<path d="M32 8l3.2 6.8 7.3 1-5.3 5.2 1.3 7.3L32 24.8 25.5 28.3l1.3-7.3L21.5 15.8l7.3-1z" fill="${secundario}"/>`,
    `<path d="M9 9h46v43c0 11-10 19-23 24C19 71 9 63 9 52z" fill="none" stroke="${secundario}" stroke-width="2.5" opacity="0.85"/>`,
  ][detalle];

  // Estrellas de nivel: hasta 3 estrellas pequeñas en la parte superior.
  const estrellasNivel = Math.max(
    0,
    Math.min(3, Math.floor(((equipo.nivelGeneral ?? 75) - 72) / 6)),
  );
  const estrellas = Array.from({ length: estrellasNivel })
    .map(
      (_, i) =>
        `<circle cx="${32 - (estrellasNivel - 1) * 4 + i * 8}" cy="9" r="2.2" fill="${texto}"/>`,
    )
    .join("");

  const siglas = equipo.nombreCorto.slice(0, 3).toUpperCase();
  const tamano = siglas.length > 3 ? 14 : 19;

  const contorno = figura.replace(
    "/>",
    ` fill="${fondo}" stroke="rgba(255,255,255,0.85)" stroke-width="2.5"/>`,
  );
  return `<svg viewBox="0 0 64 72" role="img" aria-hidden="true" focusable="false" data-forma="${forma}" style="width:100%;height:100%;display:block">
    <defs><clipPath id="${clipId}">${figura}</clipPath></defs>
    <g clip-path="url(#${clipId})">
      <rect x="0" y="0" width="64" height="74" fill="${fondo}"/>
      ${relleno}
      ${detalles}
    </g>
    ${contorno}
    <text x="32" y="${forma === "bandera" ? 42 : 41}" text-anchor="middle" font-family="Arial, sans-serif" font-weight="900" font-size="${tamano}" fill="${texto}" stroke="rgba(0,0,0,0.4)" stroke-width="0.7">${siglas}</text>
    ${estrellas}
  </svg>`;
}

/** Escudo como elemento HTML (span con el SVG dentro). */
export function escudoEquipo(equipo: EquipoEscudo): HTMLSpanElement {
  const escudo = document.createElement("span");
  escudo.className = "escudo escudo-svg";
  escudo.dataset.escudoEquipo = equipo.id;
  const archivo = equipo.escudoArchivo;
  if (archivo) {
    escudo.dataset.escudoArchivo = archivo;
  }
  escudo.innerHTML = escudoSvg(equipo);
  escudo.setAttribute("aria-hidden", "true");
  escudo.title = equipo.nombre;
  return escudo;
}

export type VarianteCamiseta = "local" | "visitante";

/** Colores y patrón de la camiseta según la variante (local o visitante). */
function coloresCamiseta(
  equipo: EquipoEscudo,
  variante: VarianteCamiseta,
): { principal: string; secundaria: string; patron: string } {
  const principal =
    (variante === "local"
      ? equipo.camisetaLocalPrincipal
      : equipo.camisetaVisitantePrincipal) || equipo.colorPrincipal;
  const secundaria =
    (variante === "local"
      ? equipo.camisetaLocalSecundaria
      : equipo.camisetaVisitanteSecundaria) ||
    equipo.colorSecundario ||
    (esColorClaro(principal) ? "#111111" : "#ffffff");
  const patron =
    (variante === "local"
      ? equipo.camisetaLocalPatron
      : equipo.camisetaVisitantePatron) || "llano";
  return { principal, secundaria, patron: patron || "llano" };
}

/** Camiseta SVG como elemento HTML, con tamaño desde CSS. */
export function camisetaEquipo(
  equipo: EquipoEscudo,
  variante: VarianteCamiseta = "local",
): HTMLSpanElement {
  const camiseta = document.createElement("span");
  camiseta.className = `camiseta-equipo camiseta-${variante}`;
  camiseta.innerHTML = camisetaSvg(equipo, variante);
  camiseta.setAttribute("aria-hidden", "true");
  camiseta.title =
    variante === "local"
      ? `Camiseta local de ${equipo.nombre}`
      : `Camiseta visitante de ${equipo.nombre}`;
  return camiseta;
}

/** Camiseta SVG procedural con los colores reales del club (local o visitante). */
export function camisetaSvg(
  equipo: EquipoEscudo,
  variante: VarianteCamiseta = "local",
): string {
  const { principal, secundaria, patron } = coloresCamiseta(equipo, variante);
  const semilla = hashTexto(`${equipo.id}-${variante}`);
  const clipId = `cam-${equipo.id}-${semilla}`;
  let rayas = "";
  if (patron === "franjas") {
    rayas = [22, 34, 46, 58]
      .map((x) => `<rect x="${x}" y="14" width="6" height="50" fill="${secundaria}"/>`)
      .join("");
  } else if (patron === "banda") {
    rayas = `<path d="M10 64L62 16h10L20 64z" fill="${secundaria}"/><path d="M12 38L40 16h10L22 38z" fill="${secundaria}" opacity="0.75"/>`;
  } else if (patron === "mitades") {
    rayas = `<rect x="40" y="14" width="40" height="50" fill="${secundaria}"/>`;
  } else {
    rayas = `<path d="M10 60h60v4H10z" fill="${secundaria}" opacity="0.85"/>`;
  }
  return `<svg viewBox="0 0 80 72" aria-hidden="true" focusable="false" data-patron="${patron}" data-variante="${variante}" style="width:100%;height:100%;display:block">
    <defs><clipPath id="${clipId}"><path d="M25 8 8 18l6 14 9-4v34h34V28l9 4 6-14L55 8 46 5c-2 5-10 5-12 0z"/></clipPath></defs>
    <path d="M25 8 8 18l6 14 9-4v34h34V28l9 4 6-14L55 8 46 5c-2 5-10 5-12 0z" fill="${principal}" stroke="rgba(255,255,255,0.65)" stroke-width="2"/>
    <g clip-path="url(#${clipId})">${rayas}</g>
    <path d="M31 6c2 4 16 4 18 0" fill="none" stroke="rgba(0,0,0,0.4)" stroke-width="2"/>
    <path d="M14 18l6 14 4-2-5-13z" fill="${secundaria}" opacity="0.9"/>
  </svg>`;
}

// ===== Escudos propios desde public/escudos/ =====

let escudosPropios = new Map<string, string>();
let manifiestoPedido = false;
// Base inicial desde el entorno: en GitHub Pages es "/laliga-simulator/";
// sin esto, el primer pintado pedía "/escudos/…" y devolvía 404.
let baseEscudos = import.meta.env.BASE_URL || "/";
/** SVG procedural de cada elemento, para restaurarlo si la imagen falla. */
const procedurales = new WeakMap<HTMLElement, string>();

interface ManifiestoEscudos {
  escudos?: unknown;
}

/**
 * Carga `escudos/manifest.json` (lista de archivos, p. ej. `rma.svg` o
 * `rma.png`). Si un equipo tiene archivo propio se usa ese; si no, se
 * mantiene el escudo procedural. Un fallo de red no rompe nada.
 */
export async function cargarEscudosPropios(base: string = "/"): Promise<void> {
  baseEscudos = base;
  if (manifiestoPedido) {
    return;
  }
  manifiestoPedido = true;
  try {
    const respuesta = await fetch(`${base}escudos/manifest.json`, {
      cache: "no-cache",
    });
    if (!respuesta.ok) {
      return;
    }
    const datos = (await respuesta.json()) as ManifiestoEscudos;
    if (!Array.isArray(datos.escudos)) {
      return;
    }
    const mapa = new Map<string, string>();
    for (const entrada of datos.escudos) {
      if (typeof entrada !== "string" || !/^[a-z0-9_-]+\.(svg|png|webp)$/i.test(entrada)) {
        continue;
      }
      const id = entrada.replace(/\.[a-z]+$/i, "").toLowerCase();
      mapa.set(id, `${base}escudos/${entrada}`);
    }
    escudosPropios = mapa;
  } catch {
    // Sin red o sin manifiesto: escudos procedurales.
  }
}

/** Sustituye los escudos de los equipos que tengan archivo propio. */
export function aplicarEscudosPropios(raiz: ParentNode = document): void {
  raiz.querySelectorAll<HTMLElement>(".escudo[data-escudo-equipo]").forEach((elemento) => {
    // La cortinilla de transición se queda con el procedural: aparece al
    // instante y no debe esperar a cargar el archivo real.
    if (elemento.closest(".cortinilla")) {
      return;
    }
    const id = elemento.dataset.escudoEquipo;
    // Primero el manifiesto; si no está, el archivo indicado en teams.json
    // (campo escudoArchivo guardado en el dataset al crear el escudo).
    const desdeDatos = elemento.dataset.escudoArchivo
      ? `${baseEscudos}escudos/${elemento.dataset.escudoArchivo}`
      : undefined;
    const url = (id ? escudosPropios.get(id) : undefined) ?? desdeDatos;
    if (!url || elemento.classList.contains("escudo-propio")) {
      return;
    }
    // reservar el tamaño fijo del contenedor (.escudo) evita saltos al cargar
    if (!procedurales.has(elemento)) {
      procedurales.set(elemento, elemento.innerHTML);
    }
    elemento.innerHTML = "";
    const imagen = document.createElement("img");
    imagen.src = url;
    imagen.alt = elemento.title || id || "";
    imagen.loading = "lazy";
    imagen.width = 64;
    imagen.height = 72;
    imagen.className = "escudo-propio-img";
    imagen.addEventListener("error", () => {
      // Si el archivo falla, se vuelve al escudo procedural (nunca se borra
      // el elemento: sin escudo, el hueco rompería la fila).
      elemento.classList.remove("escudo-propio");
      elemento.innerHTML = procedurales.get(elemento) ?? "";
      elemento.dispatchEvent(new CustomEvent("escudo-fallo", { bubbles: true }));
    });
    elemento.append(imagen);
    elemento.classList.add("escudo-propio");
  });
}

/** Solo para tests: cuántos escudos propios hay cargados. */
export function hayEscudoPropio(id: string): boolean {
  return escudosPropios.has(id.toLowerCase());
}
