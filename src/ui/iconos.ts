// Iconos SVG en línea (sin emojis) para eventos, premios y logros.
type Icono = "gol" | "ocasion" | "tarjeta" | "roja" | "penalti" | "corner" | "cambio" | "lesion" | "trofeo" | "check" | "pendiente";

const TRAZOS: Record<Icono, string> = {
  gol: '<circle cx="12" cy="12" r="9"/><path d="M12 7l3.2 2.3-1.2 3.8h-4L8.8 9.3z"/><path d="M12 3v4M4.2 9.5l4.6-.2M6.4 18.6l3.4-5.5M17.6 18.6l-3.4-5.5M19.8 9.5l-4.6-.2"/>',
  ocasion: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  tarjeta: '<rect x="7" y="3" width="10" height="18" rx="2" fill="#f5c542" stroke="none"/>',
  roja: '<rect x="7" y="3" width="10" height="18" rx="2" fill="#e5484d" stroke="none"/>',
  penalti: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  corner: '<path d="M6 21V4h11l-3 4 3 4H6"/>',
  cambio: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  lesion: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  trofeo: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  pendiente: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
};

const COLOR: Record<Icono, string> = {
  gol: "currentColor",
  ocasion: "currentColor",
  tarjeta: "currentColor",
  roja: "currentColor",
  penalti: "currentColor",
  corner: "currentColor",
  cambio: "currentColor",
  lesion: "#ff7b7b",
  trofeo: "var(--lima)",
  check: "var(--lima)",
  pendiente: "var(--texto-tenue)",
};

export function iconoSvg(nombre: string): string {
  const clave = (nombre in TRAZOS ? nombre : "ocasion") as Icono;
  return `<svg class="icono-svg icono-${clave}" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="${COLOR[clave]}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRAZOS[clave]}</svg>`;
}

export function icono(tipo: Icono): HTMLElement {
  const span = document.createElement("span");
  span.className = `icono-envoltura icono-envoltura-${tipo}`;
  span.innerHTML = iconoSvg(tipo);
  return span;
}
