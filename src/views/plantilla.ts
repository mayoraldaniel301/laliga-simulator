import type { AccionesVista, AppState } from "../state";
import type { Player, Position } from "../types";
import { barraAtributo } from "../ui/barraAtributo";
import { cartaJugador, rangoCarta } from "../ui/cartaJugador";
import { crearTarjeta } from "../ui/tarjeta";
import { camisetaEquipo } from "../ui/escudo";
import { radarJugador } from "../ui/radar";
import { graficaValor } from "../ui/graficaValor";
import { t } from "../i18n";
import { crearPizarra } from "../ui/pizarra";
import { crearClub } from "../ui/club";
import { actualizarCabecera, miEquipo, millones } from "./helpers";

const POSICIONES: Position[] = ["POR", "DEF", "MED", "DEL"];
const TITULOS: Record<Position, string> = {
  POR: "Porteros",
  DEF: "Defensas",
  MED: "Medios",
  DEL: "Delanteros",
};
/** Titulares por posición en el 4-3-3 (mismo criterio que el motor). */
const TITULARES: Record<Position, number> = { POR: 1, DEF: 4, MED: 3, DEL: 3 };
export const ATRIBUTOS_JUGADOR: Array<{ clave: keyof Player; etiqueta: string }> = [
  { clave: "ritmo", etiqueta: "Ritmo" },
  { clave: "tiro", etiqueta: "Tiro" },
  { clave: "pase", etiqueta: "Pase" },
  { clave: "regate", etiqueta: "Regate" },
  { clave: "defensa", etiqueta: "Defensa" },
  { clave: "fisico", etiqueta: "Físico" },
];

function colorBarra(etiqueta: string, valor: number): string {
  if (etiqueta === "Cansancio") {
    return valor >= 80 ? "#ef4444" : valor >= 50 ? "#f59e0b" : "#22c55e";
  }
  return valor >= 70 ? "#22c55e" : valor >= 40 ? "#f59e0b" : "#ef4444";
}

function barraCelda(etiqueta: string, valor: number): HTMLSpanElement {
  const contenedor = document.createElement("span");
  contenedor.className = "tabla-barra";
  const numero = document.createElement("strong");
  numero.textContent = String(valor);
  const pista = document.createElement("span");
  pista.className = "tabla-barra-pista";
  const relleno = document.createElement("span");
  relleno.style.width = `${valor}%`;
  relleno.style.background = colorBarra(etiqueta, valor);
  pista.append(relleno);
  contenedor.append(numero, pista);
  return contenedor;
}

function idsTitulares(jugadores: Player[]): Set<string> {
  const ids = new Set<string>();
  for (const posicion of POSICIONES) {
    const mejores = jugadores
      .filter((j) => j.posicion === posicion)
      .sort((a, b) => b.valoracionGeneral - a.valoracionGeneral)
      .slice(0, TITULARES[posicion]);
    for (const jugador of mejores) {
      ids.add(jugador.id);
    }
  }
  return ids;
}

function pintarFicha(
  contenedor: HTMLElement,
  acciones: AccionesVista,
  jugador: Player,
  esTitular: boolean,
  mensaje: string | null,
  estado: AppState,
): void {
  const botonVolver = document.createElement("button");
  botonVolver.type = "button";
  botonVolver.className = "boton-secundario";
  botonVolver.textContent = "Volver a la plantilla";
  botonVolver.addEventListener("click", () => acciones.seleccionarJugador(null));
  contenedor.append(botonVolver);
  if (mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "status");
    aviso.textContent = mensaje;
    contenedor.append(aviso);
  }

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
    `${TITULOS[jugador.posicion]} · ${jugador.edad} años` +
    (esTitular ? " · Titular" : "");
  ficha.cuerpo.append(datos);

  const tituloRadar = document.createElement("h3");
  tituloRadar.textContent = "Radar de atributos";
  ficha.cuerpo.append(tituloRadar, radarJugador(jugador));

  for (const atributo of ATRIBUTOS_JUGADOR) {
    ficha.cuerpo.append(
      barraAtributo(atributo.etiqueta, jugador[atributo.clave] as number),
    );
  }

  const tituloEstado = document.createElement("h3");
  tituloEstado.textContent = "Estado";
  ficha.cuerpo.append(
    tituloEstado,
    barraAtributo("Forma", jugador.forma),
    barraAtributo("Cansancio", jugador.cansancio),
  );

  if (jugador.lesionJornadasRestantes > 0) {
    const aviso = document.createElement("p");
    aviso.className = "aviso-lesion";
    aviso.textContent =
      `Lesionado: le quedan ${jugador.lesionJornadasRestantes} ` +
      (jugador.lesionJornadasRestantes === 1 ? "jornada" : "jornadas");
    ficha.cuerpo.append(aviso);
  }

  const extra = document.createElement("p");
  extra.className = "jugador-extra";
  extra.textContent =
    `Valor de mercado: ${millones(jugador.valorMercado)} · ` +
    `Salario: ${millones(jugador.salarioAnual)}/año · ` +
    `Contrato: ${jugador.anosContratoRestantes} años`;
  ficha.cuerpo.append(extra);

  // Bloque G P5: temporada (goles/asistencias), lesión con tipo y valor.
  const seasonFicha = estado.season;
  const golesTemporada = (seasonFicha?.resultados ?? []).reduce(
    (total, r) =>
      total +
      r.resultado.eventos.filter((e) => e.jugador === jugador.nombre).length,
    0,
  );
  const asistenciasTemporada = (seasonFicha?.resultados ?? []).reduce(
    (total, r) =>
      total +
      r.resultado.eventos.filter((e) => e.asistente === jugador.nombre).length,
    0,
  );
  const tituloTemporada = document.createElement("h3");
  tituloTemporada.textContent = t("g.fichaTemporada");
  const textoTemporada = document.createElement("p");
  textoTemporada.className = "jugador-extra";
  textoTemporada.textContent = `${t("g.fichaGoles")}: ${golesTemporada} · ${t("g.fichaAsistencias")}: ${asistenciasTemporada}`;
  ficha.cuerpo.append(tituloTemporada, textoTemporada);

  const lesionDetalle = (seasonFicha?.lesiones ?? []).find(
    (l) => l.jugadorId === jugador.id,
  );
  if (lesionDetalle) {
    const textoLesion = document.createElement("p");
    textoLesion.className = "jugador-extra";
    textoLesion.textContent = `Lesión: ${lesionDetalle.tipo} (${lesionDetalle.jornadasTotales} jornadas${lesionDetalle.recaida ? ", recaída" : ""})`;
    ficha.cuerpo.append(textoLesion);
  }

  const historialValor = jugador.valorHistorial ?? [];
  if (historialValor.length > 0) {
    const tituloValor = document.createElement("h3");
    tituloValor.textContent = t("g.fichaValor");
    ficha.cuerpo.append(tituloValor, graficaValor(historialValor));
  }

  // Renovación: salario anual y duración, con riesgo de negativa.
  const renovacion = document.createElement("div");
  renovacion.className = "renovacion";
  const tituloRenovacion = document.createElement("h3");
  tituloRenovacion.textContent = "Renovar contrato";
  const labelSalario = document.createElement("label");
  labelSalario.htmlFor = "renovar-salario";
  labelSalario.textContent = "Salario anual (M€)";
  const entradaSalario = document.createElement("input");
  entradaSalario.id = "renovar-salario";
  entradaSalario.type = "number";
  entradaSalario.min = "0.1";
  entradaSalario.step = "0.1";
  entradaSalario.value = String(
    Math.round((jugador.salarioAnual * 1.15 + 0.05) * 10) / 10,
  );
  labelSalario.append(entradaSalario);
  const labelAnos = document.createElement("label");
  labelAnos.htmlFor = "renovar-anos";
  labelAnos.textContent = "Duración (años)";
  const selectAnos = document.createElement("select");
  selectAnos.id = "renovar-anos";
  for (const anos of [1, 2, 3, 4, 5]) {
    const opcion = document.createElement("option");
    opcion.value = String(anos);
    opcion.textContent = `${anos} ${anos === 1 ? "año" : "años"}`;
    if (anos === 3) opcion.selected = true;
    selectAnos.append(opcion);
  }
  labelAnos.append(selectAnos);
  const botonRenovar = document.createElement("button");
  botonRenovar.type = "button";
  botonRenovar.className = "boton-secundario";
  botonRenovar.textContent = "Ofrecer renovación";
  botonRenovar.addEventListener("click", () =>
    acciones.renovarContrato(
      jugador.id,
      Number(entradaSalario.value),
      Number(selectAnos.value),
    ),
  );
  const filaRenovacion = document.createElement("div");
  filaRenovacion.className = "filtros-mercado";
  filaRenovacion.append(labelSalario, labelAnos);
  renovacion.append(tituloRenovacion, filaRenovacion, botonRenovar);
  ficha.cuerpo.append(renovacion);

  // Cesión hasta el final de la temporada.
  if (jugador.lesionJornadasRestantes === 0) {
    const botonCeder = document.createElement("button");
    botonCeder.type = "button";
    botonCeder.className = "boton-secundario";
    botonCeder.textContent = "Ceder hasta final de temporada";
    botonCeder.addEventListener("click", () =>
      acciones.cederJugador(jugador.id),
    );
    ficha.cuerpo.append(botonCeder);
  }

  contenedor.append(ficha.tarjeta);
}

export function pintarPlantilla(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const equipo = miEquipo(estado);
  if (!equipo) {
    return;
  }

  const titulares = idsTitulares(equipo.jugadores);
  const seleccionado = equipo.jugadores.find((j) => j.id === estado.jugadorId);
  if (seleccionado) {
    pintarFicha(
      contenedor,
      acciones,
      seleccionado,
      titulares.has(seleccionado.id),
      estado.mensaje,
      estado,
    );
    return;
  }

  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = `Plantilla de ${equipo.nombre}`;
  contenedor.append(titulo);
  const camiseta = camisetaEquipo(equipo);
  camiseta.classList.add("camiseta-plantilla");
  contenedor.append(camiseta);

  if (estado.mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "status");
    aviso.textContent = estado.mensaje;
    contenedor.append(aviso);
  }

  // Táctica: formación y estilo con efecto real en el motor.
  const formacionActual = equipo.formacion ?? "4-3-3";
  const estiloActual = equipo.estilo ?? "equilibrado";
  const seccionTactica = crearTarjeta("Táctica");
  const rejillaFormacion = document.createElement("div");
  rejillaFormacion.className = "rejilla-opciones";
  rejillaFormacion.setAttribute("role", "group");
  rejillaFormacion.setAttribute("aria-label", "Formación");
  for (const formacion of ["4-3-3", "4-4-2", "3-5-2", "4-2-3-1"]) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `opcion${formacion === formacionActual ? " activa" : ""}`;
    boton.setAttribute("aria-pressed", String(formacion === formacionActual));
    boton.innerHTML = `<strong>${formacion}</strong><small>${
      { "4-3-3": "Ataque por bandas", "4-4-2": "Dos puntas", "3-5-2": "Dominio del medio", "4-2-3-1": "Doble pivote" }[formacion]
    }</small>`;
    boton.addEventListener("click", () =>
      acciones.cambiarTactica(formacion, estiloActual),
    );
    rejillaFormacion.append(boton);
  }
  seccionTactica.cuerpo.append(rejillaFormacion);
  const rejillaEstilo = document.createElement("div");
  rejillaEstilo.className = "rejilla-opciones";
  rejillaEstilo.setAttribute("role", "group");
  rejillaEstilo.setAttribute("aria-label", "Estilo de juego");
  for (const estilo of ["equilibrado", "presion", "posesion", "contraataque"]) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `opcion${estilo === estiloActual ? " activa" : ""}`;
    boton.setAttribute("aria-pressed", String(estilo === estiloActual));
    boton.innerHTML = `<strong>${{ equilibrado: "Equilibrado", presion: "Presión alta", posesion: "Posesión", contraataque: "Contraataque" }[estilo]}</strong><small>${
      { equilibrado: "Sin cambios tácticos", presion: "Más goles a favor y en contra", posesion: "Menos ocasiones del rival", contraataque: "Mejor fuera de casa" }[estilo]
    }</small>`;
    boton.addEventListener("click", () =>
      acciones.cambiarTactica(formacionActual, estilo),
    );
    rejillaEstilo.append(boton);
  }
  seccionTactica.cuerpo.append(rejillaEstilo);
  contenedor.append(seccionTactica.tarjeta);

  // Pizarra avanzada con efecto real en el motor (Bloque B, punto 6).
  contenedor.append(crearPizarra(estado, equipo, acciones));

  // Lesiones, cuerpo médico y entrenamiento (Bloque C).
  for (const bloqueClub of crearClub(estado, equipo, acciones)) {
    contenedor.append(bloqueClub);
  }

  const campoSeccion = document.createElement("section");
  campoSeccion.className = "campo-wrap";
  const tituloCampo = document.createElement("h3");
  tituloCampo.textContent = `Once titular · ${formacionActual}`;
  campoSeccion.append(tituloCampo);

  const ayudaCampo = document.createElement("p");
  ayudaCampo.className = "campo-ayuda";
  ayudaCampo.textContent =
    "Arrastra una camiseta sobre otra de la misma línea para cambiar su orden en el campo. Pulsa para ver la ficha.";
  campoSeccion.append(ayudaCampo);

  const campo = document.createElement("div");
  campo.className = "campo";
  campo.setAttribute("aria-label", "Campo con los once titulares");
  const leerOrden = (posicion: Position, equipoId: string): string[] => {
    try {
      const bruto = window.localStorage.getItem(
        `laliga-simulator-campo:${equipoId}:${posicion}`,
      );
      const lista = bruto ? (JSON.parse(bruto) as unknown) : [];
      return Array.isArray(lista) ? (lista as string[]) : [];
    } catch {
      return [];
    }
  };
  const guardarOrden = (posicion: Position, equipoId: string, ids: string[]) => {
    try {
      window.localStorage.setItem(
        `laliga-simulator-campo:${equipoId}:${posicion}`,
        JSON.stringify(ids),
      );
    } catch {
      // Sin almacenamiento: el orden dura solo la sesión.
    }
  };
  for (const posicion of ["DEL", "MED", "DEF", "POR"] as Position[]) {
    const linea = document.createElement("div");
    linea.className = "campo-linea";
    linea.dataset.posicion = posicion;
    const orden = leerOrden(posicion, equipo.id);
    const posicionEnOrden = (id: string) => {
      const i = orden.indexOf(id);
      return i === -1 ? Number.MAX_SAFE_INTEGER : i;
    };
    const titularesLinea = equipo.jugadores
      .filter((j) => j.posicion === posicion && titulares.has(j.id))
      .sort(
        (a, b) =>
          posicionEnOrden(a.id) - posicionEnOrden(b.id) ||
          b.valoracionGeneral - a.valoracionGeneral,
      );
    const reordenar = (origen: HTMLElement, destino: HTMLElement): void => {
      const padre = destino.parentElement;
      if (!padre || origen === destino) return;
      const marcador = document.createElement("span");
      padre.insertBefore(marcador, origen);
      padre.insertBefore(origen, destino);
      padre.insertBefore(destino, marcador);
      marcador.remove();
      guardarOrden(
        posicion,
        equipo.id,
        [...linea.querySelectorAll<HTMLElement>(".carta-campo")].map(
          (n) => n.dataset.jugadorId ?? "",
        ),
      );
    };
    for (const jugador of titularesLinea) {
      const carta = cartaJugador(jugador, () =>
        acciones.seleccionarJugador(jugador.id),
      );
      carta.classList.add("carta-campo");
      carta.style.setProperty("--color-equipo", equipo.colorPrincipal);
      carta.setAttribute("draggable", "true");
      carta.dataset.jugadorId = jugador.id;
      carta.dataset.posicion = posicion;
      // El nombre accesible sale del texto visible de la carta.
      carta.setAttribute("title", "Arrastra para ordenar");
      carta.addEventListener("dragstart", (evento) => {
        evento.dataTransfer?.setData("text/plain", jugador.id);
        if (evento.dataTransfer) evento.dataTransfer.effectAllowed = "move";
        carta.classList.add("arrastrando");
      });
      carta.addEventListener("dragend", () => {
        carta.classList.remove("arrastrando");
        for (const otra of linea.querySelectorAll(".destino-arrastre")) {
          otra.classList.remove("destino-arrastre");
        }
      });
      carta.addEventListener("dragover", (evento) => {
        const origen = campo.querySelector<HTMLElement>(".arrastrando");
        if (origen && origen.dataset.posicion === posicion && origen !== carta) {
          evento.preventDefault();
          carta.classList.add("destino-arrastre");
        }
      });
      carta.addEventListener("dragleave", () => {
        carta.classList.remove("destino-arrastre");
      });
      carta.addEventListener("drop", (evento) => {
        evento.preventDefault();
        const origen = campo.querySelector<HTMLElement>(".arrastrando");
        carta.classList.remove("destino-arrastre");
        if (!origen || origen === carta || origen.dataset.posicion !== posicion) {
          return;
        }
        reordenar(origen, carta);
      });
      // Arrastre táctil (dedo o lápiz): el ratón sigue usando drag & drop.
      let punteroActivo: number | null = null;
      let destinoActual: HTMLElement | null = null;
      let movido = false;
      carta.addEventListener("pointerdown", (evento) => {
        if (evento.pointerType === "mouse" || punteroActivo !== null) return;
        punteroActivo = evento.pointerId;
        movido = false;
        try {
          carta.setPointerCapture(evento.pointerId);
        } catch {
          // Sin captura, los eventos siguen llegando a la carta.
        }
        carta.classList.add("arrastrando");
        evento.preventDefault();
      });
      carta.addEventListener("pointermove", (evento) => {
        if (punteroActivo !== evento.pointerId) return;
        evento.preventDefault();
        movido = true;
        const bajo = document
          .elementFromPoint(evento.clientX, evento.clientY)
          ?.closest<HTMLElement>(".carta-campo");
        if (destinoActual && destinoActual !== bajo) {
          destinoActual.classList.remove("destino-arrastre");
        }
        destinoActual =
          bajo && bajo !== carta && bajo.dataset.posicion === posicion
            ? bajo
            : null;
        destinoActual?.classList.add("destino-arrastre");
      });
      const soltarPuntero = (evento: PointerEvent): void => {
        if (punteroActivo !== evento.pointerId) return;
        punteroActivo = null;
        carta.classList.remove("arrastrando");
        if (destinoActual) {
          destinoActual.classList.remove("destino-arrastre");
          reordenar(carta, destinoActual);
        }
        destinoActual = null;
        if (movido) {
          campo.dataset.arrastradoReciente = "1";
          window.setTimeout(() => {
            delete campo.dataset.arrastradoReciente;
          }, 250);
        }
      };
      carta.addEventListener("pointerup", soltarPuntero);
      carta.addEventListener("pointercancel", soltarPuntero);
      linea.append(carta);
    }
    campo.append(linea);
  }
  // Un arrastre táctil no debe abrir la ficha del jugador al soltar.
  campo.addEventListener(
    "click",
    (evento) => {
      if (campo.dataset.arrastradoReciente === "1") {
        evento.stopPropagation();
        evento.preventDefault();
      }
    },
    true,
  );
  campoSeccion.append(campo);
  contenedor.append(campoSeccion);

  const banquillo = crearTarjeta("Banquillo");
  const rejillaBanquillo = document.createElement("div");
  rejillaBanquillo.className = "banquillo-grid";
  const suplentes = equipo.jugadores
    .filter((j) => !titulares.has(j.id))
    .sort((a, b) => b.valoracionGeneral - a.valoracionGeneral);
  for (const jugador of suplentes) {
    rejillaBanquillo.append(
      cartaJugador(
        jugador,
        () => acciones.seleccionarJugador(jugador.id),
        jugador.lesionJornadasRestantes > 0
          ? `Lesionado ${jugador.lesionJornadasRestantes}`
          : "Suplente",
      ),
    );
  }
  banquillo.cuerpo.append(rejillaBanquillo);
  contenedor.append(banquillo.tarjeta);

  // Cantera: jóvenes promesas que se pueden subir al primer equipo.
  const cantera = crearTarjeta("Cantera");
  const canteranos = estado.season?.cantera ?? [];
  if (canteranos.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "No quedan canteranos por subir esta temporada.";
    cantera.cuerpo.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "lista-cantera";
    for (const c of canteranos) {
      const item = document.createElement("li");
      item.className = "cantera-row";
      const datos = document.createElement("span");
      datos.textContent =
        `${c.jugador.nombre} · ${c.jugador.posicion} · ${c.jugador.edad} años · ` +
        `Val ${c.jugador.valoracionGeneral} · Potencial ${c.potencial}`;
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "boton-secundario";
      boton.textContent = "Subir al primer equipo";
      boton.setAttribute("aria-label", `Subir al primer equipo · ${c.jugador.nombre}`);
      boton.addEventListener("click", () => acciones.subirCanterano(c.jugador.id));
      item.append(datos, boton);
      lista.append(item);
    }
    cantera.cuerpo.append(lista);
  }
  contenedor.append(cantera.tarjeta);

  // Cedidos hasta final de temporada.
  const cesiones = estado.season?.cesiones ?? [];
  if (cesiones.length > 0) {
    const tarjetaCesiones = crearTarjeta("Cedidos");
    const lista = document.createElement("ul");
    lista.className = "lista-noticias";
    for (const c of cesiones) {
      const item = document.createElement("li");
      item.textContent =
        `${c.jugador.nombre} (${c.jugador.posicion}, ${c.jugador.edad} años) → ` +
        `${c.equipoDestinoNombre} · vuelve al final de temporada · ${millones(c.tarifa)}`;
      lista.append(item);
    }
    tarjetaCesiones.cuerpo.append(lista);
    contenedor.append(tarjetaCesiones.tarjeta);
  }

  // Ojeadores: búsqueda de talentos por posición, edad y potencial.
  const ojeo = crearTarjeta("Ojeadores");
  const filtrosOjeo = document.createElement("div");
  filtrosOjeo.className = "filtros-mercado";
  const crearSelectOjeo = (id: string, etiqueta: string, opciones: Array<[string, string]>) => {
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = etiqueta;
    const select = document.createElement("select");
    select.id = id;
    for (const [valor, texto] of opciones) {
      const opcion = document.createElement("option");
      opcion.value = valor;
      opcion.textContent = texto;
      select.append(opcion);
    }
    label.append(select);
    filtrosOjeo.append(label);
    return select;
  };
  const selectPosicion = crearSelectOjeo("ojeo-posicion", "Posición", [
    ["DEL", "Delantero"],
    ["MED", "Medio"],
    ["DEF", "Defensa"],
    ["POR", "Portero"],
  ]);
  const selectEdad = crearSelectOjeo("ojeo-edad", "Edad máxima", [
    ["19", "19 años"],
    ["21", "21 años"],
    ["23", "23 años"],
    ["26", "26 años"],
    ["30", "30 años"],
  ]);
  const selectPotencial = crearSelectOjeo("ojeo-potencial", "Potencial mínimo", [
    ["65", "65"],
    ["70", "70"],
    ["75", "75"],
    ["80", "80"],
    ["85", "85"],
  ]);
  selectEdad.value = "21";
  selectPotencial.value = "75";
  ojeo.cuerpo.append(filtrosOjeo);
  const botonOjeo = document.createElement("button");
  botonOjeo.type = "button";
  botonOjeo.className = "boton-secundario";
  botonOjeo.textContent = "Enviar ojeador (2 M€)";
  botonOjeo.addEventListener("click", () =>
    acciones.enviarOjeador(
      selectPosicion.value,
      Number(selectEdad.value),
      Number(selectPotencial.value),
    ),
  );
  ojeo.cuerpo.append(botonOjeo);
  const informes = estado.season?.ojeos ?? [];
  if (informes.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent =
      "Sin informes. Un ojeador cuesta 2 M€ y tiene un porcentaje de acierto: si falla, el jugador llega peor de lo anunciado.";
    ojeo.cuerpo.append(vacio);
  } else {
    const informe = informes[0];
    const cabecera = document.createElement("p");
    cabecera.className = "jugador-extra";
    cabecera.textContent = `Último informe: ${informe.posicion} · hasta ${informe.edadMaxima} años · Acierto del ojeador: ${informe.aciertoPct} %.`;
    ojeo.cuerpo.append(cabecera);
    const lista = document.createElement("ul");
    lista.className = "lista-cantera";
    for (const c of informe.candidatos) {
      const item = document.createElement("li");
      item.className = "cantera-row";
      const datos = document.createElement("span");
      datos.textContent =
        `${c.jugador.nombre} · ${c.jugador.posicion} · ${c.jugador.edad} años · ` +
        `Val ${c.jugador.valoracionGeneral} · Potencial ${c.potencial} · ${millones(c.coste)}`;
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "boton-secundario";
      boton.textContent = `Fichar (${millones(c.coste)})`;
      boton.setAttribute("aria-label", `Fichar (${millones(c.coste)}) · ${c.jugador.nombre}`);
      boton.addEventListener("click", () =>
        acciones.ficharOjeado(informe.id, c.jugador.id),
      );
      item.append(datos, boton);
      lista.append(item);
    }
    ojeo.cuerpo.append(lista);
  }
  contenedor.append(ojeo.tarjeta);

  const tablaWrap = document.createElement("div");
  tablaWrap.className = "plantilla-tabla";

  for (const posicion of POSICIONES) {
    const tituloGrupo = document.createElement("h3");
    tituloGrupo.textContent = TITULOS[posicion];
    tablaWrap.append(tituloGrupo);

    const cabecera = document.createElement("div");
    cabecera.className = "plantilla-head";
    cabecera.setAttribute("aria-hidden", "true");
    const cabeceraNombre = document.createElement("span");
    cabeceraNombre.className = "plantilla-head-nombre";
    cabeceraNombre.textContent = "Jugador";
    const cabeceraDatos = document.createElement("div");
    cabeceraDatos.className = "plantilla-datos plantilla-datos-head";
    for (const [texto, titulo] of [
      ["Edad", "Edad"],
      ["Val", "Valoración"],
      ["Forma", "Forma"],
      ["Cans.", "Cansancio"],
      ["Valor", "Valor de mercado"],
    ]) {
      const celda = document.createElement("span");
      celda.textContent = texto;
      celda.title = titulo;
      cabeceraDatos.append(celda);
    }
    const cabeceraAccion = document.createElement("span");
    cabeceraAccion.className = "plantilla-head-accion";
    cabecera.append(cabeceraNombre, cabeceraDatos, cabeceraAccion);
    tablaWrap.append(cabecera);

    const jugadores = equipo.jugadores
      .filter((j) => j.posicion === posicion)
      .sort((a, b) => b.valoracionGeneral - a.valoracionGeneral);

    for (const jugador of jugadores) {
      const fila = document.createElement("div");
      fila.className = "plantilla-row";

      if (estado.ventaPendienteId === jugador.id) {
        const confirmacion = document.createElement("div");
        confirmacion.className = "plantilla-confirm";
        const pregunta = document.createElement("span");
        pregunta.textContent = `¿Seguro que quieres vender a ${jugador.nombre}?`;

        const botonConfirmar = document.createElement("button");
        botonConfirmar.type = "button";
        botonConfirmar.className = "boton-peligro";
        botonConfirmar.textContent = "Sí, vender";
        botonConfirmar.addEventListener("click", () =>
          acciones.venderJugador(jugador.id),
        );

        const botonCancelar = document.createElement("button");
        botonCancelar.type = "button";
        botonCancelar.className = "boton-secundario";
        botonCancelar.textContent = "Cancelar";
        botonCancelar.addEventListener("click", () =>
          acciones.confirmarVenta(null),
        );

        confirmacion.append(pregunta, botonConfirmar, botonCancelar);
        fila.append(confirmacion);
        tablaWrap.append(fila);
        continue;
      }

      const botonNombre = document.createElement("button");
      botonNombre.type = "button";
      botonNombre.className = "plantilla-nombre";
      botonNombre.setAttribute("title", `Ver la ficha de ${jugador.nombre}`);
      botonNombre.addEventListener("click", () =>
        acciones.seleccionarJugador(jugador.id),
      );
      const nombre = document.createElement("span");
      nombre.textContent = jugador.nombre;
      botonNombre.append(nombre);

      const etiqueta = document.createElement("span");
      const esCapitan = (estado.season?.capitan ?? "") === jugador.id;
      const quiereSalir = (estado.season?.descontentos ?? []).includes(
        jugador.id,
      );
      if (jugador.lesionJornadasRestantes > 0) {
        etiqueta.className = "etiqueta-lesionado";
        etiqueta.textContent =
          `● ${jugador.lesionJornadasRestantes} ` +
          (jugador.lesionJornadasRestantes === 1 ? "jornada" : "jornadas");
      } else if (quiereSalir) {
        etiqueta.className = "etiqueta-lesionado";
        etiqueta.textContent = "Quiere salir";
      } else if (esCapitan) {
        etiqueta.className = "etiqueta-titular";
        etiqueta.textContent = "Capitán";
      } else if (titulares.has(jugador.id)) {
        etiqueta.className = "etiqueta-titular";
        etiqueta.textContent = "Titular";
      } else {
        etiqueta.className = "etiqueta-suplente";
        etiqueta.textContent = "Suplente";
      }
      botonNombre.append(etiqueta);

      const celdaEdad = document.createElement("span");
      celdaEdad.className = "celda-num";
      celdaEdad.textContent = String(jugador.edad);
      const celdaValoracion = document.createElement("strong");
      celdaValoracion.className = "celda-num";
      celdaValoracion.textContent = String(jugador.valoracionGeneral);
      const celdaValor = document.createElement("span");
      celdaValor.className = "celda-num";
      celdaValor.textContent = millones(jugador.valorMercado);

      const botonVender = document.createElement("button");
      botonVender.type = "button";
      botonVender.className = "boton-vender";
      botonVender.setAttribute("aria-label", `Vender a ${jugador.nombre}`);
      botonVender.title = `Vender a ${jugador.nombre}`;
      botonVender.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="M7.5 7.5h.01"/></svg><span class="boton-vender-texto">Vender</span>';
      botonVender.addEventListener("click", () =>
        acciones.confirmarVenta(jugador.id),
      );

      const dato = (etiqueta: string, hijo: HTMLElement): HTMLDivElement => {
        const c = document.createElement("div");
        c.className = "celda-dato";
        const small = document.createElement("small");
        small.className = "dato-etiqueta";
        small.textContent = etiqueta;
        c.append(small, hijo);
        return c;
      };
      const datos = document.createElement("div");
      datos.className = "plantilla-datos";
      datos.append(
        dato("Edad", celdaEdad),
        dato("Val", celdaValoracion),
        dato("Forma", barraCelda("Forma", jugador.forma)),
        dato("Cans.", barraCelda("Cansancio", jugador.cansancio)),
        dato("Valor", celdaValor),
      );

      fila.append(botonNombre, datos, botonVender);
      tablaWrap.append(fila);
    }
  }
  contenedor.append(tablaWrap);
}
