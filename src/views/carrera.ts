// Bloque A: pantalla Carrera y directiva.
// Objetivos con barras de progreso y medidor de confianza, mapa del
// vestuario, rueda de prensa tipo chat e historial / salón de la fama.
import type { AccionesVista, AppState } from "../state";
import type { CarreraVista, GrupoVestuario } from "../types";
import { icono } from "../ui/iconos";
import { motorListo } from "../motor";
import { actualizarCabecera, millones } from "./helpers";

function obtenerCarrera(estado: AppState): CarreraVista | null {
  if (!estado.season) {
    return null;
  }
  try {
    return JSON.parse(
      motorListo().get_carrera(JSON.stringify(estado.season)),
    ) as CarreraVista;
  } catch {
    return null;
  }
}

function barraProgreso(
  etiqueta: string,
  textoValor: string,
  pct: number,
  cumplido: boolean,
): HTMLElement {
  const fila = document.createElement("div");
  fila.className = "carrera-objetivo";
  const cabecera = document.createElement("div");
  cabecera.className = "carrera-objetivo-cabecera";
  const nombre = document.createElement("span");
  nombre.className = "carrera-objetivo-nombre";
  nombre.textContent = etiqueta;
  const valor = document.createElement("strong");
  valor.textContent = textoValor;
  cabecera.append(nombre, valor);
  const pista = document.createElement("div");
  pista.className = "carrera-barra";
  const relleno = document.createElement("span");
  relleno.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  if (cumplido) {
    relleno.classList.add("cumplida");
  }
  pista.setAttribute("role", "progressbar");
  pista.setAttribute("aria-label", etiqueta);
  pista.setAttribute("aria-valuemin", "0");
  pista.setAttribute("aria-valuemax", "100");
  pista.setAttribute("aria-valuenow", String(Math.round(pct)));
  pista.append(relleno);
  fila.append(cabecera, pista);
  return fila;
}

function pintarObjetivos(
  cuerpo: HTMLElement,
  vista: CarreraVista,
  acciones: AccionesVista,
): void {
  const p = vista.progreso;
  const rejilla = document.createElement("div");
  rejilla.className = "carrera-objetivos-grid";

  const bloqueBarras = document.createElement("div");
  bloqueBarras.append(
    barraProgreso(
      "Puesto en la liga",
      `${p.posicionActual}.º de 20 · meta ${p.posicionObjetivo}.º`,
      p.posicionPct,
      p.posicionActual <= p.posicionObjetivo && p.posicionPct === 100,
    ),
    barraProgreso(
      "Balance económico",
      `${millones(p.presupuestoActual)} de ${millones(p.presupuestoMeta)}`,
      p.presupuestoPct,
      p.presupuestoActual >= p.presupuestoMeta,
    ),
    barraProgreso(
      "Minutos a la cantera",
      `${p.minutosCantera} de ${p.minutosCanteraMeta} min`,
      p.minutosCanteraPct,
      p.minutosCantera >= p.minutosCanteraMeta,
    ),
  );
  rejilla.append(bloqueBarras);

  const lateral = document.createElement("div");
  lateral.className = "carrera-medidores";

  const medidor = document.createElement("div");
  medidor.className = "medidor-confianza";
  const tituloMedidor = document.createElement("span");
  tituloMedidor.className = "medidor-titulo";
  tituloMedidor.textContent = "Confianza de la directiva";
  const cifra = document.createElement("strong");
  cifra.className = "medidor-cifra";
  cifra.textContent = `${vista.confianza}/100`;
  const pista = document.createElement("div");
  pista.className = "carrera-barra medidor-barra";
  pista.setAttribute("role", "progressbar");
  pista.setAttribute("aria-label", "Confianza de la directiva");
  pista.setAttribute("aria-valuemin", "0");
  pista.setAttribute("aria-valuemax", "100");
  pista.setAttribute("aria-valuenow", String(vista.confianza));
  const relleno = document.createElement("span");
  relleno.style.width = `${vista.confianza}%`;
  relleno.classList.add(
    vista.confianza >= 60
      ? "tono-bueno"
      : vista.confianza >= 35
        ? "tono-medio"
        : "tono-malo",
  );
  pista.append(relleno);
  medidor.append(tituloMedidor, cifra, pista);
  lateral.append(medidor);

  const mini = document.createElement("div");
  mini.className = "carrera-mini";
  for (const [etiqueta, valor] of [
    ["Moral", vista.moral],
    ["Afición", vista.aficion],
    ["Objetivos cumplidos", `${p.cumplidos}/3`],
  ] as Array<[string, string | number]>) {
    const item = document.createElement("div");
    item.className = "carrera-mini-item";
    const num = document.createElement("strong");
    num.textContent = String(valor);
    const txt = document.createElement("span");
    txt.textContent = etiqueta;
    item.append(num, txt);
    mini.append(item);
  }
  lateral.append(mini);
  rejilla.append(lateral);
  cuerpo.append(rejilla);

  const estadoObjetivo = document.createElement("p");
  estadoObjetivo.className =
    p.objetivoCumplido ? "carrera-estado cumplido" : "carrera-estado";
  estadoObjetivo.textContent = p.objetivoCumplido
    ? "Objetivo de la directiva cumplido: los tres frentes están en verde."
    : "La directiva vigila el puesto, el balance y los minutos de la cantera.";
  cuerpo.append(estadoObjetivo);

  if (vista.destituido && vista.despido) {
    const alerta = document.createElement("div");
    alerta.className = "carrera-despido";
    const titulo = document.createElement("h4");
    titulo.textContent = "La directiva te ha destituido";
    const texto = document.createElement("p");
    texto.textContent = `${vista.despido.motivo} (temporada ${vista.despido.temporada}, jornada ${vista.despido.jornada}).`;
    alerta.append(icono("roja"), titulo, texto);
    cuerpo.append(alerta);
  }

  if (vista.ofertasClub.length > 0) {
    const bloque = document.createElement("div");
    bloque.className = "carrera-ofertas";
    const titulo = document.createElement("h4");
    titulo.textContent = "Ofertas de otros clubes";
    bloque.append(titulo);
    for (const oferta of vista.ofertasClub) {
      const fila = document.createElement("div");
      fila.className = "carrera-oferta";
      const datos = document.createElement("div");
      const nombre = document.createElement("strong");
      nombre.textContent = oferta.equipoNombre;
      const texto = document.createElement("p");
      texto.textContent = `${oferta.mensaje} Nivel ${oferta.nivel}.`;
      datos.append(nombre, texto);
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "boton-principal";
      boton.textContent = `Aceptar oferta de ${oferta.equipoNombre}`;
      boton.addEventListener("click", () =>
        acciones.aceptarOfertaClub(oferta.equipoId),
      );
      fila.append(datos, boton);
      bloque.append(fila);
    }
    cuerpo.append(bloque);
  }
}

function claseMoral(moral: number): string {
  if (moral >= 65) return "moral-alta";
  if (moral >= 45) return "moral-media";
  return "moral-baja";
}

function pintarVestuario(cuerpo: HTMLElement, vista: CarreraVista): void {
  const v = vista.vestuario;
  const cab = document.createElement("p");
  cab.className = "jugador-extra";
  cab.textContent = `Capitán: ${v.capitan || "Sin asignar"} · Segundo: ${v.segundo || "Sin asignar"} · Efecto de los conflictos en la moral: ${v.efectoMoral >= 0 ? "+" : ""}${v.efectoMoral}`;
  cuerpo.append(cab);

  if (v.grupos.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "Sin grupos en el vestuario.";
    cuerpo.append(vacio);
    return;
  }

  const mapa = document.createElement("div");
  mapa.className = "vestuario-mapa";
  const detalle = document.createElement("p");
  detalle.className = "vestuario-detalle";
  detalle.setAttribute("role", "status");
  detalle.textContent = "Toca un grupo para ver sus jugadores.";

  const pintarGrupo = (grupo: GrupoVestuario, boton: HTMLButtonElement): void => {
    detalle.textContent = `${grupo.nombre} (${grupo.tamano}): ${grupo.jugadores.join(", ")}.`;
    for (const otro of mapa.querySelectorAll<HTMLButtonElement>(".burbuja-grupo")) {
      otro.setAttribute("aria-pressed", otro === boton ? "true" : "false");
    }
  };

  for (const grupo of v.grupos) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `burbuja-grupo ${claseMoral(grupo.moral)}`;
    boton.style.setProperty(
      "--tamano",
      `${Math.min(1, Math.max(0.55, grupo.tamano / 8)).toFixed(2)}`,
    );
    boton.setAttribute("aria-pressed", "false");
    const nombre = document.createElement("strong");
    nombre.textContent = grupo.nombre;
    const moral = document.createElement("span");
    moral.className = "burbuja-moral";
    moral.textContent = `Moral ${grupo.moral}`;
    const lider = document.createElement("span");
    lider.className = "burbuja-lider";
    lider.textContent = `Líder: ${grupo.lider}`;
    boton.append(nombre, moral, lider);
    boton.addEventListener("click", () => pintarGrupo(grupo, boton));
    mapa.append(boton);
  }
  cuerpo.append(mapa, detalle);

  const tituloConflictos = document.createElement("h4");
  tituloConflictos.textContent = "Conflictos";
  cuerpo.append(tituloConflictos);
  if (v.conflictos.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio con-icono";
    vacio.append(icono("check"));
    const texto = document.createElement("span");
    texto.textContent = "Sin conflictos: el vestuario está tranquilo.";
    vacio.append(texto);
    cuerpo.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "conflictos-vestuario";
    for (const conflicto of v.conflictos) {
      const item = document.createElement("li");
      item.className = `conflicto-${conflicto.tipoConflicto}`;
      const iconoConflicto =
        conflicto.tipoConflicto === "carga"
          ? "lesion"
          : conflicto.tipoConflicto === "minutos"
            ? "ocasion"
            : "cambio";
      item.append(icono(iconoConflicto as "lesion" | "ocasion" | "cambio"));
      const texto = document.createElement("span");
      texto.textContent = conflicto.descripcion;
      const gravedad = document.createElement("span");
      gravedad.className = "conflicto-gravedad";
      gravedad.setAttribute(
        "aria-label",
        `Gravedad ${conflicto.gravedad} de 2`,
      );
      gravedad.textContent = conflicto.gravedad >= 2 ? "Gravedad alta" : "Gravedad media";
      item.append(texto, gravedad);
      lista.append(item);
    }
    cuerpo.append(lista);
  }
}

function pintarPrensa(
  cuerpo: HTMLElement,
  vista: CarreraVista,
  acciones: AccionesVista,
): void {
  const rueda = vista.prensa;
  if (!rueda) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio con-icono";
    vacio.append(icono("ocasion"));
    const texto = document.createElement("span");
    texto.textContent =
      "No hay rueda de prensa pendiente. Se convoca después de cada jornada.";
    vacio.append(texto);
    cuerpo.append(vacio);
    return;
  }
  const chat = document.createElement("div");
  chat.className = "chat-prensa";
  const etiqueta = document.createElement("span");
  etiqueta.className = "chat-autor";
  etiqueta.textContent = `Sala de prensa · jornada ${rueda.jornada}`;
  const burbuja = document.createElement("p");
  burbuja.className = "chat-pregunta";
  burbuja.textContent = rueda.pregunta;
  chat.append(etiqueta, burbuja);
  cuerpo.append(chat);

  const respuestas = document.createElement("div");
  respuestas.className = "prensa-opciones";
  for (const opcion of rueda.opciones) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "opcion-prensa";
    const etiquetaOpcion = document.createElement("strong");
    etiquetaOpcion.textContent = opcion.etiqueta;
    const consecuencia = document.createElement("span");
    consecuencia.className = "prensa-consecuencia";
    consecuencia.textContent = opcion.consecuencia;
    boton.append(etiquetaOpcion, consecuencia);
    boton.addEventListener("click", () => acciones.responderPrensa(opcion.id));
    respuestas.append(boton);
  }
  cuerpo.append(respuestas);
}

function camisetaColgada(dorsal: number): string {
  return `<svg class="camiseta-colgada-svg" viewBox="0 0 120 120" role="img" aria-label="Camiseta dorsal ${dorsal}">
    <path d="M42 14 20 26l8 20 12-6v62h40V40l12 6 8-20-22-12a14 14 0 0 1-36 0z" fill="var(--superficie-3)" stroke="var(--borde-claro)" stroke-width="2"/>
    <text x="60" y="82" text-anchor="middle" font-size="34" font-family="Barlow Condensed, sans-serif" font-weight="900" fill="var(--lima)">${dorsal}</text>
  </svg>`;
}

function pintarSalon(cuerpo: HTMLElement, vista: CarreraVista): void {
  const salon = vista.salon;
  const rejilla = document.createElement("div");
  rejilla.className = "salon-grid";

  // Vitrina de trofeos.
  const vitrina = document.createElement("div");
  vitrina.className = "vitrina-trofeos";
  const tituloTrofeos = document.createElement("h4");
  tituloTrofeos.textContent = "Vitrina de trofeos";
  vitrina.append(tituloTrofeos);
  if (salon.palmares.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio con-icono";
    vacio.append(icono("trofeo"));
    const texto = document.createElement("span");
    texto.textContent = "Aún no hay títulos en la vitrina.";
    vacio.append(texto);
    vitrina.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "vitrina-lista";
    for (const titulo of salon.palmares) {
      const item = document.createElement("li");
      item.append(icono("trofeo"));
      const texto = document.createElement("span");
      texto.textContent = titulo;
      item.append(texto);
      lista.append(item);
    }
    vitrina.append(lista);
  }

  // Camisetas retiradas colgadas.
  const camisetas = document.createElement("div");
  camisetas.className = "camisetas-colgadas";
  const tituloCamisetas = document.createElement("h4");
  tituloCamisetas.textContent = "Camisetas retiradas";
  camisetas.append(tituloCamisetas);
  if (salon.camisetas.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent =
      "Ninguna camiseta retirada. Se retira la del máximo goleador veterano (32 años o más, 12 goles o más) al cerrar la temporada.";
    camisetas.append(vacio);
  } else {
    const fila = document.createElement("div");
    fila.className = "camisetas-fila";
    for (const camiseta of salon.camisetas) {
      const figura = document.createElement("figure");
      figura.className = "camiseta-retirada";
      const envoltura = document.createElement("div");
      envoltura.className = "camiseta-colgada";
      envoltura.innerHTML = camisetaColgada(camiseta.dorsal);
      const pie = document.createElement("figcaption");
      pie.textContent = `${camiseta.nombre} · dorsal ${camiseta.dorsal} · temporada ${camiseta.temporada}`;
      figura.append(envoltura, pie);
      fila.append(figura);
    }
    camisetas.append(fila);
  }
  rejilla.append(vitrina, camisetas);
  cuerpo.append(rejilla);

  // Línea de tiempo del club.
  const tituloLinea = document.createElement("h4");
  tituloLinea.textContent = "Línea de tiempo del club";
  cuerpo.append(tituloLinea);
  if (salon.lineaTiempo.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent =
      "Todavía no has terminado ninguna temporada. La línea de tiempo empezará con la primera.";
    cuerpo.append(vacio);
  } else {
    const linea = document.createElement("ol");
    linea.className = "linea-tiempo";
    for (const hito of salon.lineaTiempo) {
      const item = document.createElement("li");
      const anio = document.createElement("strong");
      anio.className = "linea-anio";
      anio.textContent = `T${hito.temporada}`;
      const cuerpoHito = document.createElement("div");
      const titulo = document.createElement("p");
      titulo.textContent = `${hito.posicion}.º · ${hito.puntos} pts · Campeón: ${hito.campeon || "—"}`;
      const goleador = document.createElement("p");
      goleador.className = "jugador-extra";
      goleador.textContent =
        hito.maximoGoleador.length > 0
          ? `Máximo goleador: ${hito.maximoGoleador} (${hito.goles})`
          : "Sin máximo goleador registrado.";
      cuerpoHito.append(titulo, goleador);
      item.append(anio, cuerpoHito);
      linea.append(item);
    }
    cuerpo.append(linea);
  }

  // Leyendas.
  const tituloLeyendas = document.createElement("h4");
  tituloLeyendas.textContent = "Leyendas";
  cuerpo.append(tituloLeyendas);
  if (salon.leyendas.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "Las leyendas llegan con temporadas memorables.";
    cuerpo.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "leyendas-lista";
    for (const leyenda of salon.leyendas) {
      const item = document.createElement("li");
      const nombre = document.createElement("strong");
      nombre.textContent = leyenda.nombre;
      const logro = document.createElement("span");
      logro.textContent = `${leyenda.logro} · temporada ${leyenda.temporada}`;
      item.append(nombre, logro);
      lista.append(item);
    }
    cuerpo.append(lista);
  }
}

export function pintarCarrera(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Carrera y directiva";
  contenedor.append(titulo);

  if (estado.mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "status");
    aviso.textContent = estado.mensaje;
    contenedor.append(aviso);
  }

  const vista = obtenerCarrera(estado);
  if (!vista) {
    const error = document.createElement("p");
    error.className = "estado-vacio con-icono";
    error.append(icono("lesion"));
    const texto = document.createElement("span");
    texto.textContent =
      "No se pudo cargar la carrera. Vuelve al panel e inténtalo de nuevo.";
    error.append(texto);
    contenedor.append(error);
    return;
  }

  const subtitulo = document.createElement("p");
  subtitulo.className = "subtitulo";
  subtitulo.textContent =
    `Temporada ${estado.season?.temporadaNumero ?? 1} · Meta ${vista.objetivos.posicion}.º · Confianza ${vista.confianza}/100`;
  contenedor.append(subtitulo);

  // Accesos rápidos a las secciones.
  const saltos = document.createElement("nav");
  saltos.className = "carrera-saltos";
  saltos.setAttribute("aria-label", "Secciones de carrera");
  const secciones: Array<[string, string]> = [
    ["carrera-objetivos", "Objetivos"],
    ["carrera-vestuario", "Vestuario"],
    ["carrera-prensa", "Rueda de prensa"],
    ["carrera-salon", "Salón de la fama"],
  ];
  for (const [id, etiqueta] of secciones) {
    const boton = document.createElement("a");
    boton.className = "carrera-salto";
    boton.href = `#${id}`;
    boton.textContent = etiqueta;
    boton.addEventListener("click", (evento) => {
      evento.preventDefault();
      contenedor.querySelector<HTMLElement>(`#${id}`)?.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    });
    saltos.append(boton);
  }
  contenedor.append(saltos);

  const bloques: Array<{ id: string; titulo: string; pintar: (cuerpo: HTMLElement) => void }> = [
    {
      id: "carrera-objetivos",
      titulo: "Objetivos de la directiva",
      pintar: (cuerpo) => pintarObjetivos(cuerpo, vista, acciones),
    },
    {
      id: "carrera-vestuario",
      titulo: "Vestuario",
      pintar: (cuerpo) => pintarVestuario(cuerpo, vista),
    },
    {
      id: "carrera-prensa",
      titulo: "Rueda de prensa y redes",
      pintar: (cuerpo) => pintarPrensa(cuerpo, vista, acciones),
    },
    {
      id: "carrera-salon",
      titulo: "Historial y salón de la fama",
      pintar: (cuerpo) => pintarSalon(cuerpo, vista),
    },
  ];
  for (const bloque of bloques) {
    const seccion = document.createElement("section");
    seccion.id = bloque.id;
    seccion.className = "tarjeta carrera-bloque";
    const encabezado = document.createElement("h3");
    encabezado.textContent = bloque.titulo;
    const cuerpo = document.createElement("div");
    cuerpo.className = "carrera-cuerpo";
    bloque.pintar(cuerpo);
    seccion.append(encabezado, cuerpo);
    contenedor.append(seccion);
  }
}

