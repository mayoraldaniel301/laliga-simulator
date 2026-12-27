import type { AccionesVista, AppState } from "../state";
import { paletaPNG } from "../ui/png";
import type {
  MarketFilters,
  MarketPlayer,
  Position,
} from "../types";
import { barraAtributo } from "../ui/barraAtributo";
import { rangoCarta } from "../ui/cartaJugador";
import { crearTarjeta } from "../ui/tarjeta";
import {
  actualizarCabecera,
  estadoPlantilla,
  miEquipo,
  millones,
  obtenerMercado,
  obtenerMercadoExtra,
} from "./helpers";
import { ATRIBUTOS_JUGADOR } from "./plantilla";
import { idiomaActual } from "../i18n";

const JUGADORES_POR_PAGINA = 20;
const POSICIONES: Position[] = ["POR", "DEF", "MED", "DEL"];
const FILTROS_VACIOS: MarketFilters = {
  posicion: null,
  valoracionMinima: null,
  valoracionMaxima: null,
  edadMaxima: null,
  precioMaximo: null,
  texto: null,
};

function numeroONulo(entrada: HTMLInputElement): number | null {
  const valor = Number(entrada.value);
  return entrada.value.trim() !== "" && Number.isFinite(valor) ? valor : null;
}

function campoNumero(
  id: string,
  etiqueta: string,
  valor: number | null,
): HTMLInputElement {
  const grupo = document.createElement("label");
  grupo.htmlFor = id;
  grupo.textContent = etiqueta;
  const entrada = document.createElement("input");
  entrada.id = id;
  entrada.type = "number";
  entrada.min = "0";
  entrada.step = "any";
  entrada.inputMode = "decimal";
  entrada.value = valor === null ? "" : String(valor);
  grupo.append(entrada);
  // El label hace de contenedor; la vista lo recoge con su input.
  grupo.dataset.campo = id;
  return entrada;
}

function etiquetaDe<T extends HTMLElement>(
  entrada: T,
  texto: string,
): HTMLLabelElement {
  const etiqueta = document.createElement("label");
  etiqueta.htmlFor = entrada.id;
  etiqueta.textContent = texto;
  etiqueta.append(entrada);
  return etiqueta;
}

function pintarFichaMercado(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  const objetivo = obtenerMercado(estado, FILTROS_VACIOS).find(
    (m) => m.jugador.id === estado.jugadorMercadoId,
  );

  const botonVolver = document.createElement("button");
  botonVolver.type = "button";
  botonVolver.className = "boton-secundario";
  botonVolver.textContent = "Volver al mercado";
  botonVolver.addEventListener("click", () =>
    acciones.seleccionarJugadorMercado(null),
  );
  contenedor.append(botonVolver);

  if (!objetivo) {
    const texto = document.createElement("p");
    texto.textContent = "Ese jugador ya no está en el mercado.";
    contenedor.append(texto);
    return;
  }

  const jugador = objetivo.jugador;
  const ficha = crearTarjeta(
    undefined,
    `ficha-carta carta-${rangoCarta(jugador.valoracionGeneral)}`,
  );
  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = jugador.nombre;
  ficha.cuerpo.append(titulo);

  const valoracionGrande = document.createElement("p");
  valoracionGrande.className = "ficha-valoracion";
  valoracionGrande.textContent = String(jugador.valoracionGeneral);
  const posicionGrande = document.createElement("p");
  posicionGrande.className = "ficha-posicion";
  posicionGrande.textContent = jugador.posicion;
  ficha.cuerpo.append(valoracionGrande, posicionGrande);

  const datos = document.createElement("p");
  datos.textContent =
    `${objetivo.equipoNombre} · ${jugador.posicion} · ${jugador.edad} años`;
  ficha.cuerpo.append(datos);

  const precio = document.createElement("p");
  precio.textContent =
    `Precio: ${millones(objetivo.precio)} · ` +
    `Salario: ${millones(jugador.salarioAnual)}/año · ` +
    `Contrato: ${jugador.anosContratoRestantes} años`;
  ficha.cuerpo.append(precio);

  for (const atributo of ATRIBUTOS_JUGADOR) {
    ficha.cuerpo.append(
      barraAtributo(atributo.etiqueta, jugador[atributo.clave] as number),
    );
  }
  contenedor.append(ficha.tarjeta);

  const equipo = miEquipo(estado);
  const titular = equipo?.jugadores
    .filter((j) => j.posicion === jugador.posicion)
    .sort((a, b) => b.valoracionGeneral - a.valoracionGeneral)[0];

  const comparacion = crearTarjeta(
    titular
      ? `Comparación con ${titular.nombre}`
      : "Comparación con tu equipo",
  );
  if (!titular) {
    const texto = document.createElement("p");
    texto.textContent = "No tienes ningún jugador en esa posición.";
    comparacion.cuerpo.append(texto);
  } else {
    const lista = document.createElement("ul");
    lista.className = "comparacion";
    const filas: Array<{ etiqueta: string; candidato: number; titular: number }> = [
      {
        etiqueta: "Valoración",
        candidato: jugador.valoracionGeneral,
        titular: titular.valoracionGeneral,
      },
      ...ATRIBUTOS_JUGADOR.map((a) => ({
        etiqueta: a.etiqueta,
        candidato: jugador[a.clave] as number,
        titular: titular[a.clave] as number,
      })),
    ];
    for (const fila of filas) {
      const elemento = document.createElement("li");
      const diferencia = fila.candidato - fila.titular;
      elemento.textContent =
        `${fila.etiqueta}: ${fila.candidato} vs ${fila.titular} ` +
        `(${diferencia > 0 ? "+" : ""}${diferencia})`;
      lista.append(elemento);
    }
    comparacion.cuerpo.append(lista);
  }
  contenedor.append(comparacion.tarjeta);

  const clausula = objetivo.clausula ?? 0;
  if (clausula > 0) {
    const textoClausula = document.createElement("p");
    textoClausula.className = "mercado-clausula";
    textoClausula.textContent = `Cláusula de rescisión: ${millones(clausula)}`;
    contenedor.append(textoClausula);
    const botonClausula = document.createElement("button");
    botonClausula.type = "button";
    botonClausula.className = "boton-secundario boton-clausula";
    botonClausula.textContent = `Pagar cláusula (${millones(clausula)})`;
    botonClausula.setAttribute(
      "aria-label",
      `Pagar cláusula (${millones(clausula)}) · ${jugador.nombre}`,
    );
    botonClausula.addEventListener("click", () =>
      acciones.pagarClausula(jugador.id),
    );
    contenedor.append(botonClausula);
  }

  const botonFichar = document.createElement("button");
  botonFichar.type = "button";
  botonFichar.className = "boton-principal boton-grande";
  botonFichar.textContent = `Fichar por ${millones(objetivo.precio)}`;
  botonFichar.disabled = !objetivo.puedeComprarlo;
  botonFichar.setAttribute(
    "aria-label",
    `Fichar por ${millones(objetivo.precio)} · ${jugador.nombre}`,
  );
  botonFichar.addEventListener("click", () =>
    acciones.comprarJugador(jugador.id),
  );
  contenedor.append(botonFichar);

  if (objetivo.motivo) {
    const motivo = document.createElement("p");
    motivo.className = "motivo-error";
    motivo.textContent = objetivo.motivo;
    contenedor.append(motivo);
  }
}

function pintarMercadoExtra(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  const vista = obtenerMercadoExtra(estado);
  const equipo = miEquipo(estado);
  if (!vista || !equipo) {
    return;
  }
  const en = idiomaActual() === "en";
  const tarjeta = crearTarjeta("Agentes y trueques");
  tarjeta.tarjeta.classList.add("mercado-extra");

  const tituloAgentes = document.createElement("h3");
  tituloAgentes.textContent = "Agentes";
  const introAgentes = document.createElement("p");
  introAgentes.className = "jugador-extra";
  introAgentes.textContent =
    "Contrata a un agente por posición durante una temporada: sus jugadores cuestan un 10 % menos.";
  const listaAgentes = document.createElement("div");
  listaAgentes.className = "agentes-mercado";
  for (const agente of vista.agentes) {
    const fila = document.createElement("div");
    fila.className = "agente-row";
    fila.dataset.agenteId = agente.id;
    const nombre = document.createElement("strong");
    nombre.textContent = agente.nombre;
    const meta = document.createElement("span");
    meta.className = "agente-meta";
    meta.textContent =
      `${agente.posicion} · −${agente.descuentoPct} % · ${millones(agente.coste)}`;
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton-secundario agente-contratar";
    boton.dataset.agenteId = agente.id;
    if (agente.contratado) {
      boton.textContent = en ? "Hired" : "Contratado";
      boton.disabled = true;
    } else {
      boton.textContent = `${en ? "Hire" : "Contratar"} (${millones(agente.coste)})`;
      boton.disabled = vista.presupuesto + 1e-9 < agente.coste;
      boton.setAttribute("aria-label", `${boton.textContent} · ${agente.nombre}`);
      boton.addEventListener("click", () => acciones.contratarAgente(agente.id));
    }
    fila.append(nombre, meta, boton);
    listaAgentes.append(fila);
  }
  tarjeta.cuerpo.append(tituloAgentes, introAgentes, listaAgentes);

  const tituloTrueque = document.createElement("h3");
  tituloTrueque.textContent = "Trueque";
  const introTrueque = document.createElement("p");
  introTrueque.className = "jugador-extra";
  introTrueque.textContent =
    "Ofrece un jugador propio y dinero por un jugador rival. El rival acepta si recibe al menos el 95 % del valor.";
  const bloqueTrueque = document.createElement("div");
  bloqueTrueque.className = "trueque";

  const labelSale = document.createElement("label");
  labelSale.className = "trueque-campo";
  labelSale.htmlFor = "trueque-sale";
  labelSale.textContent = en ? "You give" : "Entregas";
  const selectSale = document.createElement("select");
  selectSale.id = "trueque-sale";
  selectSale.className = "trueque-sale";
  for (const j of equipo.jugadores) {
    const opcion = document.createElement("option");
    opcion.value = j.id;
    opcion.textContent = `${j.nombre} · ${j.posicion} · Val ${j.valoracionGeneral}`;
    selectSale.append(opcion);
  }
  labelSale.append(selectSale);

  const labelEntra = document.createElement("label");
  labelEntra.className = "trueque-campo";
  labelEntra.htmlFor = "trueque-entra";
  labelEntra.textContent = en ? "You receive" : "Recibes";
  const selectEntra = document.createElement("select");
  selectEntra.id = "trueque-entra";
  selectEntra.className = "trueque-entra";
  for (const item of obtenerMercado(estado, FILTROS_VACIOS)) {
    const opcion = document.createElement("option");
    opcion.value = item.jugador.id;
    opcion.textContent = `${item.jugador.nombre} · ${item.equipoNombre} · ${item.jugador.posicion} · ${millones(item.precio)}`;
    selectEntra.append(opcion);
  }
  labelEntra.append(selectEntra);

  const labelDinero = document.createElement("label");
  labelDinero.className = "trueque-campo";
  labelDinero.htmlFor = "trueque-dinero";
  labelDinero.textContent = en ? "Plus cash (M€)" : "Más dinero (M€)";
  const entradaDinero = document.createElement("input");
  entradaDinero.id = "trueque-dinero";
  entradaDinero.className = "trueque-dinero";
  entradaDinero.type = "number";
  entradaDinero.min = "0";
  entradaDinero.step = "0.5";
  entradaDinero.inputMode = "decimal";
  entradaDinero.value = "0";
  labelDinero.append(entradaDinero);

  const botonTrueque = document.createElement("button");
  botonTrueque.type = "button";
  botonTrueque.className = "boton-principal trueque-enviar";
  botonTrueque.textContent = en ? "Propose swap" : "Proponer trueque";
  botonTrueque.disabled = !vista.ventanaAbierta;
  botonTrueque.addEventListener("click", () => {
    const dinero = Number(entradaDinero.value);
    acciones.ejecutarTrueque(
      selectSale.value,
      selectEntra.value,
      Number.isFinite(dinero) ? dinero : 0,
    );
  });
  bloqueTrueque.append(labelSale, labelEntra, labelDinero, botonTrueque);
  if (!vista.ventanaAbierta) {
    const aviso = document.createElement("p");
    aviso.className = "motivo-error";
    aviso.textContent = en
      ? "The transfer window is closed."
      : "La ventana de fichajes está cerrada.";
    bloqueTrueque.append(aviso);
  }
  tarjeta.cuerpo.append(tituloTrueque, introTrueque, bloqueTrueque);

  const tituloRecompra = document.createElement("h3");
  tituloRecompra.textContent = "Cláusulas de recompra";
  const listaRecompra = document.createElement("div");
  listaRecompra.className = "recompra";
  if (vista.recompra.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = en
      ? "No active buyback clauses. Selling a player aged 23 or under creates one."
      : "Sin cláusulas de recompra activas. Al vender a un jugador de 23 años o menos se crea una.";
    listaRecompra.append(vacio);
  } else {
    for (const clausula of vista.recompra) {
      const fila = document.createElement("div");
      fila.className = "recompra-row";
      fila.dataset.jugadorId = clausula.jugadorId;
      const texto = document.createElement("span");
      texto.textContent = en
        ? `${clausula.jugadorNombre} · buy back for ${millones(clausula.precio)} until season ${clausula.temporadaFin}`
        : `${clausula.jugadorNombre} · recomprar por ${millones(clausula.precio)} hasta la temporada ${clausula.temporadaFin}`;
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "boton-secundario recompra-ejecutar";
      boton.dataset.jugadorId = clausula.jugadorId;
      boton.textContent = `${en ? "Buy back" : "Recomprar"} (${millones(clausula.precio)})`;
      boton.setAttribute("aria-label", `${boton.textContent} · ${clausula.jugadorNombre}`);
      boton.disabled = !vista.ventanaAbierta;
      boton.addEventListener("click", () => acciones.ejecutarRecompra(clausula.jugadorId));
      fila.append(texto, boton);
      listaRecompra.append(fila);
    }
  }
  tarjeta.cuerpo.append(tituloRecompra, listaRecompra);

  const tituloReventas = document.createElement("h3");
  tituloReventas.textContent = "Porcentajes de reventa";
  const listaReventas = document.createElement("div");
  listaReventas.className = "reventas";
  if (vista.reventas.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = en
      ? "No active resale percentages. Selling a player aged 25 or under creates one."
      : "Sin porcentajes de reventa activos. Al vender a un jugador de 25 años o menos se crea uno.";
    listaReventas.append(vacio);
  } else {
    for (const reventa of vista.reventas) {
      const fila = document.createElement("div");
      fila.className = "reventa-row";
      fila.dataset.jugadorId = reventa.jugadorId;
      fila.textContent = en
        ? `${reventa.jugadorNombre} · ${reventa.porcentaje} % of a future sale`
        : `${reventa.jugadorNombre} · ${reventa.porcentaje} % de una futura venta`;
      listaReventas.append(fila);
    }
  }
  tarjeta.cuerpo.append(tituloReventas, listaReventas);
  contenedor.append(tarjeta.tarjeta);
}

export function pintarMercado(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const estadoEquipo = estadoPlantilla(estado);
  const equipo = miEquipo(estado);
  if (!estado.season || !estadoEquipo || !equipo) {
    return;
  }

  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Mercado";
  contenedor.append(titulo);

  if (estado.mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "status");
    aviso.textContent = estado.mensaje;
    contenedor.append(aviso);
  }

  const cabecera = crearTarjeta("Tu situación");
  const resumen = document.createElement("p");
  resumen.textContent =
    `Presupuesto: ${millones(estadoEquipo.presupuesto)} · ` +
    `Masa salarial: ${millones(estadoEquipo.masaSalarial)} / ` +
    `tope ${millones(estadoEquipo.topeSalarial)} · ` +
    `Plantilla: ${estadoEquipo.jugadores} jugadores`;
  cabecera.cuerpo.append(resumen);

  const ventana = document.createElement("p");
  ventana.textContent = estadoEquipo.ventanaAbierta
    ? "Ventana de fichajes abierta"
    : "Ventana de fichajes cerrada";
  cabecera.cuerpo.append(ventana);

  for (const aviso of estadoEquipo.avisos) {
    const texto = document.createElement("p");
    texto.className = "motivo-error";
    texto.textContent = aviso;
    cabecera.cuerpo.append(texto);
  }
  contenedor.append(cabecera.tarjeta);

  // Bloque G Punto 4: aviso visible de los modos que limitan el mercado.
  if (estado.season.modoJuego === "solo-cantera") {
    const avisoModo = document.createElement("p");
    avisoModo.className = "mensaje modo-aviso-mercado";
    avisoModo.setAttribute("role", "status");
    avisoModo.textContent =
      "Modo solo cantera: no puedes fichar. Sube juveniles de la cantera o cede jugadores.";
    contenedor.append(avisoModo);
  } else if (estado.season.modoJuego === "presupuesto-cero") {
    const avisoModo = document.createElement("p");
    avisoModo.className = "mensaje modo-aviso-mercado";
    avisoModo.setAttribute("role", "status");
    avisoModo.textContent =
      "Presupuesto cero: solo puedes fichar gratis o mediante trueques sin gastar.";
    contenedor.append(avisoModo);
  }

  pintarMercadoExtra(contenedor, estado, acciones);

  const ofertas = estado.season.ofertas ?? [];
  if (ofertas.length > 0) {
    const tarjetaOfertas = crearTarjeta("Ofertas recibidas");
    tarjetaOfertas.tarjeta.classList.add("ofertas-recibidas");
    for (const oferta of ofertas) {
      const fila = document.createElement("div");
      fila.className = "oferta-fila";
      const texto = document.createElement("p");
      texto.textContent =
        `${oferta.equipoNombre} ofrece ${millones(oferta.precio)} por ${oferta.jugadorNombre}.`;
      const accionesFila = document.createElement("div");
      accionesFila.className = "oferta-acciones";
      const aceptar = document.createElement("button");
      aceptar.type = "button";
      aceptar.className = "boton-principal boton-aceptar-oferta";
      aceptar.textContent = "Aceptar oferta";
      aceptar.setAttribute(
        "aria-label",
        `Aceptar oferta · ${oferta.jugadorNombre}`,
      );
      aceptar.addEventListener("click", () =>
        acciones.aceptarOferta(oferta.id),
      );
      const rechazar = document.createElement("button");
      rechazar.type = "button";
      rechazar.className = "boton-secundario boton-rechazar-oferta";
      rechazar.textContent = "Rechazar";
      rechazar.setAttribute(
        "aria-label",
        `Rechazar oferta · ${oferta.jugadorNombre}`,
      );
      rechazar.addEventListener("click", () =>
        acciones.rechazarOferta(oferta.id),
      );
      accionesFila.append(aceptar, rechazar);
      fila.append(texto, accionesFila);
      tarjetaOfertas.cuerpo.append(fila);
    }
    contenedor.append(tarjetaOfertas.tarjeta);
  }

  if (estado.jugadorMercadoId) {
    pintarFichaMercado(contenedor, estado, acciones);
    return;
  }

  // Ficha PNG del último fichaje.
  if (estado.ultimoFichaje) {
    const fichaje = estado.ultimoFichaje;
    const tarjeta = crearTarjeta("Último fichaje");
    const resumenFichaje = document.createElement("p");
    resumenFichaje.textContent =
      `${fichaje.nombre} · ${fichaje.posicion} · Val ${fichaje.valoracion} · ` +
      `${fichaje.equipoNombre} · ${millones(fichaje.precio)}`;
    const botonFicha = document.createElement("button");
    botonFicha.type = "button";
    botonFicha.className = "boton-secundario";
    botonFicha.textContent = "Descargar ficha del fichaje (PNG)";
    botonFicha.addEventListener("click", () => descargarFichaFichajePNG(fichaje));
    tarjeta.cuerpo.append(resumenFichaje, botonFicha);
    contenedor.append(tarjeta.tarjeta);
  }

  const filtrosIniciales = estado.filtrosMercado;

  const entradaTexto = document.createElement("input");
  entradaTexto.id = "mercado-texto";
  entradaTexto.type = "search";
  entradaTexto.placeholder = "Buscar por nombre…";
  entradaTexto.value = filtrosIniciales.texto ?? "";
  entradaTexto.setAttribute("aria-label", "Buscar por nombre");

  let posicionElegida: Position | null = filtrosIniciales.posicion;
  const grupoPosicion = document.createElement("div");
  grupoPosicion.className = "filtro-grupo";
  const etiquetaPosicion = document.createElement("span");
  etiquetaPosicion.textContent = "Posición";
  const chipsPosicion = document.createElement("div");
  chipsPosicion.className = "chips-posicion";
  chipsPosicion.setAttribute("role", "group");
  chipsPosicion.setAttribute("aria-label", "Filtrar por posición");
  const chips: Array<{ posicion: Position | null; boton: HTMLButtonElement }> = [];
  for (const posicion of [null, ...POSICIONES] as Array<Position | null>) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "chip";
    chip.textContent = posicion ?? "Todas";
    chip.setAttribute("aria-pressed", String(posicion === posicionElegida));
    chip.addEventListener("click", () => {
      posicionElegida = posicion;
      for (const item of chips) {
        const activo = item.posicion === posicionElegida;
        item.boton.classList.toggle("activo", activo);
        item.boton.setAttribute("aria-pressed", String(activo));
      }
      alCambiarFiltros();
    });
    if (posicion === posicionElegida) {
      chip.classList.add("activo");
    }
    chips.push({ posicion, boton: chip });
    chipsPosicion.append(chip);
  }
  grupoPosicion.append(etiquetaPosicion, chipsPosicion);

  const entradaValorMin = campoNumero(
    "mercado-valor-min",
    "Valoración mín.",
    filtrosIniciales.valoracionMinima,
  );
  const entradaValorMax = campoNumero(
    "mercado-valor-max",
    "Valoración máx.",
    filtrosIniciales.valoracionMaxima,
  );
  const entradaEdadMax = campoNumero(
    "mercado-edad-max",
    "Edad máx.",
    filtrosIniciales.edadMaxima,
  );
  const entradaPrecioMax = campoNumero(
    "mercado-precio-max",
    "Precio máx. (M€)",
    filtrosIniciales.precioMaximo,
  );
  entradaValorMin.max = "99";
  entradaValorMax.max = "99";

  const filtros = document.createElement("div");
  filtros.className = "filtros-mercado";
  filtros.append(
    etiquetaDe(entradaTexto, "Buscar"),
    grupoPosicion,
    entradaValorMin.parentElement!,
    entradaValorMax.parentElement!,
    entradaEdadMax.parentElement!,
    entradaPrecioMax.parentElement!,
  );
  contenedor.append(filtros);

  const lista = document.createElement("div");
  lista.className = "mercado-lista";
  contenedor.append(lista);

  const paginacion = document.createElement("div");
  paginacion.className = "paginacion";
  const botonAnterior = document.createElement("button");
  botonAnterior.type = "button";
  botonAnterior.className = "boton-secundario";
  botonAnterior.textContent = "Anterior";
  const textoPagina = document.createElement("span");
  textoPagina.setAttribute("aria-live", "polite");
  const botonSiguiente = document.createElement("button");
  botonSiguiente.type = "button";
  botonSiguiente.className = "boton-secundario";
  botonSiguiente.textContent = "Siguiente";
  paginacion.append(botonAnterior, textoPagina, botonSiguiente);
  contenedor.append(paginacion);

  function leerFiltros(): MarketFilters {
    return {
      posicion: posicionElegida,
      valoracionMinima: numeroONulo(entradaValorMin),
      valoracionMaxima: numeroONulo(entradaValorMax),
      edadMaxima: numeroONulo(entradaEdadMax),
      precioMaximo: numeroONulo(entradaPrecioMax),
      texto: entradaTexto.value.trim() !== "" ? entradaTexto.value.trim() : null,
    };
  }

  function pintarLista(): void {
    estado.filtrosMercado = leerFiltros();
    const todos = obtenerMercado(estado, estado.filtrosMercado);
    const totalPaginas = Math.max(
      1,
      Math.ceil(todos.length / JUGADORES_POR_PAGINA),
    );
    if (estado.paginaMercado >= totalPaginas) {
      estado.paginaMercado = totalPaginas - 1;
    }
    const pagina = estado.paginaMercado;
    const visibles = todos.slice(
      pagina * JUGADORES_POR_PAGINA,
      (pagina + 1) * JUGADORES_POR_PAGINA,
    );

    lista.replaceChildren();
    if (visibles.length === 0) {
      const texto = document.createElement("p");
      texto.textContent = "Ningún jugador cumple esos filtros.";
      lista.append(texto);
    }

    for (const item of visibles) {
      lista.append(crearItemMercado(item, acciones, () => {
        estado.paginaMercado = pagina;
        acciones.seleccionarJugadorMercado(item.jugador.id);
      }));
    }

    textoPagina.textContent =
      `Página ${pagina + 1} de ${totalPaginas} · ${todos.length} jugadores`;
    botonAnterior.disabled = pagina === 0;
    botonSiguiente.disabled = pagina >= totalPaginas - 1;
  }

  function alCambiarFiltros(): void {
    estado.paginaMercado = 0;
    pintarLista();
  }

  // La búsqueda por texto filtra mientras se escribe; los números al confirmar.
  entradaTexto.addEventListener("input", alCambiarFiltros);
  for (const entrada of [
    entradaValorMin,
    entradaValorMax,
    entradaEdadMax,
    entradaPrecioMax,
  ]) {
    entrada.addEventListener("change", alCambiarFiltros);
  }

  botonAnterior.addEventListener("click", () => {
    estado.paginaMercado = Math.max(0, estado.paginaMercado - 1);
    pintarLista();
  });
  botonSiguiente.addEventListener("click", () => {
    estado.paginaMercado += 1;
    pintarLista();
  });

  pintarLista();
}

/** Dibuja la ficha PNG de un fichaje (1080x1350) y la descarga. */
export function descargarFichaFichajePNG(fichaje: {
  nombre: string;
  posicion: string;
  valoracion: number;
  equipoNombre: string;
  equipoColor: string;
  precio: number;
}): void {
  const ANCHO = 1080;
  const ALTO = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = ANCHO;
  canvas.height = ALTO;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }
  const enIngles = idiomaActual() === "en";
  const pal = paletaPNG();
  ctx.fillStyle = pal.fondo1;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = pal.acento;
  ctx.fillRect(0, 0, ANCHO, 16);
  ctx.textAlign = "center";

  ctx.fillStyle = pal.acento;
  ctx.font = "900 56px Arial, sans-serif";
  ctx.fillText(enIngles ? "NEW SIGNING" : "NUEVO FICHAJE", ANCHO / 2, 130);

  // Camiseta estilizada en el color del club.
  ctx.save();
  ctx.translate(ANCHO / 2 - 150, 200);
  ctx.fillStyle = fichaje.equipoColor;
  ctx.strokeStyle = pal.texto;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(110, 30);
  ctx.lineTo(30, 80);
  ctx.lineTo(55, 140);
  ctx.lineTo(95, 122);
  ctx.lineTo(95, 290);
  ctx.lineTo(225, 290);
  ctx.lineTo(225, 122);
  ctx.lineTo(265, 140);
  ctx.lineTo(290, 80);
  ctx.lineTo(210, 30);
  ctx.lineTo(170, 18);
  ctx.quadraticCurveTo(160, 50, 150, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.restore();

  ctx.fillStyle = pal.texto;
  ctx.font = "900 92px Arial, sans-serif";
  ctx.fillText(fichaje.nombre, ANCHO / 2, 600);
  ctx.fillStyle = pal.acento;
  ctx.font = "900 300px Arial, sans-serif";
  ctx.fillText(String(fichaje.valoracion), ANCHO / 2, 900);
  ctx.fillStyle = pal.textoSuave;
  ctx.font = "700 46px Arial, sans-serif";
  ctx.fillText(fichaje.equipoNombre.toUpperCase(), ANCHO / 2, 990);

  ctx.fillStyle = pal.tenue;
  ctx.font = "700 38px Arial, sans-serif";
  ctx.fillText(fichaje.posicion, ANCHO / 2 - 220, 1100);
  ctx.fillText(enIngles ? "PRICE" : "PRECIO", ANCHO / 2 + 220, 1100);
  ctx.fillStyle = pal.texto;
  ctx.font = "900 48px Arial, sans-serif";
  ctx.fillText(fichaje.posicion, ANCHO / 2 - 220, 1160);
  ctx.fillText(
    `${fichaje.precio.toLocaleString(enIngles ? "en-GB" : "es-ES")} M€`,
    ANCHO / 2 + 220,
    1160,
  );

  ctx.fillStyle = pal.tenue;
  ctx.font = "700 34px Arial, sans-serif";
  ctx.fillText("SIMULADOR DE LALIGA", ANCHO / 2, 1270);

  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `fichaje-${fichaje.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.png`;
    enlace.click();
    URL.revokeObjectURL(url);
  }, "image/png");
}

function crearItemMercado(
  item: MarketPlayer,
  acciones: AccionesVista,
  alPulsar: () => void,
): HTMLElement {
  const jugador = item.jugador;
  const articulo = document.createElement("article");
  articulo.className = "mercado-item";

  const botonInfo = document.createElement("button");
  botonInfo.type = "button";
  botonInfo.className = "mercado-jugador";
  botonInfo.setAttribute("title", `Ver la ficha de ${jugador.nombre}`);
  botonInfo.addEventListener("click", alPulsar);

  const nombre = document.createElement("strong");
  nombre.textContent = jugador.nombre;
  const meta = document.createElement("small");
  meta.textContent =
    `${item.equipoNombre} · ${jugador.posicion} · ${jugador.edad} años · ` +
    `Valoración ${jugador.valoracionGeneral}`;
  botonInfo.append(nombre, document.createElement("br"), meta);

  const precio = document.createElement("span");
  precio.className = "mercado-precio";
  const precioTexto = document.createElement("strong");
  precioTexto.textContent = millones(item.precio);
  const salario = document.createElement("small");
  salario.textContent = `${millones(jugador.salarioAnual)}/año`;
  precio.append(precioTexto, document.createElement("br"), salario);
  if (item.clausula && item.clausula > 0) {
    const clausula = document.createElement("small");
    clausula.className = "mercado-clausula-item";
    clausula.textContent = `Cláusula ${millones(item.clausula)}`;
    precio.append(document.createElement("br"), clausula);
  }

  const botonFichar = document.createElement("button");
  botonFichar.type = "button";
  botonFichar.className = "boton-principal boton-fichar";
  botonFichar.textContent = "Fichar";
  botonFichar.disabled = !item.puedeComprarlo;
  botonFichar.setAttribute("aria-label", `Fichar a ${jugador.nombre}`);
  botonFichar.addEventListener("click", () =>
    acciones.comprarJugador(jugador.id),
  );

  const miniCarta = document.createElement("span");
  miniCarta.className = `carta-mini carta-${rangoCarta(jugador.valoracionGeneral)}`;
  miniCarta.setAttribute("aria-hidden", "true");
  const miniValoracion = document.createElement("strong");
  miniValoracion.textContent = String(jugador.valoracionGeneral);
  const miniPosicion = document.createElement("small");
  miniPosicion.textContent = jugador.posicion;
  miniCarta.append(miniValoracion, miniPosicion);

  articulo.append(miniCarta, botonInfo, precio, botonFichar);

  if (item.motivo && !item.puedeComprarlo) {
    const motivo = document.createElement("p");
    motivo.className = "motivo-error";
    motivo.textContent = item.motivo;
    articulo.append(motivo);
  }
  return articulo;
}
