import type { AccionesVista, AppState } from "../state";
import { crearDirecto } from "./partidoDirecto";
export { cancelarDirecto } from "./partidoDirecto";
import { paletaPNG } from "../ui/png";
import type { GoalEvent, MatchEvent, MatchdayResult, Team } from "../types";
import { escudoEquipo } from "../ui/escudo";
import { crearTarjeta } from "../ui/tarjeta";
import { crearReplay2D } from "../ui/replay2d";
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

  // Bloque G P5: resumen de la jornada completa con goleadores y MVP.
  {
    const resultadosJornada = season.resultados.filter(
      (r) => r.jornada === miResultado.jornada,
    );
    const resumen = document.createElement("section");
    resumen.className = "tarjeta resumen-jornada";
    const h = document.createElement("h3");
    h.textContent = `Resumen de la jornada ${miResultado.jornada}`;
    resumen.append(h);
    const conteoGoles = new Map<string, { nombre: string; equipo: string; goles: number }>();
    for (const r of resultadosJornada) {
      const local = equipoPorId(estado, r.localId);
      const visitante = equipoPorId(estado, r.visitanteId);
      const fila = document.createElement("p");
      fila.className = "resumen-jornada-fila";
      const goleadores = r.resultado.eventos
        .map((e) => `${e.jugador} ${e.minuto}'`)
        .join(", ");
      fila.textContent = `${local?.nombreCorto ?? r.localId} ${r.resultado.golesLocal}-${r.resultado.golesVisitante} ${visitante?.nombreCorto ?? r.visitanteId}${goleadores ? ` · ${goleadores}` : ""}`;
      resumen.append(fila);
      for (const e of r.resultado.eventos) {
        const clave = `${e.equipo}:${e.jugador}`;
        const actual = conteoGoles.get(clave) ?? {
          nombre: e.jugador,
          equipo: e.equipo,
          goles: 0,
        };
        actual.goles += 1;
        conteoGoles.set(clave, actual);
      }
    }
    const mvp = [...conteoGoles.values()].sort((a, b) => b.goles - a.goles)[0];
    if (mvp && mvp.goles > 0) {
      const pMvp = document.createElement("p");
      pMvp.className = "resumen-mvp";
      pMvp.textContent = `Jugador de la jornada: ${mvp.nombre} (${mvp.equipo}) · ${mvp.goles} gol${mvp.goles === 1 ? "" : "es"}`;
      resumen.append(pMvp);
    }
    contenedor.append(resumen);
  }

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
      crearDirecto(
        narracion,
        equipoLocal,
        equipoVisitante,
        miResultado.resultado,
        estado,
        acciones,
      ),
    );
  }

  // Repetición 2D de goles y ocasiones clave (Bloque B, punto 8).
  contenedor.append(crearReplay2D(estado));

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
