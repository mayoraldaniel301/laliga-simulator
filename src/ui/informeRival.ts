// Punto 5: ficha comparativa del próximo rival con líneas enfrentadas,
// forma de los últimos cinco, alineación probable, puntos débiles y plan.
import type { AccionesVista, AppState } from "../state";
import type { InformeRival } from "../types";
import { icono } from "./iconos";
import { esColorClaro } from "./escudo";
import { obtenerInformeRival } from "../views/helpers";
import { idiomaActual } from "../i18n";

function letraForma(codigo: string): string {
  const ingles = idiomaActual() === "en";
  if (codigo === "V") return ingles ? "W" : "V";
  if (codigo === "E") return ingles ? "D" : "E";
  if (codigo === "D") return ingles ? "L" : "D";
  return codigo;
}

function tipoForma(codigo: string): string {
  if (codigo === "V") return "victoria";
  if (codigo === "E") return "empate";
  return "derrota";
}

function filaForma(nombre: string, forma: string[]): HTMLElement {
  const fila = document.createElement("div");
  fila.className = "rival-forma-fila";
  const etiqueta = document.createElement("span");
  etiqueta.className = "rival-forma-nombre";
  etiqueta.textContent = nombre;
  const chips = document.createElement("div");
  chips.className = "rival-forma-chips";
  if (forma.length === 0) {
    const vacio = document.createElement("span");
    vacio.className = "rival-forma-vacio";
    vacio.textContent = "—";
    chips.append(vacio);
  }
  for (const codigo of forma) {
    const chip = document.createElement("span");
    chip.className = `rival-forma-chip resultado-${tipoForma(codigo)}`;
    chip.textContent = letraForma(codigo);
    chip.title =
      codigo === "V"
        ? idiomaActual() === "en"
          ? "Win"
          : "Victoria"
        : codigo === "E"
          ? idiomaActual() === "en"
            ? "Draw"
            : "Empate"
          : idiomaActual() === "en"
            ? "Loss"
            : "Derrota";
    chips.append(chip);
  }
  fila.append(etiqueta, chips);
  return fila;
}

function crearLineas(informe: InformeRival): HTMLElement {
  const bloque = document.createElement("div");
  bloque.className = "rival-lineas";
  for (const linea of informe.lineas) {
    const maximo = Math.max(linea.propio, linea.rival, 1);
    const fila = document.createElement("div");
    fila.className = "rival-linea";
    const nombre = document.createElement("span");
    nombre.className = "rival-linea-nombre";
    nombre.textContent = linea.nombre;
    const barras = document.createElement("div");
    barras.className = "rival-barras";
    const pares: Array<[string, number, number, string]> = [
      ["propio", linea.propio, (linea.propio / maximo) * 100, "rival-barra-propia"],
      ["rival", linea.rival, (linea.rival / maximo) * 100, "rival-barra-rival"],
    ];
    for (const [clase, valor, pct, claseBarra] of pares) {
      const envoltura = document.createElement("div");
      envoltura.className = `rival-barra-fila ${clase}`;
      const pista = document.createElement("div");
      pista.className = "rival-barra-pista";
      const relleno = document.createElement("span");
      relleno.className = claseBarra;
      relleno.style.width = `${Math.max(0, Math.min(100, pct))}%`;
      pista.append(relleno);
      const cifra = document.createElement("strong");
      cifra.textContent = valor.toFixed(1);
      envoltura.append(pista, cifra);
      barras.append(envoltura);
    }
    fila.append(nombre, barras);
    bloque.append(fila);
  }
  return bloque;
}

export function crearInformeRival(
  estado: AppState,
  acciones: AccionesVista,
): HTMLElement | null {
  if (!estado.season) return null;
  const informe = obtenerInformeRival(estado);
  const seccion = document.createElement("section");
  seccion.className = "tarjeta informe-rival";
  const titulo = document.createElement("h3");
  titulo.textContent = "Informe del rival";
  seccion.append(titulo);

  if (!informe) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio con-icono";
    vacio.append(icono("ocasion"));
    const texto = document.createElement("span");
    texto.textContent =
      "No hay próximo partido. El informe del rival aparece cuando hay jornada pendiente.";
    vacio.append(texto);
    seccion.append(vacio);
    return seccion;
  }

  const cabecera = document.createElement("div");
  cabecera.className = "rival-cabecera";
  const escudo = document.createElement("span");
  escudo.className = "rival-escudo";
  escudo.style.background = informe.colorRival;
  escudo.style.color = esColorClaro(informe.colorRival) ? "#111111" : "#ffffff";
  escudo.textContent = informe.rivalCorto;
  escudo.setAttribute("aria-hidden", "true");
  const datos = document.createElement("div");
  const nombre = document.createElement("strong");
  nombre.textContent = informe.rivalNombre;
  const contexto = document.createElement("span");
  contexto.textContent = `Jornada ${informe.jornada} · ${informe.enCasa ? "En casa" : "Fuera de casa"}`;
  datos.append(nombre, contexto);
  cabecera.append(escudo, datos);
  seccion.append(cabecera);

  const probabilidad = document.createElement("p");
  probabilidad.className = "rival-probabilidad";
  probabilidad.textContent =
    idiomaActual() === "en"
      ? `Estimated win probability: ${informe.probabilidadVictoria}%`
      : `Probabilidad estimada de victoria: ${informe.probabilidadVictoria} %`;
  seccion.append(probabilidad);

  const tituloLineas = document.createElement("h4");
  tituloLineas.textContent = "Líneas de fuerza";
  const leyenda = document.createElement("p");
  leyenda.className = "rival-leyenda";
  leyenda.textContent = "Tú frente al rival. Cuanto más larga la barra, mejor valoración.";
  seccion.append(tituloLineas, leyenda, crearLineas(informe));

  const tituloForma = document.createElement("h4");
  tituloForma.textContent = "Forma reciente";
  const forma = document.createElement("div");
  forma.className = "rival-forma";
  forma.append(
    filaForma("Tú", informe.formaPropia),
    filaForma("Rival", informe.formaRival),
  );
  seccion.append(tituloForma, forma);

  const tituloDebiles = document.createElement("h4");
  tituloDebiles.textContent = "Puntos débiles";
  const listaDebiles = document.createElement("ul");
  listaDebiles.className = "rival-debilidades";
  for (const debilidad of informe.debilidades) {
    const item = document.createElement("li");
    item.append(icono("ocasion"));
    const cuerpo = document.createElement("div");
    const nombreDebilidad = document.createElement("strong");
    nombreDebilidad.textContent = debilidad.titulo;
    const detalle = document.createElement("span");
    detalle.textContent = debilidad.detalle;
    cuerpo.append(nombreDebilidad, detalle);
    item.append(cuerpo);
    listaDebiles.append(item);
  }
  seccion.append(tituloDebiles, listaDebiles);

  const alineacion = document.createElement("details");
  alineacion.className = "rival-alineacion";
  const resumen = document.createElement("summary");
  resumen.textContent = "Alineación probable";
  const listaAlineacion = document.createElement("ul");
  for (const jugador of informe.alineacionProbable) {
    const item = document.createElement("li");
    const dorsal = document.createElement("span");
    dorsal.className = "rival-dorsal";
    dorsal.textContent = jugador.dorsal > 0 ? String(jugador.dorsal) : "—";
    const texto = document.createElement("span");
    texto.textContent = `${jugador.nombre} · ${jugador.posicion}`;
    const valor = document.createElement("strong");
    valor.textContent = String(jugador.valoracion);
    item.append(dorsal, texto, valor);
    listaAlineacion.append(item);
  }
  alineacion.append(resumen, listaAlineacion);
  seccion.append(alineacion);

  const tituloPlan = document.createElement("h4");
  tituloPlan.textContent = "Plan del partido";
  const planes = document.createElement("div");
  planes.className = "rival-planes";
  planes.setAttribute("role", "group");
  planes.setAttribute("aria-label", "Plan del partido");
  for (const plan of informe.planes) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `plan-opcion${plan.id === informe.planActual ? " activa" : ""}`;
    boton.dataset.plan = plan.id;
    boton.setAttribute("aria-pressed", String(plan.id === informe.planActual));
    const etiqueta = document.createElement("strong");
    etiqueta.textContent = plan.etiqueta;
    const descripcion = document.createElement("span");
    descripcion.textContent = plan.descripcion;
    const efecto = document.createElement("span");
    efecto.className = "plan-efecto";
    efecto.textContent = plan.efecto;
    boton.append(etiqueta, descripcion, efecto);
    boton.addEventListener("click", () => acciones.elegirPlanPartido(plan.id));
    planes.append(boton);
  }
  seccion.append(tituloPlan, planes);

  const nota = document.createElement("p");
  nota.className = "jugador-extra";
  nota.textContent =
    "El plan modifica las ocasiones esperadas solo en este partido.";
  seccion.append(nota);

  return seccion;
}
