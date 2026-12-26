import type { AccionesVista, AppState } from "../state";
import { actualizarCabecera, nombreCorto, TOTAL_JORNADAS } from "./helpers";

export function pintarCalendario(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const season = estado.season;
  if (!season) {
    return;
  }

  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Calendario";
  contenedor.append(titulo);

  const resultadosPorPartido = new Map(
    season.resultados.map((r) => [
      `${r.jornada}:${r.localId}:${r.visitanteId}`,
      r,
    ]),
  );

  for (let jornada = 1; jornada <= TOTAL_JORNADAS; jornada++) {
    const seccion = document.createElement("section");
    seccion.className = "jornada-calendario tarjeta";
    if (jornada === season.jornadaActual) {
      seccion.classList.add("jornada-actual");
    }

    const encabezado = document.createElement("h3");
    encabezado.textContent = `Jornada ${jornada}`;
    if (jornada === season.jornadaActual) {
      const etiqueta = document.createElement("span");
      etiqueta.className = "etiqueta-titular";
      etiqueta.textContent = "Actual";
      encabezado.append(etiqueta);
    }
    seccion.append(encabezado);

    const lista = document.createElement("ul");
    lista.className = "fixture-list";
    for (const fixture of season.calendario) {
      if (fixture.jornada !== jornada) {
        continue;
      }
      const jugado = resultadosPorPartido.get(
        `${fixture.jornada}:${fixture.localId}:${fixture.visitanteId}`,
      );

      const elemento = document.createElement("li");
      elemento.className = "fixture-row";
      if (fixture.localId === estado.equipoId || fixture.visitanteId === estado.equipoId) {
        elemento.classList.add("mi-equipo");
      }

      const local = document.createElement("span");
      local.className = "fixture-local";
      local.textContent = nombreCorto(estado, fixture.localId);
      const marcador = document.createElement("strong");
      marcador.textContent = jugado
        ? `${jugado.resultado.golesLocal} - ${jugado.resultado.golesVisitante}`
        : "vs";
      const visitante = document.createElement("span");
      visitante.textContent = nombreCorto(estado, fixture.visitanteId);

      elemento.append(local, marcador, visitante);
      lista.append(elemento);
    }
    seccion.append(lista);
    contenedor.append(seccion);
  }
}
