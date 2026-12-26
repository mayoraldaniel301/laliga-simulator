/** Tarjeta genérica con título opcional y un cuerpo donde meter contenido. */
export function crearTarjeta(
  titulo?: string,
  clase?: string,
): {
  tarjeta: HTMLElement;
  cuerpo: HTMLElement;
} {
  const tarjeta = document.createElement("section");
  tarjeta.className = clase ? `tarjeta ${clase}` : "tarjeta";

  if (titulo) {
    const encabezado = document.createElement("h3");
    encabezado.textContent = titulo;
    tarjeta.append(encabezado);
  }

  const cuerpo = document.createElement("div");
  tarjeta.append(cuerpo);
  return { tarjeta, cuerpo };
}
