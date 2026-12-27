import type { AccionesVista, AppState } from "../state";
import { idiomaActual, t } from "../i18n";
import { camisetaEquipo, escudoEquipo, esColorClaro } from "../ui/escudo";
import { crearInformeRival } from "../ui/informeRival";
import { etiquetaTipoLesion } from "../ui/club";
import {
  actualizarCabecera,
  clasificacion,
  equipoPorId,
  estadoPlantilla,
  miEquipo,
  miFila,
  millones,
  nombreCorto,
  obtenerLesiones,
  obtenerResumen,
  TOTAL_JORNADAS,
} from "./helpers";

const LETRA_POR_RESULTADO = { victoria: "V", empate: "E", derrota: "D" } as const;
const UMBRAL_CANSANCIO_AVISO = 80;

export function pintarPanel(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const season = estado.season;
  const equipo = miEquipo(estado);
  if (!season || !equipo) {
    return;
  }

  const terminada = season.jornadaActual > TOTAL_JORNADAS;
  const fila = miFila(estado);
  const estadoEquipo = estadoPlantilla(estado);

  if (estado.mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "status");
    aviso.textContent = estado.mensaje;
    contenedor.append(aviso);
  }

  // Bloque G · Punto 1: home tipo manager (resumen, próximo partido y accesos).
  const home = document.createElement("section");
  home.className = "manager-home";
  home.setAttribute("aria-label", "Resumen del club");

  const homeResumen = document.createElement("div");
  homeResumen.className = "manager-resumen tarjeta";
  const homeEscudo = escudoEquipo(equipo);
  homeEscudo.classList.add("manager-escudo");
  const homeTextos = document.createElement("div");
  homeTextos.className = "manager-textos";
  const homeNombre = document.createElement("p");
  homeNombre.className = "manager-club";
  homeNombre.textContent = equipo.nombre;
  const homeMeta = document.createElement("p");
  homeMeta.className = "manager-meta";
  homeMeta.textContent =
    `Temporada 2026/27 · ${terminada ? "Temporada terminada" : `Jornada ${season.jornadaActual} de ${TOTAL_JORNADAS}`}`;
  homeTextos.append(homeNombre, homeMeta);

  const homeCifras = document.createElement("div");
  homeCifras.className = "manager-cifras";
  const cifrasHome: Array<[string, string, string]> = [
    ["Puesto", fila ? `${fila.posicion}º` : "-", "manager-cifra-pos"],
    ["Puntos", fila ? String(fila.puntos) : "0", "manager-cifra-pts"],
    ["Presupuesto", millones(equipo.presupuestoFichajes), "manager-cifra-dinero"],
  ];
  for (const [etiqueta, valor, clase] of cifrasHome) {
    const bloque = document.createElement("div");
    bloque.className = `manager-cifra ${clase}`;
    const numero = document.createElement("strong");
    numero.textContent = valor;
    const texto = document.createElement("span");
    texto.textContent = etiqueta;
    bloque.append(texto, numero);
    homeCifras.append(bloque);
  }
  homeResumen.append(homeEscudo, homeTextos, homeCifras);
  home.append(homeResumen);

  if (!terminada) {
    const siguiente = season.calendario.find(
      (f) =>
        f.jornada === season.jornadaActual &&
        (f.localId === equipo.id || f.visitanteId === equipo.id),
    );
    if (siguiente) {
      const rivalId = siguiente.localId === equipo.id ? siguiente.visitanteId : siguiente.localId;
      const rival = equipoPorId(estado, rivalId);
      const enCasa = siguiente.localId === equipo.id;
      const horarios = [
        "Sábado 16:15",
        "Sábado 18:30",
        "Domingo 14:00",
        "Domingo 16:15",
        "Domingo 18:30",
        "Lunes 21:00",
      ];
      const destaque = document.createElement("button");
      destaque.type = "button";
      destaque.className = "manager-proximo";
      destaque.addEventListener("click", () => acciones.navegar("panel"));
      const textoProx = document.createElement("div");
      textoProx.className = "manager-proximo-texto";
      const kickerProx = document.createElement("span");
      kickerProx.className = "manager-proximo-kicker";
      kickerProx.textContent = "Próximo partido";
      const rivalProx = document.createElement("strong");
      rivalProx.textContent = rival ? rival.nombre : rivalId;
      const metaProx = document.createElement("span");
      metaProx.className = "manager-proximo-meta";
      metaProx.textContent =
        `Jornada ${siguiente.jornada} · ${enCasa ? "En casa" : "Fuera de casa"} · ` +
        `${horarios[(siguiente.jornada - 1) % horarios.length]} (horario estimado)`;
      textoProx.append(kickerProx, rivalProx, metaProx);
      const pillCasa = document.createElement("span");
      pillCasa.className = `pill ${enCasa ? "pill-exito" : "pill-info"}`;
      pillCasa.textContent = enCasa ? "Local" : "Visitante";
      destaque.append(textoProx, pillCasa);
      if (rival) {
        const escudoRival = escudoEquipo(rival);
        escudoRival.classList.add("manager-proximo-escudo");
        destaque.insertBefore(escudoRival, textoProx);
      }
      home.append(destaque);
    }
  }

  const accesos = document.createElement("nav");
  accesos.className = "manager-accesos";
  accesos.setAttribute("aria-label", "Accesos rápidos");
  const listaAccesos: Array<{ texto: string; vista: AppState["vista"]; icono: string }> = [
    { texto: "Plantilla", vista: "plantilla", icono: '<path d="M8 3 3 6l2 5 3-1v11h8V10l3 1 2-5-5-3"/><path d="M8.5 3a3.5 3.5 0 0 0 7 0"/>' },
    { texto: "Táctica", vista: "plantilla", icono: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h4M17 12h4"/><circle cx="12" cy="12" r="2"/>' },
    { texto: "Mercado", vista: "mercado", icono: '<path d="M4 7h13"/><path d="m13 3 4 4-4 4"/><path d="M20 17H7"/><path d="m11 13-4 4 4 4"/>' },
    { texto: "Calendario", vista: "calendario", icono: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>' },
    { texto: "Clasificación", vista: "tabla", icono: '<path d="M8 6h13M8 12h13M8 18h13"/><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>' },
    { texto: "Finanzas", vista: "carrera", icono: '<path d="M3 7h18v12H3z"/><path d="M3 11h18M7 15h4"/>' },
    { texto: "Club", vista: "mas", icono: '<path d="M12 3 4 7v6c0 4 3.5 6.5 8 8 4.5-1.5 8-4 8-8V7z"/><path d="m9 12 2 2 4-4"/>' },
  ];
  for (const acceso of listaAccesos) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "manager-acceso";
    boton.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${acceso.icono}</svg>`;
    const etiqueta = document.createElement("span");
    etiqueta.textContent = acceso.texto;
    boton.append(etiqueta);
    boton.addEventListener("click", () => acciones.navegar(acceso.vista));
    accesos.append(boton);
  }
  home.append(accesos);

  const alertas = document.createElement("div");
  alertas.className = "manager-alertas";
  const listaAlertas: Array<{ texto: string; tono: string; vista: AppState["vista"] }> = [];
  const ofertasHome = season.ofertas ?? [];
  if (ofertasHome.length > 0) {
    listaAlertas.push({ texto: `${ofertasHome.length} oferta${ofertasHome.length === 1 ? "" : "s"}`, tono: "pill-aviso", vista: "mercado" });
  }
  if (season.despido) {
    listaAlertas.push({ texto: "Destituido", tono: "pill-peligro", vista: "carrera" });
  }
  if (season.prensa) {
    listaAlertas.push({ texto: "Rueda de prensa", tono: "pill-aviso", vista: "carrera" });
  }
  if (season.decisionPendiente) {
    listaAlertas.push({ texto: "Decisión pendiente", tono: "pill-aviso", vista: "panel" });
  }
  const lesionadosHome = obtenerLesiones(estado, equipo.id);
  if (lesionadosHome.length > 0) {
    listaAlertas.push({ texto: `${lesionadosHome.length} lesionado${lesionadosHome.length === 1 ? "" : "s"}`, tono: "pill-peligro", vista: "plantilla" });
  }
  if (listaAlertas.length === 0) {
    const pill = document.createElement("span");
    pill.className = "pill pill-exito";
    pill.textContent = "Sin alertas pendientes";
    alertas.append(pill);
  } else {
    for (const alerta of listaAlertas) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = `pill ${alerta.tono}`;
      boton.textContent = alerta.texto;
      boton.addEventListener("click", () => acciones.navegar(alerta.vista));
      alertas.append(boton);
    }
  }
  home.append(alertas);
  contenedor.append(home);

  // Bloque G Punto 3: presentación de la directiva al entrenador novel.
  const clavePresentacion = `laliga-sim-presentacion-${equipo.id}-${season.semillaBase}`;
  let presentacionVista = false;
  try {
    presentacionVista = window.localStorage.getItem(clavePresentacion) === "1";
  } catch {
    presentacionVista = true;
  }
  if (
    season.entrenadorNombre &&
    season.jornadaActual <= 2 &&
    !terminada &&
    !presentacionVista
  ) {
    const tarjeta = document.createElement("section");
    tarjeta.className = "tarjeta presentacion-tarjeta";
    const h = document.createElement("h2");
    h.textContent = t("g.directivaTitulo");
    const p = document.createElement("p");
    p.textContent = t("g.directivaTxt").replace(
      "{nombre}",
      season.entrenadorNombre ?? "",
    );
    const btnCerrar = document.createElement("button");
    btnCerrar.type = "button";
    btnCerrar.className = "boton-secundario";
    btnCerrar.textContent = t("g.cerrar");
    btnCerrar.addEventListener("click", () => {
      try {
        window.localStorage.setItem(clavePresentacion, "1");
      } catch {
        // Sin almacenamiento: se esconde solo en esta visita.
      }
      tarjeta.remove();
    });
    tarjeta.append(h, p, btnCerrar);
    contenedor.append(tarjeta);
  }

  // Bloque G Punto 4: tarjeta del modo y del torneo rápido.
  if (season.modoJuego && season.modoJuego !== "clasica") {
    const tarjetaModo = document.createElement("section");
    tarjetaModo.className = "tarjeta modo-tarjeta";
    const hModo = document.createElement("h2");
    const nombreModo: Record<string, string> = {
      "reto-segunda": "g.modoSegunda",
      "salvar-equipo": "g.modoSalvar",
      "solo-cantera": "g.modoCantera",
      "presupuesto-cero": "g.modoCero",
      leyenda: "g.modoLeyenda",
      "reto-diario": "g.modoReto",
      "torneo-rapido": "g.modoTorneo",
    };
    const claveModo = nombreModo[season.modoJuego ?? ""];
    hModo.textContent = `${t("g.modo")}: ${claveModo ? t(claveModo) : season.modoJuego}`;
    tarjetaModo.append(hModo);
    if (season.modoJuego === "torneo-rapido" && season.torneo) {
      const torneo = season.torneo;
      const p = document.createElement("p");
      if (torneo.campeon) {
        const campeon = equipoPorId(estado, torneo.campeon);
        p.textContent = `Torneo rápido: campeón ${campeon?.nombre ?? torneo.campeon}.`;
      } else if (torneo.eliminado) {
        p.textContent = "Torneo rápido: eliminado en la ronda actual.";
      } else {
        p.textContent =
          `Ronda ${torneo.ronda} de 4 · quedan ${torneo.vivos.length} equipos` +
          (torneo.ultimoResultado ? ` · Último: ${torneo.ultimoResultado}` : "");
      }
      tarjetaModo.append(p);
      if (!torneo.campeon && !torneo.eliminado) {
        const btnTorneo = document.createElement("button");
        btnTorneo.type = "button";
        btnTorneo.className = "boton-principal";
        btnTorneo.textContent = "Jugar partido de torneo";
        btnTorneo.addEventListener("click", () => acciones.jugarTorneo());
        tarjetaModo.append(btnTorneo);
      }
    } else {
      const p = document.createElement("p");
      p.textContent =
        season.modoObjetivo === "ascenso"
          ? "Objetivo: terminar entre los dos primeros para ascender."
          : season.modoObjetivo === "supervivencia"
            ? "Objetivo: salvar al equipo del descenso (del 18.º para abajo)."
            : season.modoObjetivo === "cantera-300"
              ? "Objetivo: dar 300 minutos estimados a jugadores sub-21."
              : season.modoObjetivo === "top10-sin-gastar"
                ? "Objetivo: terminar entre los diez primeros sin gastar en fichajes."
                : "Objetivo: terminar entre los seis primeros.";
      tarjetaModo.append(p);
    }
    contenedor.append(tarjetaModo);
  }

  const rejilla = document.createElement("div");
  rejilla.className = "panel-grid";
  contenedor.append(rejilla);

  // Izquierda: carta enorme del club en su color.
  const club = document.createElement("section");
  club.className = "club-hero";
  club.style.backgroundColor = equipo.colorPrincipal;
  club.style.color = esColorClaro(equipo.colorPrincipal) ? "#0a0a0a" : "#ffffff";

  const tituloClub = document.createElement("h2");
  tituloClub.tabIndex = -1;
  tituloClub.textContent = equipo.nombre;
  club.append(tituloClub);
  const camisetas = document.createElement("div");
  camisetas.className = "club-camisetas";
  const camisetaLocal = camisetaEquipo(equipo, "local");
  camisetaLocal.classList.add("club-camiseta");
  const camisetaVisitante = camisetaEquipo(equipo, "visitante");
  camisetaVisitante.classList.add("club-camiseta", "club-camiseta-visitante");
  const etiquetaLocal = document.createElement("span");
  etiquetaLocal.className = "camiseta-etiqueta";
  etiquetaLocal.textContent = "Local";
  const etiquetaVisitante = document.createElement("span");
  etiquetaVisitante.className = "camiseta-etiqueta";
  etiquetaVisitante.textContent = "Visitante";
  const bloqueLocal = document.createElement("div");
  bloqueLocal.className = "camiseta-bloque";
  bloqueLocal.append(camisetaLocal, etiquetaLocal);
  const bloqueVisitante = document.createElement("div");
  bloqueVisitante.className = "camiseta-bloque";
  bloqueVisitante.append(camisetaVisitante, etiquetaVisitante);
  camisetas.append(bloqueLocal, bloqueVisitante);
  club.append(camisetas);

  const etiquetaNivel = document.createElement("p");
  etiquetaNivel.className = "club-nivel-etiqueta";
  etiquetaNivel.textContent = "Nivel general";
  const nivel = document.createElement("p");
  nivel.className = "club-nivel";
  nivel.textContent = String(equipo.nivelGeneral);
  club.append(etiquetaNivel, nivel);

  const stats = document.createElement("div");
  stats.className = "club-stats";
  const cifras: Array<[string, number]> = [
    ["PJ", fila?.jugados ?? 0],
    ["G", fila?.ganados ?? 0],
    ["E", fila?.empatados ?? 0],
    ["P", fila?.perdidos ?? 0],
    ["GF", fila?.golesFavor ?? 0],
    ["GC", fila?.golesContra ?? 0],
  ];
  for (const [etiqueta, valor] of cifras) {
    const bloque = document.createElement("div");
    bloque.className = "club-stat";
    const numero = document.createElement("strong");
    numero.textContent = String(valor);
    const texto = document.createElement("span");
    texto.textContent = etiqueta;
    bloque.append(numero, texto);
    stats.append(bloque);
  }
  club.append(stats);

  const kv = document.createElement("div");
  kv.className = "club-kv";
  const filasKv: Array<[string, string]> = [
    ["Presupuesto", millones(equipo.presupuestoFichajes)],
    ["Masa salarial", estadoEquipo ? millones(estadoEquipo.masaSalarial) : "-"],
    ["Tope salarial", millones(equipo.topeSalarial)],
    ["Jugadores", String(equipo.jugadores.length)],
    ["Puntos", fila ? String(fila.puntos) : "0"],
  ];
  for (const [clave, valor] of filasKv) {
    const filaKv = document.createElement("div");
    filaKv.className = "club-kv-fila";
    const nombre = document.createElement("span");
    nombre.textContent = clave;
    const dato = document.createElement("strong");
    dato.textContent = valor;
    filaKv.append(nombre, dato);
    kv.append(filaKv);
  }
  club.append(kv);
  rejilla.append(club);

  // Centro: próximo partido, últimos resultados, parte médico y simular.
  const centro = document.createElement("section");
  centro.className = "panel-centro";

  // Ofertas recibidas por jugadores del usuario.
  const ofertasPanel = season.ofertas ?? [];
  if (ofertasPanel.length > 0) {
    const alerta = document.createElement("section");
    alerta.className = "decision-ofertas panel-ofertas";
    const tituloOfertas = document.createElement("h3");
    tituloOfertas.textContent = "Ofertas recibidas";
    const textoOfertas = document.createElement("p");
    textoOfertas.textContent =
      ofertasPanel.length === 1
        ? `Tienes 1 oferta por ${ofertasPanel[0].jugadorNombre}.`
        : `Tienes ${ofertasPanel.length} ofertas sobre la mesa.`;
    const botonOfertas = document.createElement("button");
    botonOfertas.type = "button";
    botonOfertas.className = "boton-principal";
    botonOfertas.textContent = "Ver ofertas en el mercado";
    botonOfertas.addEventListener("click", () => acciones.navegar("mercado"));
    alerta.append(tituloOfertas, textoOfertas, botonOfertas);
    centro.append(alerta);
  }

  // Avisos de carrera: despido o rueda de prensa pendiente.
  if (season.despido || season.ofertasClub && season.ofertasClub.length > 0) {
    const alerta = document.createElement("section");
    alerta.className = "decision-ofertas panel-carrera panel-despido";
    const tituloAlerta = document.createElement("h3");
    tituloAlerta.textContent = "La directiva te ha destituido";
    const textoAlerta = document.createElement("p");
    textoAlerta.textContent =
      "Tienes ofertas de otros clubes. Revísalas en Carrera y directiva.";
    const botonAlerta = document.createElement("button");
    botonAlerta.type = "button";
    botonAlerta.className = "boton-principal";
    botonAlerta.textContent = "Ver ofertas de clubes";
    botonAlerta.addEventListener("click", () => acciones.navegar("carrera"));
    alerta.append(tituloAlerta, textoAlerta, botonAlerta);
    centro.append(alerta);
  } else if (season.prensa) {
    const alerta = document.createElement("section");
    alerta.className = "decision-ofertas panel-carrera panel-prensa";
    const tituloAlerta = document.createElement("h3");
    tituloAlerta.textContent = "Rueda de prensa pendiente";
    const textoAlerta = document.createElement("p");
    textoAlerta.textContent = season.prensa.pregunta;
    const botonAlerta = document.createElement("button");
    botonAlerta.type = "button";
    botonAlerta.className = "boton-principal";
    botonAlerta.textContent = "Atender rueda de prensa";
    botonAlerta.addEventListener("click", () => acciones.navegar("carrera"));
    alerta.append(tituloAlerta, textoAlerta, botonAlerta);
    centro.append(alerta);
  }

  // Decisión pendiente (eventos narrativos con consecuencias reales).
  if (season.decisionPendiente) {
    const decision = document.createElement("section");
    decision.className = "decision";
    const tituloDecision = document.createElement("h3");
    tituloDecision.textContent = season.decisionPendiente.titulo;
    const textoDecision = document.createElement("p");
    textoDecision.textContent = season.decisionPendiente.texto;
    decision.append(tituloDecision, textoDecision);
    for (const opcion of season.decisionPendiente.opciones) {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "opcion";
      const etiqueta = document.createElement("strong");
      etiqueta.textContent = `${opcion.etiqueta}${opcion.exitoPct < 100 ? ` · ${opcion.exitoPct} % de éxito` : ""}`;
      const descripcion = document.createElement("span");
      descripcion.textContent = opcion.descripcion;
      const efecto = document.createElement("span");
      efecto.textContent = `Efecto: ${opcion.efecto}`;
      boton.append(etiqueta, descripcion, efecto);
      boton.addEventListener("click", () =>
        acciones.resolverDecision(opcion.id),
      );
      decision.append(boton);
    }
    centro.append(decision);
  }

  // Directiva, moral y finanzas.
  const directiva = document.createElement("section");
  directiva.className = "seccion-panel tarjeta";
  const tituloDirectiva = document.createElement("h3");
  tituloDirectiva.textContent = "Directiva y finanzas";
  directiva.append(tituloDirectiva);
  const resumenFinanzas = obtenerResumen(estado);
  const confianza = Math.max(0, Math.min(100, season.confianzaDirectiva ?? 60));
  const moral = Math.max(0, Math.min(100, season.moral ?? 70));
  const lineaObjetivo = document.createElement("p");
  lineaObjetivo.textContent = resumenFinanzas
    ? `Objetivo: ${resumenFinanzas.objetivo} · Confianza de la directiva: ${confianza}/100 · Moral: ${moral}/100`
    : `Confianza: ${confianza}/100 · Moral: ${moral}/100`;
  directiva.append(lineaObjetivo);
  const equipoFinanzas = miEquipo(estado);
  if (equipoFinanzas?.estadio) {
    const estadio = document.createElement("p");
    estadio.className = "jugador-extra panel-estadio";
    estadio.textContent =
      `Estadio: ${equipoFinanzas.estadio}` +
      (equipoFinanzas.aforo
        ? ` (${equipoFinanzas.aforo.toLocaleString("es-ES")} espectadores)`
        : "") +
      (equipoFinanzas.patrocinador
        ? ` · Patrocinador: ${equipoFinanzas.patrocinador}`
        : "");
    directiva.append(estadio);
  }
  if (resumenFinanzas) {
    const finanzas = document.createElement("p");
    finanzas.className = "jugador-extra";
    finanzas.textContent =
      `Ingresos estimados: taquilla ${millones(resumenFinanzas.taquilla)} · ` +
      `patrocinio ${millones(resumenFinanzas.patrocinio)} · TV ${millones(resumenFinanzas.derechosTv)} · ` +
      `salarios ${millones(resumenFinanzas.gastosSalarios)}`;
    directiva.append(finanzas);
  }
  centro.append(directiva);

  const proximo = season.calendario.find(
    (f) =>
      f.jornada === season.jornadaActual &&
      (f.localId === equipo.id || f.visitanteId === equipo.id),
  );
  const tituloProximo = document.createElement("h3");
  tituloProximo.textContent = terminada
    ? "Temporada terminada"
    : "Próximo partido";
  centro.append(tituloProximo);

  if (!proximo) {
    const texto = document.createElement("p");
    texto.textContent = "Temporada terminada";
    centro.append(texto);
  } else {
    const equipoLocal = equipoPorId(estado, proximo.localId);
    const equipoVisitante = equipoPorId(estado, proximo.visitanteId);
    const titularProximo = document.createElement("p");
    titularProximo.className = "proximo-titulo";
    titularProximo.textContent =
      `${equipoLocal?.nombre ?? nombreCorto(estado, proximo.localId)} vs ` +
      (equipoVisitante?.nombre ?? nombreCorto(estado, proximo.visitanteId));
    centro.append(titularProximo);

    const filaVersus = document.createElement("div");
    filaVersus.className = "versus-row";
    if (equipoLocal && equipoVisitante) {
      for (const lado of [equipoLocal, equipoVisitante]) {
        const bloque = document.createElement("div");
        bloque.className = "versus-equipo";
        const nombreEquipo = document.createElement("span");
        nombreEquipo.textContent = lado.nombre;
        bloque.append(escudoEquipo(lado), nombreEquipo);
        filaVersus.append(bloque);
        if (lado === equipoLocal) {
          const versus = document.createElement("span");
          versus.className = "versus";
          versus.textContent = "VS";
          filaVersus.append(versus);
        }
      }
    }
    const detalle = document.createElement("p");
    detalle.className = "versus-detalle";
    detalle.textContent =
      `Jornada ${proximo.jornada} · ` +
      (proximo.localId === equipo.id ? "En casa" : "Fuera de casa");
    centro.append(filaVersus, detalle);
  }

  // Informe del rival y plan específico para el próximo partido.
  const informeRival = crearInformeRival(estado, acciones);
  if (informeRival) {
    centro.append(informeRival);
  }

  const seccionUltimos = document.createElement("section");
  seccionUltimos.className = "seccion-panel";
  centro.append(seccionUltimos);

  const tituloUltimos = document.createElement("h3");
  tituloUltimos.textContent = "Últimos resultados";
  seccionUltimos.append(tituloUltimos);

  const misResultados = season.resultados.filter(
    (r) => r.localId === equipo.id || r.visitanteId === equipo.id,
  );
  if (misResultados.length === 0) {
    const texto = document.createElement("p");
    texto.className = "estado-vacio";
    texto.textContent = "Todavía no has jugado ningún partido.";
    seccionUltimos.append(texto);
  } else {
    const lista = document.createElement("ul");
    lista.className = "ultimos-resultados";
    for (const resultado of misResultados.slice(-5).reverse()) {
      const esLocal = resultado.localId === equipo.id;
      const golesFavor = esLocal
        ? resultado.resultado.golesLocal
        : resultado.resultado.golesVisitante;
      const golesContra = esLocal
        ? resultado.resultado.golesVisitante
        : resultado.resultado.golesLocal;
      const rivalId = esLocal ? resultado.visitanteId : resultado.localId;
      const tipo =
        golesFavor > golesContra
          ? "victoria"
          : golesFavor < golesContra
            ? "derrota"
            : "empate";

      const elemento = document.createElement("li");
      const marca = document.createElement("span");
      marca.className = `resultado resultado-${tipo}`;
      marca.textContent = LETRA_POR_RESULTADO[tipo];
      marca.setAttribute(
        "aria-label",
        `${tipo}: ${golesFavor} a ${golesContra} contra ${nombreCorto(estado, rivalId)}`,
      );
      const texto = document.createElement("span");
      texto.textContent = `${nombreCorto(estado, rivalId)} ${golesFavor}-${golesContra}`;
      elemento.append(marca, texto);
      lista.append(elemento);
    }
    seccionUltimos.append(lista);
    const forma = document.createElement("div");
    forma.className = "forma-5";
    forma.setAttribute("aria-label", "Forma en los últimos cinco partidos");
    for (const resultado of misResultados.slice(-5)) {
      const esLocal = resultado.localId === equipo.id;
      const gf = esLocal ? resultado.resultado.golesLocal : resultado.resultado.golesVisitante;
      const gc = esLocal ? resultado.resultado.golesVisitante : resultado.resultado.golesLocal;
      const tipo = gf > gc ? "victoria" : gf < gc ? "derrota" : "empate";
      const marca = document.createElement("span");
      marca.className = `forma-marca resultado-${tipo}`;
      marca.textContent = LETRA_POR_RESULTADO[tipo];
      marca.title = `${nombreCorto(estado, esLocal ? resultado.visitanteId : resultado.localId)} ${gf}-${gc}`;
      forma.append(marca);
    }
    seccionUltimos.append(forma);
    const botonUltimo = document.createElement("button");
    botonUltimo.type = "button";
    botonUltimo.className = "boton-secundario boton-ver-partido";
    botonUltimo.textContent = "Ver último partido";
    botonUltimo.addEventListener("click", () => acciones.navegar("partido"));
    seccionUltimos.append(botonUltimo);
  }

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "boton-principal boton-grande";
  boton.textContent = estado.ocupado
    ? "Simulando…"
    : `Simular jornada ${Math.min(season.jornadaActual, TOTAL_JORNADAS)}`;
  boton.disabled = terminada || estado.ocupado;
  boton.addEventListener("click", () => acciones.simularJornada());
  centro.append(boton);

  const botonTemporada = document.createElement("button");
  botonTemporada.type = "button";
  botonTemporada.className = "boton-secundario boton-grande";
  botonTemporada.textContent = "Simular temporada al instante";
  botonTemporada.disabled = terminada || estado.ocupado;
  botonTemporada.addEventListener("click", () => acciones.simularTemporada());
  centro.append(botonTemporada);

  const botonHastaProximo = document.createElement("button");
  botonHastaProximo.type = "button";
  botonHastaProximo.className = "boton-secundario boton-grande";
  botonHastaProximo.textContent = "Simular hasta el próximo partido";
  botonHastaProximo.disabled = terminada || estado.ocupado || estado.simulandoTandas;
  botonHastaProximo.addEventListener("click", () =>
    acciones.simularHastaProximo(),
  );
  centro.append(botonHastaProximo);

  if (estado.simulandoTandas) {
    const botonPausar = document.createElement("button");
    botonPausar.type = "button";
    botonPausar.className = "boton-secundario boton-grande boton-pausar";
    botonPausar.textContent = estado.pausaSolicitada
      ? "Pausando…"
      : "Pausar simulación";
    botonPausar.disabled = estado.pausaSolicitada;
    botonPausar.addEventListener("click", () => acciones.pausarSimulacion());
    centro.append(botonPausar);
  } else {
    const botonTandas = document.createElement("button");
    botonTandas.type = "button";
    botonTandas.className = "boton-secundario boton-grande";
    botonTandas.textContent = "Simular temporada con pausa";
    botonTandas.disabled = terminada || estado.ocupado;
    botonTandas.addEventListener("click", () =>
      acciones.simularTemporadaConPausa(),
    );
    centro.append(botonTandas);
  }

  if (estado.ocupado) {
    const cargando = document.createElement("p");
    cargando.className = "estado-simulacion";
    cargando.setAttribute("role", "status");
    cargando.textContent = "Simulando en segundo plano…";
    centro.append(cargando);
  } else if (estado.ultimaSimulacionMs !== null) {
    const tiempo = document.createElement("p");
    tiempo.className = "versus-detalle";
    tiempo.textContent = `Última simulación: ${estado.ultimaSimulacionMs} ms.`;
    centro.append(tiempo);
  }

  const seccionMedico = document.createElement("section");
  seccionMedico.className = "seccion-panel";
  centro.append(seccionMedico);

  const tituloMedico = document.createElement("h3");
  tituloMedico.textContent = "Parte médico";
  seccionMedico.append(tituloMedico);

  const lesionados = obtenerLesiones(estado, equipo.id);
  if (lesionados.length === 0) {
    const texto = document.createElement("p");
    texto.className = "estado-vacio";
    texto.textContent = "Sin lesionados. Plantilla disponible al completo.";
    seccionMedico.append(texto);
  } else {
    const lista = document.createElement("ul");
    lista.className = "parte-medico-list";
    for (const lesion of lesionados) {
      const elemento = document.createElement("li");
      const nombre = document.createElement("span");
      nombre.textContent = lesion.jugador.nombre;
      const detalle = (season.lesiones ?? []).find(
        (l) => l.jugadorId === lesion.jugador.id,
      );
      if (detalle) {
        const tipo = document.createElement("span");
        tipo.className = "lesion-tipo";
        tipo.textContent = etiquetaTipoLesion(detalle.tipo);
        elemento.append(nombre, tipo);
        if (detalle.recaida) {
          const recaida = document.createElement("span");
          recaida.className = "lesion-recaida";
          recaida.textContent = idiomaActual() === "en" ? "Relapse" : "Recaída";
          elemento.append(recaida);
        }
      } else {
        elemento.append(nombre);
      }
      const jornadas = document.createElement("strong");
      jornadas.className = "aviso-lesion";
      jornadas.textContent =
        `${lesion.jornadasRestantes} ` +
        (lesion.jornadasRestantes === 1 ? "jornada" : "jornadas");
      elemento.append(jornadas);
      lista.append(elemento);
    }
    seccionMedico.append(lista);
  }

  const muyCansados = equipo.jugadores
    .filter((j) => j.cansancio >= UMBRAL_CANSANCIO_AVISO)
    .sort((a, b) => b.cansancio - a.cansancio);
  if (muyCansados.length > 0) {
    const aviso = document.createElement("p");
    aviso.className = "aviso-cansancio";
    aviso.textContent =
      `Muy cansados: ${muyCansados.map((j) => `${j.nombre} (${j.cansancio})`).join(", ")}`;
    seccionMedico.append(aviso);
  }
  const descontentos = (season.descontentos ?? [])
    .map((id) => equipo.jugadores.find((j) => j.id === id)?.nombre)
    .filter((n): n is string => Boolean(n));
  if (descontentos.length > 0) {
    const aviso = document.createElement("p");
    aviso.className = "aviso-lesion";
    aviso.textContent = `Quieren salir por la baja moral: ${descontentos.join(", ")}.`;
    seccionMedico.append(aviso);
  }

  // Noticias y rumores de la temporada.
  const seccionNoticias = document.createElement("section");
  seccionNoticias.className = "seccion-panel";
  const tituloNoticias = document.createElement("h3");
  tituloNoticias.textContent = "Noticias y rumores";
  seccionNoticias.append(tituloNoticias);
  const noticias = (season.noticias ?? []).slice(0, 5);
  if (noticias.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "Sin noticias por ahora. Juega jornadas para ver titulares.";
    seccionNoticias.append(vacio);
  } else {
    const listaNoticias = document.createElement("ul");
    listaNoticias.className = "lista-noticias";
    for (const noticia of noticias) {
      const item = document.createElement("li");
      const insignia = document.createElement("span");
      insignia.className = "pill pill-info noticia-insignia";
      insignia.textContent = "Noticia";
      const titular = document.createElement("strong");
      titular.textContent = noticia.titulo;
      const cuerpo = document.createElement("span");
      cuerpo.textContent = noticia.texto;
      item.append(insignia, titular, cuerpo);
      listaNoticias.append(item);
    }
    seccionNoticias.append(listaNoticias);
  }
  centro.append(seccionNoticias);

  if (terminada) {
    const botonResumen = document.createElement("button");
    botonResumen.type = "button";
    botonResumen.className = "boton-principal boton-grande";
    botonResumen.textContent = "Ver resumen de temporada";
    botonResumen.addEventListener("click", () =>
      acciones.navegar("fin-temporada"),
    );
    centro.append(botonResumen);
  }

  const menuPartida = document.createElement("div");
  menuPartida.className = "partida-menu";
  const tituloPartida = document.createElement("h3");
  tituloPartida.textContent = "Partida";
  menuPartida.append(tituloPartida);

  const botonesPartida = document.createElement("div");
  botonesPartida.className = "partida-botones";

  const esLeyenda = season.modoJuego === "leyenda";
  const botonGuardar = document.createElement("button");
  botonGuardar.type = "button";
  botonGuardar.className = "boton-secundario";
  botonGuardar.textContent = "Guardar ahora";
  botonGuardar.disabled = esLeyenda;
  botonGuardar.addEventListener("click", () => acciones.guardarAhora());

  const botonExportar = document.createElement("button");
  botonExportar.type = "button";
  botonExportar.className = "boton-secundario";
  botonExportar.textContent = "Exportar";
  botonExportar.disabled = esLeyenda;
  botonExportar.addEventListener("click", () => acciones.exportarPartida());

  if (esLeyenda) {
    const notaLeyenda = document.createElement("p");
    notaLeyenda.className = "jugador-extra";
    notaLeyenda.textContent = t("g.leyendaNota");
    menuPartida.append(notaLeyenda);
  }

  const entradaImportar = document.createElement("input");
  entradaImportar.id = "importar-partida";
  entradaImportar.className = "importar-oculto";
  entradaImportar.type = "file";
  entradaImportar.accept = ".json,application/json";
  entradaImportar.setAttribute("aria-label", "Importar partida desde un archivo JSON");
  entradaImportar.addEventListener("change", () => {
    const archivo = entradaImportar.files?.[0];
    if (archivo) {
      acciones.importarPartidaArchivo(archivo);
    }
  });

  const botonImportar = document.createElement("button");
  botonImportar.type = "button";
  botonImportar.className = "boton-secundario";
  botonImportar.textContent = "Importar partida";
  botonImportar.addEventListener("click", () => entradaImportar.click());

  let confirmandoNueva = false;
  const botonNuevaPartida = document.createElement("button");
  botonNuevaPartida.type = "button";
  botonNuevaPartida.className = "boton-secundario boton-nueva-partida";
  botonNuevaPartida.textContent = "Nueva partida";
  botonNuevaPartida.addEventListener("click", () => {
    if (!confirmandoNueva) {
      confirmandoNueva = true;
      botonNuevaPartida.textContent = "¿Seguro? Sí, empezar de cero";
      return;
    }
    acciones.nuevaPartida();
  });

  botonesPartida.append(
    botonGuardar,
    botonExportar,
    botonImportar,
    entradaImportar,
    botonNuevaPartida,
  );
  menuPartida.append(botonesPartida);
  centro.append(menuPartida);

  rejilla.append(centro);

  // Derecha: mini clasificación.
  const derecha = document.createElement("aside");
  derecha.className = "mini-tabla";
  const tituloMini = document.createElement("h3");
  tituloMini.textContent = "Clasificación";
  derecha.append(tituloMini);

  for (const filaTabla of clasificacion(estado)) {
    const equipoFila = equipoPorId(estado, filaTabla.equipoId);
    const elemento = document.createElement("div");
    elemento.className = "mini-row";
    if (filaTabla.zona !== "sinZona") {
      elemento.classList.add(`zona-${filaTabla.zona}`);
    }
    if (filaTabla.equipoId === equipo.id && equipoFila) {
      elemento.classList.add("mini-usuario");
      elemento.style.backgroundColor = equipoFila.colorPrincipal;
      elemento.style.color = esColorClaro(equipoFila.colorPrincipal)
        ? "#0a0a0a"
        : "#ffffff";
      elemento.style.fontWeight = "900";
    }

    const posicion = document.createElement("span");
    posicion.className = "mini-pos";
    posicion.textContent = String(filaTabla.posicion);
    const nombre = document.createElement("span");
    nombre.className = "mini-nombre";
    nombre.textContent = filaTabla.nombre;
    const puntos = document.createElement("span");
    puntos.className = "mini-puntos";
    puntos.textContent = String(filaTabla.puntos);
    const diferencia = document.createElement("span");
    diferencia.className = "mini-dg";
    diferencia.textContent =
      filaTabla.diferenciaGoles > 0
        ? `+${filaTabla.diferenciaGoles}`
        : String(filaTabla.diferenciaGoles);
    diferencia.setAttribute(
      "aria-label",
      `Diferencia de goles ${filaTabla.diferenciaGoles}`,
    );

    elemento.append(
      posicion,
      ...(equipoFila ? [escudoEquipo(equipoFila)] : []),
      nombre,
      puntos,
      diferencia,
    );
    derecha.append(elemento);
  }
  rejilla.append(derecha);
}
