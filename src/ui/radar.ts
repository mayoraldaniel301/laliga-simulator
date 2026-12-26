import type { Player } from "../types";

const ATRIBUTOS: Array<{ clave: keyof Player; etiqueta: string }> = [
  { clave: "ritmo", etiqueta: "Ritmo" },
  { clave: "tiro", etiqueta: "Tiro" },
  { clave: "pase", etiqueta: "Pase" },
  { clave: "regate", etiqueta: "Regate" },
  { clave: "defensa", etiqueta: "Defensa" },
  { clave: "fisico", etiqueta: "Físico" },
];

const NS = "http://www.w3.org/2000/svg";

function punto(cx: number, cy: number, radio: number, angulo: number): [number, number] {
  return [cx + radio * Math.cos(angulo), cy + radio * Math.sin(angulo)];
}

/** Radar hexagonal de los seis atributos del jugador (SVG accesible). */
export function radarJugador(jugador: Player): SVGSVGElement {
  const cx = 120;
  const cy = 112;
  const radio = 78;
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 240 232");
  svg.setAttribute("class", "radar-jugador");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Radar de atributos de ${jugador.nombre}`);
  const titulo = document.createElementNS(NS, "title");
  titulo.textContent = `Radar de atributos de ${jugador.nombre}`;
  svg.append(titulo);

  const ángulos = ATRIBUTOS.map((_, i) => -Math.PI / 2 + (i * Math.PI * 2) / ATRIBUTOS.length);

  for (const fraccion of [0.25, 0.5, 0.75, 1]) {
    const anillo = document.createElementNS(NS, "polygon");
    anillo.setAttribute(
      "points",
      ángulos
        .map((a) => punto(cx, cy, radio * fraccion, a).map((n) => n.toFixed(1)).join(","))
        .join(" "),
    );
    anillo.setAttribute("class", "radar-anillo");
    svg.append(anillo);
  }

  ángulos.forEach((angulo, i) => {
    const [x, y] = punto(cx, cy, radio, angulo);
    const eje = document.createElementNS(NS, "line");
    eje.setAttribute("x1", String(cx));
    eje.setAttribute("y1", String(cy));
    eje.setAttribute("x2", x.toFixed(1));
    eje.setAttribute("y2", y.toFixed(1));
    eje.setAttribute("class", "radar-eje");
    svg.append(eje);

    const [lx, ly] = punto(cx, cy, radio + 22, angulo);
    const etiqueta = document.createElementNS(NS, "text");
    etiqueta.setAttribute("x", lx.toFixed(1));
    etiqueta.setAttribute("y", (ly + 4).toFixed(1));
    etiqueta.setAttribute("text-anchor", lx < cx - 4 ? "end" : lx > cx + 4 ? "start" : "middle");
    etiqueta.setAttribute("class", "radar-etiqueta");
    etiqueta.textContent = ATRIBUTOS[i].etiqueta;
    svg.append(etiqueta);
  });

  const valores = ATRIBUTOS.map((a) => Math.max(1, Math.min(99, jugador[a.clave] as number)));
  const poligono = document.createElementNS(NS, "polygon");
  poligono.setAttribute(
    "points",
    valores
      .map((valor, i) => {
        const [x, y] = punto(cx, cy, (radio * valor) / 100, ángulos[i]);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" "),
  );
  poligono.setAttribute("class", "radar-poligono");
  svg.append(poligono);

  return svg;
}
