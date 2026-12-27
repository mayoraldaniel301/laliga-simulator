import type { AccionesVista, AppState } from "../state";
import { escudoEquipo } from "../ui/escudo";
import { actualizarCabecera, equipoPorId, nombreCorto, TOTAL_JORNADAS } from "./helpers";
import { t } from "../i18n";

type FiltroCalendario = "todas" | "liga" | "copa" | "europa" | "torneo";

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

  const labelFiltro = document.createElement("label");
  labelFiltro.className = "filtro-calendario-label";
  labelFiltro.textContent = `${t("g.filtroCompeticion")} `;
  const selectFiltro = document.createElement("select");
  selectFiltro.id = "filtro-calendario";
  for (const [valor, clave] of [
    ["todas", "g.filtroTodas"],
    ["liga", "g.filtroLiga"],
    ["copa", "g.filtroCopa"],
    ["europa", "g.filtroEuropa"],
    ["torneo", "g.filtroTorneo"],
  ] as Array<[FiltroCalendario, string]>) {
    const op = document.createElement("option");
    op.value = valor;
    op.textContent = t(clave);
    selectFiltro.append(op);
  }
  labelFiltro.append(selectFiltro);
  contenedor.append(labelFiltro);

  const resultadosPorPartido = new Map(
    season.resultados.map((r) => [`${r.jornada}:${r.localId}:${r.visitanteId}`, r]),
  );

  // Liga: las 38 jornadas con resultados.
  const seccionLiga = document.createElement("div");
  seccionLiga.className = "calendario-liga";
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
      const equipoLocal = equipoPorId(estado, fixture.localId);
      const equipoVisitante = equipoPorId(estado, fixture.visitanteId);
      const local = document.createElement("span");
      local.className = "fixture-local";
      local.textContent = nombreCorto(estado, fixture.localId);
      const marcador = document.createElement("strong");
      marcador.textContent = jugado
        ? `${jugado.resultado.golesLocal} - ${jugado.resultado.golesVisitante}`
        : "vs";
      const visitante = document.createElement("span");
      visitante.textContent = nombreCorto(estado, fixture.visitanteId);
      elemento.append(
        ...(equipoLocal ? [escudoEquipo(equipoLocal)] : []),
        local,
        marcador,
        ...(equipoVisitante ? [escudoEquipo(equipoVisitante)] : []),
        visitante,
      );
      lista.append(elemento);
    }
    seccion.append(lista);
    seccionLiga.append(seccion);
  }
  contenedor.append(seccionLiga);

  // Copa del Rey (si ya se jugó).
  const seccionCopa = document.createElement("section");
  seccionCopa.className = "tarjeta calendario-copa";
  const hCopa = document.createElement("h3");
  hCopa.textContent = t("g.filtroCopa");
  seccionCopa.append(hCopa);
  if (!season.copa) {
    const p = document.createElement("p");
    p.className = "estado-vacio";
    p.textContent = "La Copa del Rey se juega al terminar la liga (jornada 38).";
    seccionCopa.append(p);
  } else {
    for (const ronda of season.copa.rondas) {
      const h = document.createElement("h4");
      h.textContent = ronda.nombre;
      seccionCopa.append(h);
      const lista = document.createElement("ul");
      lista.className = "fixture-list";
      for (const e of ronda.eliminatorias) {
        const li = document.createElement("li");
        li.className = "fixture-row";
        li.textContent = `${e.localNombre} ${e.golesLocal} - ${e.golesVisitante} ${e.visitanteNombre}${e.penaltis ? " (pen.)" : ""}`;
        lista.append(li);
      }
      seccionCopa.append(lista);
    }
  }
  contenedor.append(seccionCopa);

  // Competición europea del usuario (si se clasificó).
  const seccionEuropa = document.createElement("section");
  seccionEuropa.className = "tarjeta calendario-europa";
  const hEuropa = document.createElement("h3");
  hEuropa.textContent = t("g.filtroEuropa");
  seccionEuropa.append(hEuropa);
  if (!season.continental) {
    const p = document.createElement("p");
    p.className = "estado-vacio";
    p.textContent = "Sin competición europea esta temporada.";
    seccionEuropa.append(p);
  } else {
    const lista = document.createElement("ul");
    lista.className = "lista-noticias";
    for (const r of season.continental.rondas) {
      const li = document.createElement("li");
      li.textContent = r;
      lista.append(li);
    }
    seccionEuropa.append(lista);
  }
  contenedor.append(seccionEuropa);

  // Torneo rápido (Bloque G P4).
  const seccionTorneo = document.createElement("section");
  seccionTorneo.className = "tarjeta calendario-torneo";
  const hTorneo = document.createElement("h3");
  hTorneo.textContent = t("g.filtroTorneo");
  seccionTorneo.append(hTorneo);
  if (!season.torneo) {
    const p = document.createElement("p");
    p.className = "estado-vacio";
    p.textContent = "El torneo rápido se elige al crear la carrera.";
    seccionTorneo.append(p);
  } else {
    const p = document.createElement("p");
    const tnie = season.torneo;
    p.textContent = tnie.campeon
      ? `Campeón: ${equipoPorId(estado, tnie.campeon)?.nombre ?? tnie.campeon}`
      : tnie.eliminado
        ? "Eliminado del torneo rápido."
        : `Ronda ${tnie.ronda} de 4 · quedan ${tnie.vivos.length} equipos`;
    seccionTorneo.append(p);
    const lista = document.createElement("ul");
    lista.className = "lista-noticias";
    for (const id of tnie.vivos) {
      const li = document.createElement("li");
      li.textContent = equipoPorId(estado, id)?.nombre ?? id;
      lista.append(li);
    }
    seccionTorneo.append(lista);
  }
  contenedor.append(seccionTorneo);

  const aplicarFiltro = () => {
    const filtro = selectFiltro.value as FiltroCalendario;
    seccionLiga.hidden = filtro === "copa" || filtro === "europa" || filtro === "torneo";
    seccionCopa.hidden = filtro === "liga" || filtro === "europa" || filtro === "torneo";
    seccionEuropa.hidden = filtro === "liga" || filtro === "copa" || filtro === "torneo";
    seccionTorneo.hidden = filtro === "liga" || filtro === "copa" || filtro === "europa";
  };
  selectFiltro.addEventListener("change", aplicarFiltro);
  aplicarFiltro();
}
