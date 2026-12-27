/** Ilustraciones SVG propias para estados vacíos y de error (Bloque G P6). */
export type TipoIlustracion = "vacia" | "busqueda" | "aviso";

const TRAZOS: Record<TipoIlustracion, string> = {
  // Balón vacío, sin relleno.
  vacia:
    '<circle cx="36" cy="36" r="26" fill="none" stroke="currentColor" stroke-width="3"/><path d="M36 22l8 10-4 12h-8l-4-12z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M28 32l-12-3M44 32l12-3M32 44l-7 11M40 44l7 11" stroke="currentColor" stroke-width="2.5"/>',
  // Lupa sobre el vacío.
  busqueda:
    '<circle cx="30" cy="30" r="16" fill="none" stroke="currentColor" stroke-width="3"/><path d="M43 43l16 16" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M24 26h12M30 20v12" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
  // Aviso: triángulo amable.
  aviso:
    '<path d="M36 12L64 58H8z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M36 28v14" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="36" cy="50" r="2.5" fill="currentColor"/>',
};

export function crearIlustracion(tipo: TipoIlustracion): SVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 72 72");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  svg.classList.add("ilustracion-vacia");
  svg.innerHTML = TRAZOS[tipo];
  return svg;
}
