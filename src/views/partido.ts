import type { AccionesVista, AppState } from "../state";
import { paletaPNG } from "../ui/png";
import type { GoalEvent, MatchEvent, MatchdayResult, Team } from "../types";
import { escudoEquipo } from "../ui/escudo";
import { crearTarjeta } from "../ui/tarjeta";
import { iconoSvg } from "../ui/iconos";
import {
  actualizarCabecera,
  equipoPorId,
  nombreCorto,
} from "./helpers";

export function pintarPartido(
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
  titulo.textContent = "Resultado de la jornada";
  contenedor.append(titulo);

  const miResultado = [...season.resultados]
    .reverse()
    .find((r) => r.localId === estado.equipoId || r.visitanteId === estado.equipoId);

  if (!miResultado) {
    const texto = document.createElement("p");
    texto.textContent = "Todavía no has jugado ningún partido.";
    contenedor.append(texto);
    return;
  }

  const equipoLocal = equipoPorId(estado, miResultado.localId);
  const equipoVisitante = equipoPorId(estado, miResultado.visitanteId);

  const vsSplit = document.createElement("section");
  vsSplit.className = "vs-split";
  vsSplit.setAttribute(
    "aria-label",
    `${equipoLocal?.nombre ?? miResultado.localId} contra ${equipoVisitante?.nombre ?? miResultado.visitanteId}, jornada ${miResultado.jornada}`,
  );
  if (equipoLocal && equipoVisitante) {
    vsSplit.style.background = `linear-gradient(90deg, ${equipoLocal.colorPrincipal} 0 50%, ${equipoVisitante.colorPrincipal} 50% 100%)`;
    for (const equipo of [equipoLocal, equipoVisitante]) {
      const lado = document.createElement("div");
      lado.className = "vs-lado";
      const nombreLado = document.createElement("span");
      nombreLado.textContent = equipo.nombre;
      lado.append(escudoEquipo(equipo), nombreLado);
      vsSplit.append(lado);
      if (equipo === equipoLocal) {
        const centro = document.createElement("span");
        centro.className = "vs-centro";
        centro.textContent = "VS";
        vsSplit.append(centro);
      }
    }
    const marcadorNegro = document.createElement("div");
    marcadorNegro.className = "vs-marcador";
    const nombreLocal = document.createElement("span");
    nombreLocal.textContent = equipoLocal.nombre;
    const marcador = document.createElement("strong");
    marcador.textContent =
      `${miResultado.resultado.golesLocal} - ${miResultado.resultado.golesVisitante}`;
    const nombreVisitante = document.createElement("span");
    nombreVisitante.textContent = equipoVisitante.nombre;
    marcadorNegro.append(nombreLocal, marcador, nombreVisitante);
    vsSplit.append(marcadorNegro);
  }
  contenedor.append(vsSplit);

  const zonaGoles = document.createElement("div");
  zonaGoles.className = "goleadores-dos";
  contenedor.append(zonaGoles);

  const nombresLocalVisitante = new Set(
    [miResultado.localId, miResultado.visitanteId].map(
      (id) => season.equipos.find((e) => e.id === id)?.nombre,
    ),
  );
  const misEventos = miResultado.resultado.eventos.filter((e) =>
    nombresLocalVisitante.has(e.equipo),
  );

  for (const equipo of [equipoLocal, equipoVisitante]) {
    const columna = document.createElement("div");
    const tituloColumna = document.createElement("h3");
    tituloColumna.textContent = equipo?.nombreCorto ?? "";
    columna.append(tituloColumna);

    const eventosEquipo = equipo
      ? misEventos.filter((e) => e.equipo === equipo.nombre)
      : [];
    if (eventosEquipo.length === 0) {
      const texto = document.createElement("p");
      texto.textContent = "Sin goles";
      columna.append(texto);
    } else {
      const lista = document.createElement("ul");
      lista.className = "goleadores";
      for (const evento of eventosEquipo) {
        const elemento = document.createElement("li");
        const minuto = document.createElement("strong");
        minuto.textContent = `${evento.minuto}'`;
        const texto = document.createElement("span");
        texto.textContent = evento.jugador;
        elemento.append(minuto, texto);
        lista.append(elemento);
      }
      columna.append(lista);
    }
    zonaGoles.append(columna);
  }

  // Narración en directo: se revela minuto a minuto con velocidad ajustable.
  const narracion = miResultado.resultado.narracion ?? [];
  if (narracion.length > 0) {
    contenedor.append(
      crearDirecto(narracion, equipoLocal, equipoVisitante, miResultado.resultado),
    );
  }

  const equipoUsuario = equipoPorId(estado, estado.equipoId);
  const misLesionados = (equipoUsuario?.jugadores ?? []).filter((j) =>
    miResultado.resultado.lesiones.includes(j.id),
  );
  if (misLesionados.length > 0) {
    const bloque = document.createElement("div");
    bloque.className = "lesiones-partido";
    const encabezado = document.createElement("p");
    encabezado.className = "aviso-lesion";
    encabezado.textContent = "Lesiones nuevas en tu equipo";
    bloque.append(encabezado);
    const listaLesiones = document.createElement("ul");
    for (const jugador of misLesionados) {
      const elemento = document.createElement("li");
      elemento.textContent =
        `${jugador.nombre} · ${jugador.lesionJornadasRestantes} ` +
        (jugador.lesionJornadasRestantes === 1 ? "jornada" : "jornadas");
      listaLesiones.append(elemento);
    }
    bloque.append(listaLesiones);
    zonaGoles.append(bloque);
  }

  const resto = crearTarjeta("Resto de resultados");
  const listaResto = document.createElement("ul");
  listaResto.className = "resto-resultados";
  for (const resultado of season.resultados) {
    if (resultado.jornada !== miResultado.jornada || resultado === miResultado) {
      continue;
    }
    const elemento = document.createElement("li");
    const equipoLocalResto = equipoPorId(estado, resultado.localId);
    const equipoVisitanteResto = equipoPorId(estado, resultado.visitanteId);
    if (equipoLocalResto) {
      elemento.append(escudoEquipo(equipoLocalResto));
    }
    const textoLocal = document.createElement("span");
    textoLocal.textContent = nombreCorto(estado, resultado.localId);
    elemento.append(textoLocal);
    const marcadorResto = document.createElement("strong");
    marcadorResto.className = "resto-marcador";
    marcadorResto.textContent =
      `${resultado.resultado.golesLocal} - ${resultado.resultado.golesVisitante}`;
    elemento.append(marcadorResto);
    if (equipoVisitanteResto) {
      elemento.append(escudoEquipo(equipoVisitanteResto));
    }
    const textoVisitante = document.createElement("span");
    textoVisitante.textContent = nombreCorto(estado, resultado.visitanteId);
    elemento.append(textoVisitante);
    listaResto.append(elemento);
  }
  resto.cuerpo.append(listaResto);
  contenedor.append(resto.tarjeta);

  if (equipoLocal && equipoVisitante) {
    const botonDescargar = document.createElement("button");
    botonDescargar.type = "button";
    botonDescargar.className = "boton-secundario boton-descargar";
    botonDescargar.textContent = "Descargar ficha (PNG)";
    botonDescargar.addEventListener("click", () => {
      descargarFichaPNG(
        estado,
        equipoLocal,
        equipoVisitante,
        miResultado,
        misEventos,
        season.resultados.filter(
          (r) => r.jornada === miResultado.jornada && r !== miResultado,
        ),
      );
    });
    contenedor.append(botonDescargar);
  }

  const botonPanel = document.createElement("button");
  botonPanel.type = "button";
  botonPanel.className = "boton-principal";
  botonPanel.textContent = "Ver panel";
  botonPanel.addEventListener("click", () => acciones.navegar("panel"));
  contenedor.append(botonPanel);
}

/** Dibuja la ficha del resultado en un canvas 1080x1350 y la descarga en PNG. */
function descargarFichaPNG(
  estado: AppState,
  local: Team,
  visitante: Team,
  resultado: MatchdayResult,
  eventos: GoalEvent[],
  resto: MatchdayResult[],
): void {
  const ANCHO = 1080;
  const ALTO = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = ANCHO;
  canvas.height = ALTO;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const pal = paletaPNG();
  const acento = pal.acento;

  const degradado = ctx.createLinearGradient(0, 0, ANCHO, ALTO);
  degradado.addColorStop(0, pal.fondo1);
  degradado.addColorStop(0.6, pal.fondo2);
  degradado.addColorStop(1, pal.fondo3);
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = acento;
  ctx.fillRect(0, 0, ANCHO, 14);

  ctx.textAlign = "center";
  ctx.fillStyle = pal.texto;
  ctx.font = "900 58px Arial, sans-serif";
  ctx.fillText("SIMULADOR DE LALIGA", ANCHO / 2, 110);
  ctx.fillStyle = pal.textoSuave;
  ctx.font = "700 40px Arial, sans-serif";
  ctx.fillText(`Jornada ${resultado.jornada}`, ANCHO / 2, 175);

  const dibujarEscudo = (equipo: Team, centroX: number) => {
    ctx.beginPath();
    ctx.arc(centroX, 330, 100, 0, Math.PI * 2);
    ctx.fillStyle = equipo.colorPrincipal;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = pal.textoSuave;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 10;
    ctx.font = "900 54px Arial, sans-serif";
    ctx.fillText(equipo.nombreCorto, centroX, 350);
    ctx.shadowBlur = 0;
    ctx.fillStyle = pal.texto;
    ctx.font = "900 46px Arial, sans-serif";
    ctx.fillText(equipo.nombreCorto, centroX, 500);
  };
  dibujarEscudo(local, 280);
  dibujarEscudo(visitante, 800);

  ctx.fillStyle = acento;
  ctx.font = "900 170px Arial, sans-serif";
  ctx.fillText(
    `${resultado.resultado.golesLocal} - ${resultado.resultado.golesVisitante}`,
    ANCHO / 2,
    650,
  );

  let y = 740;
  ctx.fillStyle = pal.texto;
  ctx.font = "900 42px Arial, sans-serif";
  ctx.fillText("GOLEADORES", ANCHO / 2, y);
  y += 56;
  ctx.font = "400 40px Arial, sans-serif";
  for (const evento of eventos) {
    const equipoCorto =
      estado.season?.equipos.find((e) => e.nombre === evento.equipo)
        ?.nombreCorto ?? evento.equipo;
    ctx.fillText(`${evento.minuto}'  ${evento.jugador} (${equipoCorto})`, ANCHO / 2, y);
    y += 54;
  }
  if (eventos.length === 0) {
    ctx.fillText("Sin goles", ANCHO / 2, y);
    y += 54;
  }

  y += 40;
  ctx.fillStyle = pal.texto;
  ctx.font = "900 42px Arial, sans-serif";
  ctx.fillText("RESTO DE LA JORNADA", ANCHO / 2, y);
  y += 54;
  ctx.font = "400 36px Arial, sans-serif";
  ctx.fillStyle = pal.textoSuave;
  for (const restoResultado of resto) {
    ctx.fillText(
      `${nombreCorto(estado, restoResultado.localId)} ${restoResultado.resultado.golesLocal} - ` +
        `${restoResultado.resultado.golesVisitante} ${nombreCorto(estado, restoResultado.visitanteId)}`,
      ANCHO / 2,
      y,
    );
    y += 46;
  }

  canvas.toBlob((blob) => {
    if (!blob) {
      return;
    }
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `resultado-jornada-${resultado.jornada}.png`;
    enlace.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}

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
 * velocidad (1x, 2x, 4x) y saltar al final. El resultado ya está calculado;
 * aquí solo se revela.
 */
function crearDirecto(
  narracion: MatchEvent[],
  local: Team | undefined,
  visitante: Team | undefined,
  resultado: MatchdayResult["resultado"],
): HTMLElement {
  cancelarDirecto();
  const bloque = document.createElement("section");
  bloque.className = "tarjeta directo";

  const titulo = document.createElement("h3");
  titulo.textContent = "Partido en directo · minuto a minuto";
  bloque.append(titulo);

  const marcador = document.createElement("p");
  marcador.className = "directo-marcador";
  marcador.setAttribute("aria-live", "polite");
  const nombreLocal = local?.nombreCorto ?? "";
  const nombreVisitante = visitante?.nombreCorto ?? "";
  const minutoFinal = 90;
  const pintarMarcador = (gl: number, gv: number, minuto: number) => {
    marcador.textContent = `${nombreLocal} ${gl} - ${gv} ${nombreVisitante} · ${minuto}'`;
  };
  pintarMarcador(0, 0, 0);
  bloque.append(marcador);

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
    pintarHasta(90, true);
    botonSaltar.disabled = true;
  });
  controles.append(botonSaltar);

  pintarHasta(0, false);
  temporizadorDirecto = window.setInterval(() => {
    if (terminado) {
      cancelarDirecto();
      return;
    }
    reloj += velocidad;
    pintarHasta(reloj, false);
  }, 110);

  return bloque;
}
