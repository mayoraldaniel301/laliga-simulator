import type { Team } from "../types";

/**
 * Clubes de Segunda para el modo «Reto desde Segunda» (Bloque G).
 * Ids, nombres y niveles coinciden con `SEGUNDA` en engine/src/temporada.rs;
 * son datos ESTIMADOS (sin fuente verificada para la composición 2026-27).
 * El motor genera las plantillas ficticias al aplicar el modo.
 */
const CLUBES: Array<[string, string, number]> = [
  ["mll", "RCD Mallorca", 74],
  ["gir", "Girona FC", 74],
  ["ovi", "Real Oviedo", 73],
  ["spg", "Sporting de Gijón", 72],
  ["zar", "Real Zaragoza", 71],
  ["lpa", "UD Las Palmas", 72],
  ["gra", "Granada CF", 71],
  ["alm", "UD Almería", 71],
  ["leg", "CD Leganés", 70],
  ["cad", "Cádiz CF", 70],
  ["vll", "Real Valladolid", 69],
  ["alb", "Albacete Balompié", 68],
  ["eib", "SD Eibar", 68],
  ["cor", "Córdoba CF", 68],
  ["hue", "SD Huesca", 68],
  ["bur", "Burgos CF", 68],
  ["ten", "CD Tenerife", 67],
  ["cas", "CD Castellón", 67],
  ["and", "FC Andorra", 67],
  ["mir", "CD Mirandés", 66],
  ["cul", "Cultural Leonesa", 66],
  ["ceu", "AD Ceuta", 65],
];

const PALETA = [
  "#C0392B", "#2471A3", "#1E8449", "#7D3C98", "#B7950B",
  "#CA6F1E", "#117A65", "#922B21", "#2E4053", "#6C3483",
];

/** Escudo procedural para un club de Segunda (sin jugadores en el picker). */
function equipoPicker(id: string, nombre: string, nivel: number, indice: number): Team {
  const corto = nombre
    .split(/\s+/)
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 3)
    .toUpperCase();
  return {
    id,
    nombre,
    nombreCorto: corto.length >= 2 ? corto : id.toUpperCase(),
    colorPrincipal: PALETA[indice % PALETA.length],
    presupuestoFichajes: Math.max(4, 8 + (nivel - 60)),
    topeSalarial: 60 + nivel * 1.5,
    nivelGeneral: nivel,
    jugadores: [],
    formacion: "4-4-2",
    estilo: "equilibrado",
    escudoForma: "escudo",
    escudoArchivo: "",
  };
}

export const EQUIPOS_SEGUNDA: Team[] = CLUBES.map(([id, nombre, nivel], i) =>
  equipoPicker(id, nombre, nivel, i),
);
