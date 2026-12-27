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

  // Entrenamiento individual de jóvenes (sub-24) con foco y mentor.
  const tarjetaEntreno = crearTarjeta("Entrenamiento individual");
  tarjetaEntreno.tarjeta.classList.add("entrenamiento");
  const introEntreno = document.createElement("p");
  introEntreno.className = "jugador-extra";
  introEntreno.textContent =
    "Elige un foco de entrenamiento y, si quieres, un mentor veterano (28 años o más) para cada joven (sub-24). Cada jornada puede sumar una sesión y mejorar sus atributos.";
  tarjetaEntreno.cuerpo.append(introEntreno);
  const entrenos = vista?.entrenamientos ?? [];
  const mentores = vista?.mentores ?? [];
  if (entrenos.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "No hay jugadores jóvenes (sub-23) en la plantilla.";
    tarjetaEntreno.cuerpo.append(vacio);
  } else {
    const listaE = document.createElement("div");
    listaE.className = "entreno-lista";
    for (const j of entrenos) {
      const fila = document.createElement("div");
      fila.className = "entreno-jugador";
      fila.dataset.jugadorId = j.jugadorId;
      const cabecera = document.createElement("div");
      cabecera.className = "entreno-cabecera";
      const nombre = document.createElement("strong");
      nombre.textContent = j.nombre;
      const meta = document.createElement("span");
      meta.className = "entreno-meta";
      meta.textContent = `${j.posicion} · ${j.edad} ${en ? "yrs" : "años"}`;
      const valor = document.createElement("span");
      valor.className = "entreno-val";
      valor.textContent = `Val ${j.valoracion}`;
      const sesiones = document.createElement("span");
      sesiones.className = "entreno-sesiones";
      sesiones.textContent = `${en ? "Sessions" : "Sesiones"}: ${j.sesiones}`;
      cabecera.append(nombre, meta, valor, sesiones);

      const controles = document.createElement("div");
      controles.className = "entreno-controles";

      const campoFoco = document.createElement("label");
      campoFoco.className = "entreno-campo";
      campoFoco.htmlFor = `entreno-foco-${j.jugadorId}`;
      campoFoco.textContent = "Foco";
      const selectFoco = document.createElement("select");
      selectFoco.className = "entreno-foco";
      selectFoco.id = `entreno-foco-${j.jugadorId}`;
      selectFoco.setAttribute("aria-label", `${j.nombre}: ${en ? "Focus" : "Foco"}`);
      const focos: Array<[string, string]> = [
        ["", "Sin foco"],
        ["ataque", "Ataque"],
        ["defensa", "Defensa"],
        ["fisico", "Físico"],
      ];
      if (j.posicion === "POR") {
        focos.push(["porteria", "Portería"]);
      }
      for (const [valorFoco, etiqueta] of focos) {
        const opcion = document.createElement("option");
        opcion.value = valorFoco;
        opcion.textContent = etiqueta;
        if ((j.foco ?? "") === valorFoco) {
          opcion.selected = true;
        }
        selectFoco.append(opcion);
      }
      selectFoco.addEventListener("change", () =>
        acciones.fijarEntrenamiento(j.jugadorId, selectFoco.value),
      );

      const campoMentor = document.createElement("label");
      campoMentor.className = "entreno-campo";
      campoMentor.htmlFor = `entreno-mentor-${j.jugadorId}`;
      campoMentor.textContent = "Mentor";
      const selectMentor = document.createElement("select");
      selectMentor.className = "entreno-mentor";
      selectMentor.id = `entreno-mentor-${j.jugadorId}`;
      selectMentor.setAttribute("aria-label", `${j.nombre}: Mentor`);
      const sinMentor = document.createElement("option");
      sinMentor.value = "";
      sinMentor.textContent = "Sin mentor";
      if (!j.mentorId) {
        sinMentor.selected = true;
      }
      selectMentor.append(sinMentor);
      for (const m of mentores) {
        const opcion = document.createElement("option");
        opcion.value = m.id;
        opcion.textContent = `${m.nombre} (${m.edad})`;
        if (j.mentorId === m.id) {
          opcion.selected = true;
        }
        selectMentor.append(opcion);
      }
      selectMentor.addEventListener("change", () =>
        acciones.fijarMentor(j.jugadorId, selectMentor.value),
      );

      campoFoco.append(selectFoco);
      campoMentor.append(selectMentor);
      controles.append(campoFoco, campoMentor);
      fila.append(cabecera, controles);
      listaE.append(fila);
    }
    tarjetaEntreno.cuerpo.append(listaE);
  }
  bloques.push(tarjetaEntreno.tarjeta);

  return bloques;
}
