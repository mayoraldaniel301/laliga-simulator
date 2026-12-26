// Bloque B, punto 6: pizarra avanzada (presión, anchura, línea defensiva,
// balón parado y órdenes individuales). Valores 0-100, 50 neutro.
import type { AccionesVista, AppState } from "../state";
import type { Pizarra, Player } from "../types";
import { icono } from "./iconos";
import { PIZARRA_NEUTRA, obtenerPizarra } from "../views/helpers";

const CONTROLES: Array<{
  clave: "presion" | "anchura" | "lineaDefensiva" | "balonParado";
  etiqueta: string;
  ayuda: string;
}> = [
  {
    clave: "presion",
    etiqueta: "Presión",
    ayuda:
      "Presionar arriba suma ataque y riesgo atrás; también cansa más al equipo.",
  },
  {
    clave: "anchura",
    etiqueta: "Anchura",
    ayuda: "Abrir el campo da más ataque y algo menos de riesgo.",
  },
  {
    clave: "lineaDefensiva",
    etiqueta: "Línea defensiva",
    ayuda: "Adelantar la línea da más ataque y más riesgo.",
  },
  {
    clave: "balonParado",
    etiqueta: "Balón parado",
    ayuda: "Más trabajo de balón parado mejora el ataque y baja algo el riesgo.",
  },
];

const ORDENES: Array<{ id: string; etiqueta: string }> = [
  { id: "equilibrado", etiqueta: "Equilibrado" },
  { id: "atacar", etiqueta: "Atacar" },
  { id: "defender", etiqueta: "Defender" },
];

export function crearPizarra(
  estado: AppState,
  equipo: { id: string; jugadores: Player[] },
  acciones: AccionesVista,
): HTMLElement {
  let pizarra: Pizarra = obtenerPizarra(estado);

  const seccion = document.createElement("section");
  seccion.className = "tarjeta pizarra";
  const titulo = document.createElement("h3");
  titulo.textContent = "Pizarra avanzada";
  seccion.append(titulo);
  const intro = document.createElement("p");
  intro.className = "pizarra-ayuda";
  intro.textContent =
    "Ajusta el plan del equipo. 50 es neutro; los cambios se guardan y se aplican en los próximos partidos.";
  seccion.append(intro);

  const guardar = (): void => {
    acciones.guardarPizarra({ ...pizarra, ordenes: { ...pizarra.ordenes } });
  };

  const controles = document.createElement("div");
  controles.className = "pizarra-controles";
  const inputs = new Map<string, HTMLInputElement>();
  const salidas = new Map<string, HTMLElement>();

  for (const control of CONTROLES) {
    const fila = document.createElement("div");
    fila.className = "pizarra-control";
    const cabecera = document.createElement("div");
    cabecera.className = "pizarra-control-cabecera";
    const etiqueta = document.createElement("label");
    etiqueta.htmlFor = `pizarra-${control.clave}`;
    etiqueta.textContent = control.etiqueta;
    const valor = document.createElement("output");
    valor.className = "pizarra-valor";
    valor.htmlFor = `pizarra-${control.clave}`;
    valor.textContent = String(pizarra[control.clave]);
    cabecera.append(etiqueta, valor);

    const input = document.createElement("input");
    input.type = "range";
    input.id = `pizarra-${control.clave}`;
    input.min = "0";
    input.max = "100";
    input.step = "5";
    input.value = String(pizarra[control.clave]);
    input.setAttribute("aria-valuetext", `${pizarra[control.clave]} de 100`);
    input.addEventListener("input", () => {
      pizarra = { ...pizarra, [control.clave]: Number(input.value) };
      valor.textContent = input.value;
      input.setAttribute("aria-valuetext", `${input.value} de 100`);
    });
    input.addEventListener("change", guardar);

    const ayuda = document.createElement("p");
    ayuda.className = "pizarra-control-ayuda";
    ayuda.textContent = control.ayuda;

    fila.append(cabecera, input, ayuda);
    controles.append(fila);
    inputs.set(control.clave, input);
    salidas.set(control.clave, valor);
  }
  seccion.append(controles);

  const botonNeutro = document.createElement("button");
  botonNeutro.type = "button";
  botonNeutro.className = "boton-secundario pizarra-neutro";
  botonNeutro.append(icono("check"));
  const textoNeutro = document.createElement("span");
  textoNeutro.textContent = "Volver a valores neutros";
  botonNeutro.append(textoNeutro);
  botonNeutro.addEventListener("click", () => {
    pizarra = { ...PIZARRA_NEUTRA, ordenes: {} };
    for (const control of CONTROLES) {
      const input = inputs.get(control.clave);
      if (input) {
        input.value = "50";
        input.setAttribute("aria-valuetext", "50 de 100");
      }
      const salida = salidas.get(control.clave);
      if (salida) salida.textContent = "50";
    }
    for (const select of selects.values()) {
      select.value = "equilibrado";
    }
    guardar();
  });
  seccion.append(botonNeutro);

  // Órdenes individuales por jugador.
  const detalle = document.createElement("details");
  detalle.className = "pizarra-ordenes";
  const resumen = document.createElement("summary");
  resumen.textContent = "Órdenes individuales";
  detalle.append(resumen);
  const ayudaOrdenes = document.createElement("p");
  ayudaOrdenes.className = "pizarra-ayuda";
  ayudaOrdenes.textContent =
    "Atacar suma ataque y riesgo; defender resta ambos. Equilibrado no cambia nada.";
  detalle.append(ayudaOrdenes);
  const lista = document.createElement("div");
  lista.className = "pizarra-lista";
  const selects = new Map<string, HTMLSelectElement>();
  const jugadores = [...equipo.jugadores].sort((a, b) => {
    const orden = { POR: 0, DEF: 1, MED: 2, DEL: 3 } as const;
    return orden[a.posicion] - orden[b.posicion] || b.valoracionGeneral - a.valoracionGeneral;
  });
  for (const jugador of jugadores) {
    const fila = document.createElement("div");
    fila.className = "pizarra-jugador";
    const idSelect = `pizarra-orden-${jugador.id}`;
    const etiqueta = document.createElement("label");
    etiqueta.htmlFor = idSelect;
    etiqueta.textContent = `${jugador.nombre} · ${jugador.posicion}`;
    const select = document.createElement("select");
    select.id = idSelect;
    select.dataset.jugadorId = jugador.id;
    for (const orden of ORDENES) {
      const opcion = document.createElement("option");
      opcion.value = orden.id;
      opcion.textContent = orden.etiqueta;
      select.append(opcion);
    }
    select.value = pizarra.ordenes[jugador.id] ?? "equilibrado";
    select.addEventListener("change", () => {
      const ordenes = { ...pizarra.ordenes };
      if (select.value === "equilibrado") {
        delete ordenes[jugador.id];
      } else {
        ordenes[jugador.id] = select.value;
      }
      pizarra = { ...pizarra, ordenes };
      guardar();
    });
    selects.set(jugador.id, select);
    fila.append(etiqueta, select);
    lista.append(fila);
  }
  detalle.append(lista);
  seccion.append(detalle);

  return seccion;
}
