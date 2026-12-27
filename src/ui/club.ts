// Bloque C: tarjetas del club en la vista Plantilla.
// C1: lesiones con tipo y recaída + cuerpo médico.
import type { AccionesVista, AppState } from "../state";
import type { Team } from "../types";
import { idiomaActual } from "../i18n";
import { crearTarjeta } from "./tarjeta";
import { obtenerClub, millones } from "../views/helpers";

export function etiquetaTipoLesion(tipo: string): string {
  const en = idiomaActual() === "en";
  if (tipo === "golpe") return en ? "Knock" : "Golpe";
  if (tipo === "muscular") return en ? "Muscle strain" : "Lesión muscular";
  if (tipo === "esguince") return en ? "Sprain" : "Esguince";
  return en ? "Muscle tear" : "Rotura fibrilar";
}

export function crearClub(
  estado: AppState,
  equipo: Team,
  acciones: AccionesVista,
): HTMLElement[] {
  const en = idiomaActual() === "en";
  const vista = obtenerClub(estado);
  const bloques: HTMLElement[] = [];

  // Lesiones activas con tipo, jornadas restantes y recaída.
  const tarjetaLesiones = crearTarjeta("Lesiones y parte médico");
  tarjetaLesiones.tarjeta.classList.add("parte-medico-equipo");
  const lesiones = vista?.lesiones ?? [];
  if (lesiones.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "Sin lesionados. Plantilla disponible al completo.";
    tarjetaLesiones.cuerpo.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "lesiones-lista";
    for (const lesion of lesiones) {
      const item = document.createElement("li");
      item.className = "lesion-row";
      const nombre = document.createElement("strong");
      nombre.textContent = lesion.jugadorNombre;
      const tipo = document.createElement("span");
      tipo.className = "lesion-tipo";
      tipo.textContent = etiquetaTipoLesion(lesion.tipo);
      const restantes =
        equipo.jugadores.find((j) => j.id === lesion.jugadorId)
          ?.lesionJornadasRestantes ?? 0;
      const baja = document.createElement("span");
      baja.className = "lesion-baja";
      baja.textContent = `${restantes} ${restantes === 1 ? (en ? "matchday" : "jornada") : en ? "matchdays" : "jornadas"}`;
      item.append(nombre, tipo);
      if (lesion.recaida) {
        const recaida = document.createElement("span");
        recaida.className = "lesion-recaida";
        recaida.textContent = en ? "Relapse" : "Recaída";
        item.append(recaida);
      }
      item.append(baja);
      lista.append(item);
    }
    tarjetaLesiones.cuerpo.append(lista);
  }
  const notaLesiones = document.createElement("p");
  notaLesiones.className = "jugador-extra";
  notaLesiones.textContent =
    "Una nueva lesión poco después de volver es una recaída: dura más jornadas. El cuerpo médico reduce la baja y el riesgo.";
  tarjetaLesiones.cuerpo.append(notaLesiones);
  bloques.push(tarjetaLesiones.tarjeta);

  // Cuerpo técnico y médico.
  const tarjetaStaff = crearTarjeta("Cuerpo técnico y médico");
  tarjetaStaff.tarjeta.classList.add("cuerpo-tecnico");
  const intro = document.createElement("p");
  intro.className = "jugador-extra";
  intro.textContent =
    "Contrata y mejora el cuerpo técnico con el presupuesto de fichajes. Se guarda para las próximas temporadas.";
  tarjetaStaff.cuerpo.append(intro);
  const listaStaff = document.createElement("div");
  listaStaff.className = "staff-lista";
  for (const rol of vista?.staff ?? []) {
    const fila = document.createElement("div");
    fila.className = "staff-rol";
    fila.dataset.rol = rol.id;
    const cabecera = document.createElement("div");
    cabecera.className = "staff-rol-cabecera";
    const titulo = document.createElement("h4");
    titulo.textContent = rol.nombre;
    const nivel = document.createElement("span");
    nivel.className = "staff-nivel";
    nivel.textContent =
      rol.nivel > 0
        ? `${en ? "Level" : "Nivel"} ${rol.nivel}/${rol.maxNivel}`
        : en
          ? "Not hired"
          : "Sin contratar";
    cabecera.append(titulo, nivel);
    const descripcion = document.createElement("p");
    descripcion.className = "staff-desc";
    descripcion.textContent = rol.descripcion;
    const efecto = document.createElement("p");
    efecto.className = "staff-efecto";
    efecto.textContent = rol.efecto;
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton-secundario staff-contratar";
    boton.dataset.rol = rol.id;
    const maximo = rol.nivel >= rol.maxNivel;
    const sinDinero = !maximo && (vista?.presupuesto ?? 0) + 1e-9 < rol.costeSiguiente;
    if (maximo) {
      boton.textContent = en ? "Max level" : "Nivel máximo";
      boton.disabled = true;
    } else {
      boton.textContent = `${rol.nivel === 0 ? (en ? "Hire" : "Contratar") : en ? "Upgrade" : "Mejorar"} (${millones(rol.costeSiguiente)})`;
      boton.disabled = sinDinero;
      boton.setAttribute(
        "aria-label",
        `${boton.textContent} · ${rol.nombre}`,
      );
    }
    fila.append(cabecera, descripcion, efecto, boton);
    if (sinDinero) {
      const aviso = document.createElement("p");
      aviso.className = "staff-aviso";
      aviso.textContent = "Presupuesto insuficiente.";
      fila.append(aviso);
    }
    boton.addEventListener("click", () => acciones.mejorarStaff(rol.id));
    listaStaff.append(fila);
  }
  tarjetaStaff.cuerpo.append(listaStaff);
  bloques.push(tarjetaStaff.tarjeta);

  return bloques;
}
