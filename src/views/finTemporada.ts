import type { AccionesVista, AppState } from "../state";
import { paletaPNG } from "../ui/png";
import type { JugadorPremio, SeasonSummary } from "../types";
import { escudoEquipo } from "../ui/escudo";
import { generarCronica } from "../ai";
import { t } from "../i18n";
import { resultadoModo } from "../ui/modoResultado";
import {
  actualizarCabecera,
  equipoPorId,
  millones,
  nombreCorto,
  obtenerResumen,
} from "./helpers";

function filaZona(
  estado: AppState,
  titulo: string,
  ids: string[],
): HTMLElement {
  const seccion = document.createElement("section");
  seccion.className = "fin-zona";
  const encabezado = document.createElement("h3");
  encabezado.textContent = titulo;
  seccion.append(encabezado);

  const lista = document.createElement("ul");
  lista.className = "fin-zona-lista";
  for (const id of ids) {
    const equipo = equipoPorId(estado, id);
    const elemento = document.createElement("li");
    if (equipo) {
      elemento.append(escudoEquipo(equipo));
    }
    const nombre = document.createElement("span");
    nombre.textContent = equipo?.nombre ?? id;
    elemento.append(nombre);
    lista.append(elemento);
  }
  seccion.append(lista);
  return seccion;
}

export function pintarFinTemporada(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const resumen = obtenerResumen(estado);
  if (!estado.season || !resumen) {
    return;
  }

  const eyebrow = document.createElement("p");
  eyebrow.className = "paso";
  eyebrow.textContent = "Fin de temporada";
  contenedor.append(eyebrow);

  // Bloque G Punto 4: resultado del objetivo del modo de juego.
  if (estado.season.modoJuego && estado.season.modoJuego !== "clasica") {
    const resultado = resultadoModo(estado.season, resumen.posicion);
    const tarjeta = document.createElement("section");
    tarjeta.className = "tarjeta modo-resultado-tarjeta";
    const h = document.createElement("h3");
    h.textContent = t("g.resultadoModo");
    const p = document.createElement("p");
    const insignia = document.createElement("span");
    insignia.className = `pill ${resultado.cumplido ? "pill-exito" : resultado.cumplido === false ? "pill-peligro" : "pill-aviso"}`;
    insignia.textContent = resultado.cumplido
      ? t("g.objCumplido")
      : resultado.cumplido === false
        ? t("g.objNoCumplido")
        : t("g.objEnCurso");
    p.append(insignia);
    const textoObj = document.createElement("p");
    textoObj.textContent = `${estado.season.modoJuego} · ${resultado.objetivo}`;
    tarjeta.append(h, p, textoObj);
    contenedor.append(tarjeta);
  }

  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = resumen.campeonNombre;
  contenedor.append(titulo);

  const posicionBloque = document.createElement("div");
  posicionBloque.className = "fin-posicion";
  const posicionNumero = document.createElement("strong");
  posicionNumero.textContent = String(resumen.posicion);
  const posicionTexto = document.createElement("span");
  posicionTexto.textContent = "Tu posición";
  posicionBloque.append(posicionNumero, posicionTexto);
  contenedor.append(posicionBloque);

  const stats = document.createElement("div");
  stats.className = "fin-stats";
  const cifras: Array<[string, string]> = [
    ["Puntos", String(resumen.puntos)],
    ["Goles a favor", String(resumen.golesFavor)],
    ["Goles en contra", String(resumen.golesContra)],
    ["Diferencia", String(resumen.diferenciaGoles)],
    ["Presupuesto final", millones(resumen.presupuestoFinal)],
    ["Premio", millones(resumen.premio)],
  ];
  for (const [etiqueta, valor] of cifras) {
    const bloque = document.createElement("div");
    bloque.className = "fin-stat";
    const numero = document.createElement("strong");
    numero.textContent = valor;
    const texto = document.createElement("span");
    texto.textContent = etiqueta;
    bloque.append(numero, texto);
    stats.append(bloque);
  }
  contenedor.append(stats);

  const directiva = document.createElement("div");
  directiva.className = "fin-stats";
  const cifrasDirectiva: Array<[string, string]> = [
    ["Objetivo", resumen.objetivo],
    ["Objetivo cumplido", resumen.objetivoCumplido ? "Sí" : "No"],
    ["Confianza directiva", `${resumen.confianzaDirectiva}/100`],
    ["Taquilla", millones(resumen.taquilla)],
    ["Patrocinio", millones(resumen.patrocinio)],
    ["Derechos de TV", millones(resumen.derechosTv)],
    ["Salarios", millones(resumen.gastosSalarios)],
  ];
  for (const [etiqueta, valor] of cifrasDirectiva) {
    const bloque = document.createElement("div");
    bloque.className = "fin-stat";
    const numero = document.createElement("strong");
    numero.textContent = valor;
    const texto = document.createElement("span");
    texto.textContent = etiqueta;
    bloque.append(numero, texto);
    directiva.append(bloque);
  }
  contenedor.append(directiva);

  // Crónica: plantilla local por defecto o modelo de lenguaje si hay clave.
  const cronica = document.createElement("section");
  cronica.className = "fin-goleador";
  const tituloCronica = document.createElement("h3");
  tituloCronica.textContent = "Crónica de la temporada";
  const textoCronica = document.createElement("p");
  textoCronica.className = "cronica-texto";
  const botonCronica = document.createElement("button");
  botonCronica.type = "button";
  botonCronica.className = "boton-secundario";
  botonCronica.textContent = "Generar crónica";
  botonCronica.addEventListener("click", () => {
    botonCronica.disabled = true;
    botonCronica.textContent = "Redactando…";
    const copaTexto = estado.season?.copa
      ? estado.season.copa.campeonUsuario
        ? `El equipo ganó la Copa del Rey.`
        : `${estado.season.copa.campeonNombre} ganó la Copa del Rey.`
      : "";
    const continentalTexto = estado.season?.continental
      ? estado.season.continental.campeon
        ? `El equipo conquistó la ${estado.season.continental.competicion}.`
        : `En la ${estado.season.continental.competicion} el equipo cayó en ${estado.season.continental.eliminadoEn}.`
      : "No hubo competición europea.";
    void generarCronica({
      equipo: equipoPorId(estado, estado.equipoId)?.nombre ?? "tu equipo",
      temporada: estado.season?.temporadaNumero ?? 1,
      posicion: resumen.posicion,
      puntos: resumen.puntos,
      campeon: resumen.campeonNombre,
      maximoGoleador: resumen.maximoGoleador
        ? `${resumen.maximoGoleador.nombre} (${resumen.maximoGoleador.goles} goles)`
        : "sin datos",
      copa: copaTexto,
      continental: continentalTexto,
    }).then(({ texto, conIA }) => {
      textoCronica.textContent = texto;
      botonCronica.textContent = conIA
        ? "Crónica generada con IA"
        : "Crónica local (añade tu clave IA en Más → Ajustes)";
    });
  });
  cronica.append(tituloCronica, botonCronica, textoCronica);
  contenedor.append(cronica);

  const goleador = document.createElement("section");
  goleador.className = "fin-goleador";
  const tituloGoleador = document.createElement("h3");
  tituloGoleador.textContent = "Máximo goleador";
  goleador.append(tituloGoleador);
  const textoGoleador = document.createElement("p");
  textoGoleador.textContent = resumen.maximoGoleador
    ? `${resumen.maximoGoleador.nombre} · ${resumen.maximoGoleador.goles} goles (${nombreCorto(estado, resumen.maximoGoleador.equipoId)})`
    : "Sin goles";
  goleador.append(textoGoleador);
  contenedor.append(goleador);

  // Premios de la temporada.
  const premios = estado.season.premios;
  if (premios) {
    const seccionPremios = document.createElement("section");
    seccionPremios.className = "fin-premios";
    const tituloPremios = document.createElement("h3");
    tituloPremios.textContent = "Premios de la temporada";
    seccionPremios.append(tituloPremios);
    const datosPremios: Array<[string, JugadorPremio | null | undefined]> = [
      ["Balón de Oro", premios.balonOro],
      ["Máximo goleador", premios.maximoGoleador],
      ["Mejor portero", premios.mejorPortero],
      ["Mejor joven", premios.mejorJoven],
    ];
    const listaPremios = document.createElement("ul");
    listaPremios.className = "fin-premios-lista";
    for (const [etiqueta, premio] of datosPremios) {
      if (!premio) continue;
      const item = document.createElement("li");
      item.textContent = `${etiqueta}: ${premio.nombre} (${premio.equipoNombre}) · ${premio.goles} goles · val. ${premio.valoracion}`;
      listaPremios.append(item);
    }
    seccionPremios.append(listaPremios);
    if (premios.onceIdeal.length > 0) {
      const subtitulo = document.createElement("h4");
      subtitulo.textContent = "Once ideal (4-3-3)";
      const once = document.createElement("ul");
      once.className = "fin-once-ideal";
      for (const jugador of premios.onceIdeal) {
        const item = document.createElement("li");
        item.textContent = `${jugador.posicion} · ${jugador.nombre} (${jugador.equipoNombre})`;
        once.append(item);
      }
      seccionPremios.append(subtitulo, once);
    }
    contenedor.append(seccionPremios);
  }

  // Supercopa de España.
  const supercopa = estado.season.supercopa;
  if (supercopa && supercopa.campeonNombre) {
    const seccionSupercopa = document.createElement("section");
    seccionSupercopa.className = "fin-supercopa";
    const tituloSupercopa = document.createElement("h3");
    tituloSupercopa.textContent = "Supercopa de España";
    const textoSupercopa = document.createElement("p");
    textoSupercopa.textContent = `Campeón: ${supercopa.campeonNombre}${
      supercopa.campeonUsuario ? " (tu equipo)" : ""
    }.`;
    seccionSupercopa.append(tituloSupercopa, textoSupercopa);
    const listaSupercopa = document.createElement("ul");
    listaSupercopa.className = "fin-supercopa-lista";
    for (const eliminatoria of [
      ...supercopa.semifinales,
      ...(supercopa.final ? [supercopa.final] : []),
    ]) {
      const item = document.createElement("li");
      item.textContent = `${eliminatoria.localNombre} ${eliminatoria.golesLocal} - ${eliminatoria.golesVisitante} ${eliminatoria.visitanteNombre}${
        eliminatoria.penaltis ? " (penaltis)" : ""
      }`;
      listaSupercopa.append(item);
    }
    seccionSupercopa.append(listaSupercopa);
    contenedor.append(seccionSupercopa);
  }

  // Segunda División: campeón y ascensos.
  const segunda = estado.season.segunda;
  if (segunda) {
    const seccionSegunda = document.createElement("section");
    seccionSegunda.className = "fin-segunda";
    const tituloSegunda = document.createElement("h3");
    tituloSegunda.textContent = "Segunda División";
    const textoSegunda = document.createElement("p");
    textoSegunda.textContent = `Campeón: ${segunda.campeonNombre}. Ascienden: ${segunda.ascendidosNombres.join(", ")}.`;
    seccionSegunda.append(tituloSegunda, textoSegunda);
    contenedor.append(seccionSegunda);
  }

  contenedor.append(
    filaZona(estado, "Champions League", resumen.champions),
    filaZona(estado, "Europa League", resumen.europaLeague),
    filaZona(estado, "Conference League", resumen.conferenceLeague),
    filaZona(estado, "Descenso", resumen.descenso),
  );

  const botonSiguiente = document.createElement("button");
  botonSiguiente.type = "button";
  botonSiguiente.className = "boton-principal boton-grande";
  botonSiguiente.textContent = "Empezar nueva temporada";
  botonSiguiente.addEventListener("click", () =>
    acciones.empezarSiguienteTemporada(),
  );
  contenedor.append(botonSiguiente);

  const botonDescargar = document.createElement("button");
  botonDescargar.type = "button";
  botonDescargar.className = "boton-secundario boton-descargar";
  botonDescargar.textContent = "Descargar resumen (PNG)";
  botonDescargar.addEventListener("click", () =>
    descargarResumenPNG(estado, resumen),
  );
  contenedor.append(botonDescargar);

  const botonHistorial = document.createElement("button");
  botonHistorial.type = "button";
  botonHistorial.className = "boton-secundario boton-descargar";
  botonHistorial.textContent = "Ver historial";
  botonHistorial.addEventListener("click", () =>
    acciones.navegar("historial"),
  );
  contenedor.append(botonHistorial);

  if (
    resumen.posicion === 1 &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    lanzarConfeti(contenedor);
  }
}

/** Confeti breve con CSS (se omite con movimiento reducido). */
function lanzarConfeti(contenedor: HTMLElement): void {
  const colores = ["#c6ff3d", "#ffd166", "#6ea8ff", "#ff7b7b", "#ffffff", "#34d399"];
  const capa = document.createElement("div");
  capa.className = "confeti";
  capa.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 48; i++) {
    const pieza = document.createElement("span");
    pieza.style.left = `${(i * 37) % 100}%`;
    pieza.style.background = colores[i % colores.length];
    pieza.style.animationDelay = `${(i % 12) * 0.12}s`;
    pieza.style.animationDuration = `${2.2 + (i % 5) * 0.28}s`;
    pieza.style.transform = `rotate(${(i * 47) % 360}deg)`;
    capa.append(pieza);
  }
  contenedor.append(capa);
  window.setTimeout(() => capa.remove(), 5200);
}

/** Dibuja el resumen final en un canvas 1080x1350 y lo descarga en PNG. */
function descargarResumenPNG(estado: AppState, resumen: SeasonSummary): void {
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
  ctx.fillStyle = pal.fondo1;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = pal.acento;
  ctx.fillRect(0, 0, ANCHO, 14);
  ctx.textAlign = "center";

  ctx.fillStyle = pal.texto;
  ctx.font = "900 52px Arial, sans-serif";
  ctx.fillText("FIN DE TEMPORADA", ANCHO / 2, 105);
  ctx.font = "900 84px Arial, sans-serif";
  ctx.fillText(resumen.campeonNombre.toUpperCase(), ANCHO / 2, 210);

  ctx.fillStyle = pal.acento;
  ctx.font = "900 260px Arial, sans-serif";
  ctx.fillText(String(resumen.posicion), ANCHO / 2, 500);
  ctx.fillStyle = pal.textoSuave;
  ctx.font = "700 40px Arial, sans-serif";
  ctx.fillText("TU POSICIÓN", ANCHO / 2, 565);

  const lineas: Array<[string, string]> = [
    ["Puntos", String(resumen.puntos)],
    ["Goles", `${resumen.golesFavor} - ${resumen.golesContra}`],
    ["Premio", `${resumen.premio.toLocaleString("es-ES")} M€`],
    [
      "Máximo goleador",
      resumen.maximoGoleador
        ? `${resumen.maximoGoleador.nombre} (${resumen.maximoGoleador.goles})`
        : "-",
    ],
    [
      "Champions",
      resumen.champions.map((id) => nombreCorto(estado, id)).join(", "),
    ],
    [
      "Descenso",
      resumen.descenso.map((id) => nombreCorto(estado, id)).join(", "),
    ],
  ];

  let y = 680;
  ctx.textAlign = "left";
  for (const [etiqueta, valor] of lineas) {
    ctx.fillStyle = pal.tenue;
    ctx.font = "700 34px Arial, sans-serif";
    ctx.fillText(etiqueta.toUpperCase(), 90, y);
    ctx.fillStyle = pal.texto;
    ctx.font = "900 44px Arial, sans-serif";
    ctx.fillText(valor, 90, y + 52);
    y += 105;
  }

  canvas.toBlob((blob) => {
    if (!blob) {
      return;
    }
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "resumen-temporada.png";
    enlace.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}
