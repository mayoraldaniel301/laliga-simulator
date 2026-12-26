/** Barra de progreso para un atributo de jugador (1-99), coloreada por valor. */
export function barraAtributo(
  etiqueta: string,
  valor: number,
): HTMLElement {
  const contenedor = document.createElement("div");
  contenedor.className = "atributo";

  const fila = document.createElement("div");
  fila.className = "atributo-fila";
  const texto = document.createElement("span");
  texto.textContent = etiqueta;
  const numero = document.createElement("strong");
  numero.textContent = String(valor);
  fila.append(texto, numero);

  const pista = document.createElement("div");
  pista.className = "atributo-pista";
  pista.setAttribute("role", "progressbar");
  pista.setAttribute("aria-label", etiqueta);
  pista.setAttribute("aria-valuemin", "1");
  pista.setAttribute("aria-valuemax", "99");
  pista.setAttribute("aria-valuenow", String(valor));

  const relleno = document.createElement("span");
  relleno.className = "atributo-relleno";
  relleno.style.width = `${valor}%`;
  pista.append(relleno);

  contenedor.append(fila, pista);
  return contenedor;
}
