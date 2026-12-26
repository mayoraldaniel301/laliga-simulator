// Paleta para las fichas PNG (canvas) según el tema activo.
// Se usa en las fichas de jornada, resumen de temporada y fichaje.
export interface PaletaPNG {
  fondo1: string;
  fondo2: string;
  fondo3: string;
  texto: string;
  textoSuave: string;
  tenue: string;
  acento: string;
  enClaro: boolean;
}

export function paletaPNG(): PaletaPNG {
  const raiz = document.documentElement;
  const enClaro = raiz.dataset.tema === "claro";
  let acento = "";
  try {
    acento = getComputedStyle(raiz).getPropertyValue("--lima").trim();
  } catch {
    acento = "";
  }
  if (enClaro) {
    return {
      fondo1: "#f2f5ec",
      fondo2: "#e7eedd",
      fondo3: "#ffffff",
      texto: "#0d1f17",
      textoSuave: "#2f4539",
      tenue: "#52685c",
      acento: acento || "#2f6a00",
      enClaro: true,
    };
  }
  return {
    fondo1: "#070b16",
    fondo2: "#0d1c15",
    fondo3: "#12271d",
    texto: "#ffffff",
    textoSuave: "#c2d1c6",
    tenue: "#8f8f8f",
    acento: acento || "#c6ff3d",
    enClaro: false,
  };
}
