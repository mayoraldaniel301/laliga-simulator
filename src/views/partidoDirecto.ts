// Bloque B, punto 7: partido en directo con panel de cambios y ajustes.
// El resultado ya está calculado; al aplicar un cambio se recalcula solo el
// tramo restante en el motor y se vuelve a revelar la narración.
import type { AccionesVista, AppState } from "../state";
import type { MatchdayResult, MatchEvent, Player, Team } from "../types";
import { iconoSvg } from "../ui/iconos";
import { escudoEquipo } from "../ui/escudo";

function crearEstadisticasPartido(
  resultado: MatchdayResult["resultado"],
  nombreLocal: string,
  nombreVisitante: string,
): HTMLElement[] {
  const filas: Array<[string, string | number, string | number, string]> = [];
  filas.push(
    ["Córners", resultado.cornersLocal ?? 0, resultado.cornersVisitante ?? 0, ""],
    ["Amarillas", resultado.tarjetasLocal ?? 0, resultado.tarjetasVisitante ?? 0, ""],
    ["Rojas", resultado.rojasLocal ?? 0, resultado.rojasVisitante ?? 0, ""],
    ["Penaltis", resultado.penaltisLocal ?? 0, resultado.penaltisVisitante ?? 0, ""],
  );
  const rejilla = document.createElement("div");
  rejilla.className = "directo-estadisticas";
  rejilla.setAttribute("aria-label", `Estadísticas: ${nombreLocal} contra ${nombreVisitante}`);
  for (const [etiqueta, local, visitante] of filas) {
    const fila = document.createElement("div");
    fila.className = "estadistica-fila";
    const valorLocal = document.createElement("strong");
    valorLocal.textContent = String(local);
    const nombre = document.createElement("span");
    nombre.textContent = etiqueta;
    const valorVisitante = document.createElement("strong");
    valorVisitante.textContent = String(visitante);
    fila.append(valorLocal, nombre, valorVisitante);
    rejilla.append(fila);
  }
  return [rejilla];
}

let temporizadorDirecto: number | null = null;

/** Detiene la reproducción del directo (se llama al cambiar de vista). */
export function cancelarDirecto(): void {
  if (temporizadorDirecto !== null) {
    window.clearInterval(temporizadorDirecto);
    temporizadorDirecto = null;
  }
}

/**
 * Bloque de narración minuto a minuto: arranca solo, permite cambiar la
 * velocidad (1x, 2x, 4x), saltar al final y abrir el panel de cambios y
 * ajustes en directo (punto 7).
 */
export function crearDirecto(
  narracionInicial: MatchEvent[],
  local: Team | undefined,
  visitante: Team | undefined,
  resultado: MatchdayResult["resultado"],
  estado: AppState,
  acciones: AccionesVista,
): HTMLElement {
  cancelarDirecto();
  let narracion = [...narracionInicial];
  const bloque = document.createElement("section");
  bloque.className = "tarjeta directo";

  const titulo = document.createElement("h3");
  titulo.textContent = "Partido en directo · minuto a minuto";
  bloque.append(titulo);

  // Marcador grande con los escudos a cada lado y barra de eventos.
  const marcador = document.createElement("p");
  marcador.className = "directo-marcador";
  marcador.setAttribute("aria-live", "polite");
  const nombreLocal = local?.nombreCorto ?? "";
  const nombreVisitante = visitante?.nombreCorto ?? "";
  const minutoFinal = 90;
  const marcadorFila = document.createElement("div");
  marcadorFila.className = "directo-marcador-fila";
  if (local) {
    const escudoLocal = escudoEquipo(local);
    escudoLocal.classList.add("directo-escudo");
    marcadorFila.append(escudoLocal);
  }
  marcadorFila.append(marcador);
  if (visitante) {
    const escudoVisitante = escudoEquipo(visitante);
    escudoVisitante.classList.add("directo-escudo");
    marcadorFila.append(escudoVisitante);
  }
  const barraEventos = document.createElement("div");
  barraEventos.className = "directo-barra-eventos";
  barraEventos.setAttribute("aria-hidden", "true");
  const barraRelleno = document.createElement("span");
  barraEventos.append(barraRelleno);
  const pintarMarcador = (gl: number, gv: number, minuto: number) => {
    marcador.textContent = `${nombreLocal} ${gl} - ${gv} ${nombreVisitante} · ${minuto}'`;
    barraRelleno.style.width = `${Math.min(100, (minuto / minutoFinal) * 100)}%`;
  };
  pintarMarcador(0, 0, 0);
  bloque.append(marcadorFila, barraEventos);

  // Posesión animada y mapa de calor del partido.
  const posesionLocal = Math.min(
    100,
    Math.max(0, Math.round(resultado.posesionLocal ?? 50)),
  );
  const posesionVisitante = 100 - posesionLocal;
  const stats = document.createElement("div");
  stats.className = "directo-stats";

  const posesion = document.createElement("div");
  posesion.className = "posesion";
  posesion.setAttribute("role", "img");
  posesion.setAttribute(
    "aria-label",
    `Posesión: ${nombreLocal} ${posesionLocal} %, ${nombreVisitante} ${posesionVisitante} %`,
  );
  const posesionBarra = document.createElement("div");
  posesionBarra.className = "posesion-barra";
  const tramoLocal = document.createElement("span");
  tramoLocal.className = "posesion-local";
  const tramoVisitante = document.createElement("span");
  tramoVisitante.className = "posesion-visitante";
  posesionBarra.append(tramoLocal, tramoVisitante);
  const posesionTexto = document.createElement("div");
  posesionTexto.className = "posesion-texto";
  const textoLocal = document.createElement("span");
  textoLocal.textContent = `${nombreLocal} ${posesionLocal} %`;
  const textoVisitante = document.createElement("span");
  textoVisitante.textContent = `${posesionVisitante} % ${nombreVisitante}`;
  posesionTexto.append(textoLocal, textoVisitante);
  posesion.append(posesionBarra, posesionTexto);

  const mapaCalor = document.createElement("div");
  mapaCalor.className = "mapa-calor";
  mapaCalor.setAttribute("role", "img");
  mapaCalor.setAttribute(
    "aria-label",
    `Mapa de calor: ${nombreLocal} ${posesionLocal} % de posesión`,
  );
  mapaCalor.style.setProperty("--posesion-local", `${posesionLocal}%`);
  const mapaLocal = document.createElement("span");
  mapaLocal.className = "mapa-calor-local";
  const mapaVisitante = document.createElement("span");
  mapaVisitante.className = "mapa-calor-visitante";
  mapaCalor.append(mapaLocal, mapaVisitante);

  stats.append(posesion, mapaCalor, ...crearEstadisticasPartido(resultado, nombreLocal, nombreVisitante));
  bloque.append(stats);
  window.requestAnimationFrame(() => {
    tramoLocal.style.width = `${posesionLocal}%`;
    tramoVisitante.style.width = `${posesionVisitante}%`;
  });

  const controles = document.createElement("div");
  controles.className = "controles-directo";
  const textoVelocidad = document.createElement("span");
  textoVelocidad.className = "jugador-extra";
  textoVelocidad.textContent = "Velocidad:";
  controles.append(textoVelocidad);

  const lista = document.createElement("ul");
  lista.className = "narracion";
  lista.tabIndex = 0;
  lista.setAttribute("aria-label", "Narración del partido");
  bloque.append(controles, lista);

  let reloj = 0;
  let mostrados = 0;
  let velocidad = 1;
  let terminado = false;
  let pausado = false;

  const pintarHasta = (minuto: number, todos: boolean) => {
    let gl = 0;
    let gv = 0;
    for (let i = 0; i < mostrados; i++) {
      const e = narracion[i];
      if (e.tipo === "gol") {
        if (e.equipo === local?.nombre) gl++;
        else if (e.equipo === visitante?.nombre) gv++;
      }
    }
    while (mostrados < narracion.length && (todos || narracion[mostrados].minuto <= minuto)) {
      const evento = narracion[mostrados];
      if (evento.tipo === "gol") {
        if (evento.equipo === local?.nombre) gl++;
        else if (evento.equipo === visitante?.nombre) gv++;
      }
      const item = document.createElement("li");
      item.className = `narracion-${evento.tipo}`;
      const marca = document.createElement("span");
      marca.className = "narracion-icono";
      marca.innerHTML = iconoSvg(evento.tipo);
      const minutoEl = document.createElement("strong");
      minutoEl.textContent = `${evento.minuto}'`;
      const texto = document.createElement("span");
      texto.textContent = evento.texto;
      item.append(marca, minutoEl, texto);
      lista.append(item);
      mostrados++;
    }
    pintarMarcador(gl, gv, todos ? minutoFinal : Math.min(minuto, 90));
    if (todos || mostrados >= narracion.length) {
      terminado = true;
      cancelarDirecto();
    }
    lista.scrollTop = lista.scrollHeight;
  };

  const iniciarReloj = () => {
    cancelarDirecto();
    temporizadorDirecto = window.setInterval(() => {
      if (terminado) {
        cancelarDirecto();
        return;
      }
      if (pausado) return;
      reloj += velocidad;
      pintarHasta(reloj, false);
      panelAbierto?.actualizarMinuto(reloj);
    }, 110);
  };

  const crearBotonVelocidad = (valor: number, etiqueta: string) => {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "chip";
    boton.textContent = etiqueta;
    boton.setAttribute("aria-pressed", String(valor === velocidad));
    boton.addEventListener("click", () => {
      velocidad = valor;
      for (const otro of controles.querySelectorAll<HTMLButtonElement>("button[data-vel]")) {
        otro.setAttribute("aria-pressed", String(Number(otro.dataset.vel) === velocidad));
        otro.classList.toggle("activo", Number(otro.dataset.vel) === velocidad);
      }
    });
    boton.dataset.vel = String(valor);
    if (valor === velocidad) boton.classList.add("activo");
    controles.append(boton);
  };
  crearBotonVelocidad(1, "1x");
  crearBotonVelocidad(2, "2x");
  crearBotonVelocidad(4, "4x");

  const botonSaltar = document.createElement("button");
  botonSaltar.type = "button";
  botonSaltar.className = "boton-secundario";
  botonSaltar.textContent = "Saltar al final";
  botonSaltar.addEventListener("click", () => {
    cancelarDirecto();
    reloj = minutoFinal;
    pintarHasta(90, true);
    botonSaltar.disabled = true;
    panelAbierto?.actualizarMinuto(reloj);
  });
  controles.append(botonSaltar);

  // Bloque G P6: modo retransmisión tipo TV (marcador grande, rótulo de gol
  // y ticker con el resto de resultados de la jornada).
  const botonTv = document.createElement("button");
  botonTv.type = "button";
  botonTv.className = "boton-secundario boton-tv";
  botonTv.textContent = "Modo TV";
  botonTv.setAttribute("aria-pressed", "false");
  botonTv.addEventListener("click", () => {
    const activo = bloque.classList.toggle("modo-tv");
    botonTv.setAttribute("aria-pressed", String(activo));
    bloque.querySelector(".tv-gol-banner")?.remove();
    bloque.querySelector(".tv-ticker")?.remove();
    if (!activo) {
      return;
    }
    const ultimoGol = [...resultado.eventos].reverse()[0];
    if (ultimoGol) {
      const banner = document.createElement("p");
      banner.className = "tv-gol-banner";
      banner.textContent = `¡Gol de ${ultimoGol.jugador}! (${ultimoGol.minuto}')`;
      bloque.append(banner);
    }
    const seasonTv = estado.season;
    const jornadaTv = seasonTv
      ? [...seasonTv.resultados]
          .reverse()
          .find(
            (r) =>
              r.localId === estado.equipoId || r.visitanteId === estado.equipoId,
          )?.jornada
      : undefined;
    const otros = (seasonTv?.resultados ?? []).filter(
      (r) =>
        r.jornada === jornadaTv &&
        r.localId !== local?.id &&
        r.visitanteId !== visitante?.id,
    );
    if (otros.length > 0) {
      const ticker = document.createElement("div");
      ticker.className = "tv-ticker";
      ticker.setAttribute("aria-hidden", "true");
      const contenido = document.createElement("span");
      contenido.className = "tv-ticker-contenido";
      const textoTicker = otros
        .map((r) => {
          const loc = seasonTv?.equipos.find((e) => e.id === r.localId);
          const vis = seasonTv?.equipos.find((e) => e.id === r.visitanteId);
          return `${loc?.nombreCorto ?? r.localId} ${r.resultado.golesLocal}-${r.resultado.golesVisitante} ${vis?.nombreCorto ?? r.visitanteId}`;
        })
        .join("  ·  ");
      contenido.textContent = `${textoTicker}  ·  ${textoTicker}`;
      ticker.append(contenido);
      bloque.append(ticker);
    }
  });
  controles.append(botonTv);

  // Re-sincroniza la narración tras un ajuste en directo.
  const sincronizar = (minuto: number) => {
    cancelarDirecto();
    const season = estado.season;
    const ultimo = season
      ? [...season.resultados]
          .reverse()
          .find((r) => r.localId === estado.equipoId || r.visitanteId === estado.equipoId)
      : null;
    if (ultimo) {
      narracion = [...(ultimo.resultado.narracion ?? [])];
    }
    lista.replaceChildren();
    mostrados = 0;
    reloj = minuto;
    terminado = false;
    botonSaltar.disabled = false;
    pintarHasta(minuto, false);
    iniciarReloj();
  };

  let panelAbierto: {
    actualizarMinuto: (minuto: number) => void;
    cerrar: () => void;
  } | null = null;

  const abrirPanel = () => {
    if (panelAbierto) return;
    pausado = true;
    const season = estado.season;
    const usuario = season?.equipos.find((e) => e.id === estado.equipoId);
    const ultimo = season
      ? [...season.resultados]
          .reverse()
          .find((r) => r.localId === estado.equipoId || r.visitanteId === estado.equipoId)
      : null;
    const enCampo = new Set(ultimo?.resultado.jugadores ?? []);

    const fondo = document.createElement("div");
    fondo.className = "panel-directo-fondo";
    const panel = document.createElement("section");
    panel.className = "panel-directo";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Cambios y ajustes");

    const cabecera = document.createElement("div");
    cabecera.className = "panel-directo-cabecera";
    const tituloPanel = document.createElement("h3");
    tituloPanel.textContent = "Cambios y ajustes";
    const botonCerrar = document.createElement("button");
    botonCerrar.type = "button";
    botonCerrar.className = "boton-secundario panel-directo-cerrar";
    botonCerrar.textContent = "Cerrar";
    cabecera.append(tituloPanel, botonCerrar);
    panel.append(cabecera);

    const minutoTexto = document.createElement("p");
    minutoTexto.className = "panel-directo-minuto";
    minutoTexto.setAttribute("role", "status");
    const actualizarMinuto = (minuto: number) => {
      minutoTexto.textContent = `Minuto actual: ${Math.min(90, Math.max(0, Math.round(minuto)))}'`;
    };
    actualizarMinuto(reloj);
    panel.append(minutoTexto);

    const ayuda = document.createElement("p");
    ayuda.className = "panel-directo-ayuda";
    ayuda.textContent =
      "El cambio se aplica desde el minuto actual y cambia el resto del partido. Los goles y eventos ya jugados se mantienen.";
    panel.append(ayuda);

    if (!usuario || !ultimo) {
      const vacio = document.createElement("p");
      vacio.className = "estado-vacio";
      vacio.textContent = "No hay datos del partido para hacer cambios.";
      panel.append(vacio);
    } else if (reloj >= 90 || terminado) {
      const fin = document.createElement("p");
      fin.className = "estado-vacio";
      fin.textContent = "El partido ha terminado: no se pueden hacer más cambios.";
      panel.append(fin);
    } else {
      // Energía por jugador: cansancio, forma y disponibilidad.
      const tituloEnergia = document.createElement("h4");
      tituloEnergia.textContent = "Energía y estado de la plantilla";
      panel.append(tituloEnergia);
      const listaEnergia = document.createElement("ul");
      listaEnergia.className = "panel-directo-energia";
      const ordenados: Player[] = [...usuario.jugadores].sort((a, b) => {
        const ea = enCampo.has(a.id) ? 0 : 1;
        const eb = enCampo.has(b.id) ? 0 : 1;
        return ea - eb || b.valoracionGeneral - a.valoracionGeneral;
      });
      for (const jugador of ordenados) {
        const item = document.createElement("li");
        const nombre = document.createElement("span");
        nombre.className = "panel-directo-jugador";
        nombre.textContent = `${jugador.nombre} · ${jugador.posicion}`;
        if (enCampo.has(jugador.id)) {
          const marca = document.createElement("small");
          marca.className = "panel-directo-en-campo";
          marca.textContent = "En el campo";
          nombre.append(" ", marca);
        }
        const energia = Math.max(0, Math.min(100, 100 - (jugador.cansancio ?? 0)));
        const barra = document.createElement("span");
        barra.className = "panel-directo-barra";
        barra.setAttribute("role", "img");
        barra.setAttribute("aria-label", `Energía ${energia} %, forma ${jugador.forma}`);
        const relleno = document.createElement("span");
        relleno.style.width = `${energia}%`;
        relleno.style.background =
          energia >= 65 ? "var(--verde)" : energia >= 40 ? "var(--amarillo)" : "var(--rojo)";
        barra.append(relleno);
        const cifras = document.createElement("span");
        cifras.className = "panel-directo-cifras";
        cifras.textContent = `${energia}% · forma ${jugador.forma}`;
        if (jugador.lesionJornadasRestantes > 0) {
          const lesion = document.createElement("small");
          lesion.className = "panel-directo-baja";
          lesion.textContent = "Lesionado";
          cifras.append(" ", lesion);
        }
        if ((jugador.sancionJornadas ?? 0) > 0) {
          const sancion = document.createElement("small");
          sancion.className = "panel-directo-baja";
          sancion.textContent = "Sancionado";
          cifras.append(" ", sancion);
        }
        item.append(nombre, barra, cifras);
        listaEnergia.append(item);
      }
      panel.append(listaEnergia);

      // Cambio y ajuste.
      const formulario = document.createElement("div");
      formulario.className = "panel-directo-controles";
      const bloqueSale = document.createElement("div");
      bloqueSale.className = "panel-directo-campo";
      const etiquetaSale = document.createElement("label");
      etiquetaSale.htmlFor = "directo-sale";
      etiquetaSale.textContent = "Sale";
      const selectSale = document.createElement("select");
      selectSale.id = "directo-sale";
      const opcionNinguna = document.createElement("option");
      opcionNinguna.value = "";
      opcionNinguna.textContent = "Sin cambio";
      selectSale.append(opcionNinguna);
      for (const jugador of ordenados) {
        const opcion = document.createElement("option");
        opcion.value = jugador.id;
        opcion.textContent = `${jugador.nombre} · ${jugador.posicion}${enCampo.has(jugador.id) ? "" : " (banquillo)"}`;
        selectSale.append(opcion);
      }
      bloqueSale.append(etiquetaSale, selectSale);

      const bloqueEntra = document.createElement("div");
      bloqueEntra.className = "panel-directo-campo";
      const etiquetaEntra = document.createElement("label");
      etiquetaEntra.htmlFor = "directo-entra";
      etiquetaEntra.textContent = "Entra";
      const selectEntra = document.createElement("select");
      selectEntra.id = "directo-entra";
      const opcionNingunaEntra = document.createElement("option");
      opcionNingunaEntra.value = "";
      opcionNingunaEntra.textContent = "Sin cambio";
      selectEntra.append(opcionNingunaEntra);
      for (const jugador of ordenados.filter((j) => !enCampo.has(j.id))) {
        const opcion = document.createElement("option");
        opcion.value = jugador.id;
        opcion.textContent = `${jugador.nombre} · ${jugador.posicion}`;
        opcion.disabled =
          jugador.lesionJornadasRestantes > 0 || (jugador.sancionJornadas ?? 0) > 0;
        selectEntra.append(opcion);
      }
      bloqueEntra.append(etiquetaEntra, selectEntra);
      formulario.append(bloqueSale, bloqueEntra);
      panel.append(formulario);

      const tituloAjuste = document.createElement("h4");
      tituloAjuste.textContent = "Ajuste táctico";
      const ajustes = document.createElement("div");
      ajustes.className = "rejilla-opciones panel-directo-ajustes";
      ajustes.setAttribute("role", "group");
      ajustes.setAttribute("aria-label", "Ajuste táctico");
      let ajuste = "equilibrado";
      for (const opcion of [
        { id: "equilibrado", etiqueta: "Equilibrado", efecto: "Sin cambios" },
        { id: "ofensivo", etiqueta: "Ofensivo", efecto: "Más ataque y más riesgo" },
        { id: "defensivo", etiqueta: "Defensivo", efecto: "Menos ataque y menos riesgo" },
      ]) {
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = `opcion${opcion.id === ajuste ? " activa" : ""}`;
        boton.dataset.ajuste = opcion.id;
        boton.setAttribute("aria-pressed", String(opcion.id === ajuste));
        const tituloOpcion = document.createElement("strong");
        tituloOpcion.textContent = opcion.etiqueta;
        const efectoOpcion = document.createElement("small");
        efectoOpcion.textContent = opcion.efecto;
        boton.append(tituloOpcion, efectoOpcion);
        boton.addEventListener("click", () => {
          ajuste = opcion.id;
          for (const otro of ajustes.querySelectorAll<HTMLButtonElement>("button")) {
            const activo = otro.dataset.ajuste === ajuste;
            otro.classList.toggle("activa", activo);
            otro.setAttribute("aria-pressed", String(activo));
          }
        });
        ajustes.append(boton);
      }
      panel.append(tituloAjuste, ajustes);

      const mensaje = document.createElement("p");
      mensaje.className = "mensaje";
      mensaje.setAttribute("role", "status");
      const botonAplicar = document.createElement("button");
      botonAplicar.type = "button";
      botonAplicar.className = "boton-principal boton-grande panel-directo-aplicar";
      botonAplicar.textContent = "Aplicar cambio";
      botonAplicar.addEventListener("click", () => {
        const sale = selectSale.value;
        const entra = selectEntra.value;
        if (sale && entra && sale === entra) {
          mensaje.textContent = "Elige jugadores distintos para salir y entrar.";
          return;
        }
        if (!sale && !entra && ajuste === "equilibrado") {
          mensaje.textContent = "Elige un cambio o un ajuste táctico.";
          return;
        }
        if ((sale && !entra) || (!sale && entra)) {
          mensaje.textContent = "Un cambio necesita un jugador que sale y otro que entra.";
          return;
        }
        const minuto = Math.min(89, Math.max(1, Math.round(reloj)));
        acciones.aplicarAjusteDirecto(minuto, sale || null, entra || null, ajuste);
        cerrarPanel();
        sincronizar(minuto);
      });
      panel.append(mensaje, botonAplicar);
    }

    const cerrarPanel = () => {
      fondo.remove();
      panelAbierto = null;
      pausado = false;
      botonAbrir.focus();
    };
    panelAbierto = { actualizarMinuto, cerrar: cerrarPanel };
    botonCerrar.addEventListener("click", cerrarPanel);
    fondo.addEventListener("click", (evento) => {
      if (evento.target === fondo) cerrarPanel();
    });
    panel.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape") {
        evento.preventDefault();
        cerrarPanel();
      }
    });
    fondo.append(panel);
    bloque.append(fondo);
    botonCerrar.focus();
  };

  const botonAbrir = document.createElement("button");
  botonAbrir.type = "button";
  botonAbrir.className = "boton-secundario directo-cambios";
  botonAbrir.textContent = "Abrir cambios y ajustes";
  botonAbrir.addEventListener("click", abrirPanel);
  bloque.append(botonAbrir);

  pintarHasta(0, false);
  iniciarReloj();

  return bloque;
}
