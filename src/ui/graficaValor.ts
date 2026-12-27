/** Gráfica de línea del historial de valor de mercado (SVG propio). */
export function graficaValor(valores: number[]): SVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 280 90");
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("grafica-valor");
  const limpios = valores.filter((v) => Number.isFinite(v));
  if (limpios.length === 0) {
    return svg;
  }
  const min = Math.min(...limpios);
  const max = Math.max(...limpios);
  const rango = Math.max(1, max - min);
  const punto = (i: number, v: number): [number, number] => {
    const x = limpios.length === 1 ? 140 : 8 + (i * 264) / (limpios.length - 1);
    const y = 78 - ((v - min) / rango) * 62;
    return [x, y];
  };
  if (limpios.length > 1) {
    const linea = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    linea.setAttribute(
      "points",
      limpios.map((v, i) => punto(i, v).join(",")).join(" "),
    );
    linea.setAttribute("fill", "none");
    linea.setAttribute("stroke", "currentColor");
    linea.setAttribute("stroke-width", "2.5");
    svg.append(linea);
  }
  const [ultimoX, ultimoY] = punto(limpios.length - 1, limpios[limpios.length - 1]);
  const circulo = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  circulo.setAttribute("cx", String(ultimoX));
  circulo.setAttribute("cy", String(ultimoY));
  circulo.setAttribute("r", "4");
  circulo.setAttribute("fill", "currentColor");
  svg.append(circulo);
  return svg;
}
