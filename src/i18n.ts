// Sistema de traducciones: español por defecto e inglés.
// El idioma se guarda solo en el navegador (localStorage).
export type Idioma = "es" | "en";

const CLAVE_IDIOMA = "laliga-simulator-idioma";

const TEXTOS: Record<string, { es: string; en: string }> = {
  "nav.panel": { es: "Panel", en: "Home" },
  "nav.plantilla": { es: "Plantilla", en: "Squad" },
  "nav.mercado": { es: "Mercado", en: "Market" },
  "nav.tabla": { es: "Tabla", en: "Table" },
  "nav.calendario": { es: "Calendario", en: "Fixtures" },
  "nav.historial": { es: "Historial", en: "History" },
  "nav.mas": { es: "Más", en: "More" },
  "accion.simular": { es: "Simular jornada", en: "Play matchday" },
  "inicio.titulo": { es: "Elige tu equipo", en: "Choose your team" },
  "inicio.empezar": { es: "Empezar temporada", en: "Start season" },
  "inicio.continuar": { es: "Continuar partida", en: "Continue game" },
  "inicio.nueva": { es: "Nueva partida", en: "New game" },
  "mas.titulo": { es: "Más", en: "More" },
  "mas.competiciones": { es: "Competiciones", en: "Competitions" },
  "mas.palmares": { es: "Palmarés y logros", en: "Honours and achievements" },
  "mas.comparador": { es: "Comparador de jugadores", en: "Player comparison" },
  "mas.reto": { es: "Reto diario", en: "Daily challenge" },
  "mas.ajustes": { es: "Ajustes", en: "Settings" },
  "mas.noticias": { es: "Noticias y rumores", en: "News and rumours" },
};

export function idiomaActual(): Idioma {
  try {
    const guardado = window.localStorage.getItem(CLAVE_IDIOMA);
    return guardado === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}

export function cambiarIdioma(idioma: Idioma): void {
  try {
    window.localStorage.setItem(CLAVE_IDIOMA, idioma);
  } catch {
    // Sin almacenamiento: el idioma queda solo para esta sesión.
  }
  document.documentElement.lang = idioma;
}

/** Devuelve el texto traducido; `clave` es la clave del diccionario. */
export function t(clave: string, textoEspanol?: string): string {
  const entrada = TEXTOS[clave];
  if (!entrada) {
    return textoEspanol ?? clave;
  }
  return idiomaActual() === "en" ? entrada.en : entrada.es;
}

export const IDIOMAS: Array<{ id: Idioma; etiqueta: string }> = [
  { id: "es", etiqueta: "Español" },
  { id: "en", etiqueta: "English" },
];
