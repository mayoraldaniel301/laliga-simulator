// Bloque C: tarjetas del club en la vista Plantilla.
// C1: lesiones con tipo y recaída + cuerpo médico.
import type { AccionesVista, AppState } from "../state";
import type { Convocado, InversionesVista, ObraVista, Team } from "../types";
import { idiomaActual } from "../i18n";
import { crearTarjeta } from "./tarjeta";
import {
  obtenerClub,
  obtenerInversiones,
  obtenerSeleccion,
  millones,
} from "../views/helpers";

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

  bloques.push(crearInversiones(estado, acciones));

  bloques.push(crearSeleccion(estado));

  return bloques;
}

function nombreSeleccionUI(pais: string, en: boolean): string {
  const mapa: Record<string, [string, string]> = {
    ESP: ["España", "Spain"],
    FRA: ["Francia", "France"],
    BRA: ["Brasil", "Brazil"],
    ENG: ["Inglaterra", "England"],
    GER: ["Alemania", "Germany"],
    ALE: ["Alemania", "Germany"],
    ARG: ["Argentina", "Argentina"],
    POR: ["Portugal", "Portugal"],
    URU: ["Uruguay", "Uruguay"],
    BEL: ["Bélgica", "Belgium"],
    NED: ["Países Bajos", "Netherlands"],
    NLD: ["Países Bajos", "Netherlands"],
    CRO: ["Croacia", "Croatia"],
    MAR: ["Marruecos", "Morocco"],
    SEN: ["Senegal", "Senegal"],
    ITA: ["Italia", "Italy"],
    COL: ["Colombia", "Colombia"],
  };
  const par = mapa[pais.toUpperCase()];
  if (!par) return pais;
  return en ? par[1] : par[0];
}

function crearSeleccion(estado: AppState): HTMLElement {
  const en = idiomaActual() === "en";
  const vista = obtenerSeleccion(estado);
  const tarjeta = crearTarjeta("Selección nacional");
  tarjeta.tarjeta.classList.add("seleccion");
  if (!vista) {
    return tarjeta.tarjeta;
  }
  const intro = document.createElement("p");
  intro.className = "jugador-extra";
  intro.textContent = en
    ? "Four international windows each season (matchdays 8, 16, 26 and 34). Your best fit players can be called up and carry an estimated injury risk."
    : "Cuatro ventanas internacionales por temporada (jornadas 8, 16, 26 y 34). Tus mejores jugadores disponibles pueden ser convocados y tienen un riesgo estimado de lesión.";
  const proxima = document.createElement("p");
  proxima.className = "seleccion-proxima";
  if (vista.proxima !== null) {
    proxima.textContent = en
      ? `Next window: matchday ${vista.proxima}`
      : `Próxima ventana: jornada ${vista.proxima}`;
  } else {
    proxima.textContent = en
      ? "No international windows left this season."
      : "No quedan ventanas de selección esta temporada.";
  }
  tarjeta.cuerpo.append(intro, proxima);

  const titulo = document.createElement("h4");
  titulo.textContent = en ? "Latest call-ups" : "Última convocatoria";
  tarjeta.cuerpo.append(titulo);
  const lista = document.createElement("div");
  lista.className = "seleccion-convocados";
  if (vista.convocados.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = en
      ? "No players called up yet."
      : "Sin convocados todavía.";
    lista.append(vacio);
  } else {
    for (const c of vista.convocados) {
      lista.append(filaConvocado(c, en));
    }
  }
  tarjeta.cuerpo.append(lista);

  if (vista.historial.length > 0) {
    const tituloHistorial = document.createElement("h4");
    tituloHistorial.textContent = en ? "Call-up history" : "Historial de convocatorias";
    tarjeta.cuerpo.append(tituloHistorial);
    const historial = document.createElement("ul");
    historial.className = "seleccion-historial";
    for (const convocatoria of vista.historial) {
      const item = document.createElement("li");
      item.className = "seleccion-historial-row";
      item.dataset.jornada = String(convocatoria.jornada);
      const nombres = convocatoria.jugadores
        .map((c) => `${c.nombre} (${nombreSeleccionUI(c.pais, en)})`)
        .join(", ");
      const lesionados = convocatoria.jugadores.filter((c) => c.lesionado).length;
      item.textContent =
        `${en ? "Matchday" : "Jornada"} ${convocatoria.jornada}: ${nombres}` +
        (lesionados > 0
          ? en
            ? ` · ${lesionados} injured`
            : ` · ${lesionados} lesionado(s)`
          : "");
      historial.append(item);
    }
    tarjeta.cuerpo.append(historial);
  }
  return tarjeta.tarjeta;
}

function filaConvocado(c: Convocado, en: boolean): HTMLElement {
  const fila = document.createElement("div");
  fila.className = "convocado-row";
  fila.dataset.jugadorId = c.jugadorId;
  const nombre = document.createElement("strong");
  nombre.textContent = c.nombre;
  const pais = document.createElement("span");
  pais.className = "convocado-pais";
  pais.textContent = nombreSeleccionUI(c.pais, en);
  const riesgo = document.createElement("span");
  riesgo.className = "convocado-riesgo";
  riesgo.textContent = en
    ? `Injury risk: ${c.riesgoPct} %`
    : `Riesgo de lesión: ${c.riesgoPct} %`;
  fila.append(nombre, pais, riesgo);
  if (c.lesionado) {
    const lesionado = document.createElement("span");
    lesionado.className = "convocado-lesionado";
    lesionado.textContent = en ? "Injured" : "Lesionado";
    fila.append(lesionado);
  }
  return fila;
}

const SVG_NS = "http://www.w3.org/2000/svg";

function svgElemento(
  etiqueta: string,
  atributos: Record<string, string | number>,
): SVGElement {
  const el = document.createElementNS(SVG_NS, etiqueta);
  for (const [clave, valor] of Object.entries(atributos)) {
    el.setAttribute(clave, String(valor));
  }
  return el;
}

/** Ilustración SVG del estadio y la ciudad deportiva: cada nivel activo
 * añade una grada o un edificio nuevo, así la imagen crece al invertir. */
function crearIlustracionInversiones(
  vista: InversionesVista,
  en: boolean,
): SVGSVGElement {
  const svg = svgElemento("svg", {
    viewBox: "0 0 320 150",
    class: "inversion-svg",
    role: "img",
    "aria-label": en
      ? "Illustration of the stadium and training ground, growing with each level"
      : "Ilustración del estadio y la ciudad deportiva, que crece con cada nivel",
    "data-estadio-nivel": vista.estadio.nivel,
    "data-ciudad-nivel": vista.ciudad.nivel,
  }) as SVGSVGElement;
  svg.append(svgElemento("rect", { x: 0, y: 0, width: 320, height: 150, rx: 10, class: "inv-fondo" }));
  svg.append(svgElemento("line", { x1: 8, y1: 122, x2: 312, y2: 122, class: "inv-suelo" }));
  // Estadio (izquierda): tres gradas que se suman.
  const estadio = svgElemento("g", { class: "inv-estadio" });
  const gradas: Array<[number, number, number, number]> = [
    [58, 98, 104, 16],
    [44, 80, 132, 18],
    [30, 62, 160, 18],
  ];
  gradas.forEach(([x, y, w, h], i) => {
    const nivel = i + 1;
    const g = svgElemento("g", {
      class: `estadio-nivel estadio-nivel-${nivel}${vista.estadio.nivel >= nivel ? " activo" : ""}`,
      "data-nivel": nivel,
    });
    g.append(svgElemento("rect", { x, y, width: w, height: h, rx: 4, class: "inv-grada" }));
    if (nivel >= 2) {
      g.append(svgElemento("line", { x1: x, y1: y, x2: x + w, y2: y, class: "inv-techo" }));
      g.append(svgElemento("rect", { x: x + 6, y: y - 12, width: 4, height: 12, class: "inv-foco" }));
      g.append(svgElemento("rect", { x: x + w - 10, y: y - 12, width: 4, height: 12, class: "inv-foco" }));
    }
    if (nivel === 3) {
      g.append(svgElemento("rect", { x: x + w / 2 - 3, y: y - 20, width: 6, height: 20, class: "inv-foco" }));
    }
    estadio.append(g);
  });
  estadio.append(
    svgElemento("rect", { x: 84, y: 116, width: 52, height: 4, class: "inv-cesped" }),
  );
  svg.append(estadio);
  // Ciudad deportiva (derecha): edificios, campos y árboles que se suman.
  const ciudad = svgElemento("g", { class: "inv-ciudad" });
  const edificios: Array<{ x: number; y: number; w: number; h: number }> = [
    { x: 222, y: 92, w: 34, h: 28 },
    { x: 188, y: 76, w: 26, h: 44 },
    { x: 264, y: 64, w: 30, h: 56 },
  ];
  edificios.forEach((b, i) => {
    const nivel = i + 1;
    const g = svgElemento("g", {
      class: `ciudad-nivel ciudad-nivel-${nivel}${vista.ciudad.nivel >= nivel ? " activo" : ""}`,
      "data-nivel": nivel,
    });
    g.append(
      svgElemento("rect", { x: b.x, y: b.y, width: b.w, height: b.h, rx: 3, class: "inv-edificio" }),
    );
    for (let fila = 0; fila < 2; fila++) {
      for (let col = 0; col < 2; col++) {
        g.append(
          svgElemento("rect", {
            x: b.x + 5 + col * 12,
            y: b.y + 7 + fila * 12,
            width: 6,
            height: 6,
            class: "inv-ventana",
          }),
        );
      }
    }
    if (nivel >= 2) {
      g.append(svgElemento("circle", { cx: 178, cy: 110, r: 8, class: "inv-arbol" }));
      g.append(svgElemento("line", { x1: 178, y1: 118, x2: 178, y2: 122, class: "inv-tronco" }));
    }
    if (nivel === 3) {
      g.append(svgElemento("rect", { x: 246, y: 106, width: 22, height: 16, rx: 2, class: "inv-campo" }));
      g.append(svgElemento("circle", { cx: 302, cy: 108, r: 7, class: "inv-arbol" }));
    }
    ciudad.append(g);
  });
  svg.append(ciudad);
  return svg;
}

function crearInversiones(
  estado: AppState,
  acciones: AccionesVista,
): HTMLElement {
  const en = idiomaActual() === "en";
  const vista = obtenerInversiones(estado);
  const tarjeta = crearTarjeta("Estadio y ciudad deportiva");
  tarjeta.tarjeta.classList.add("inversiones");
  if (!vista) {
    return tarjeta.tarjeta;
  }
  const intro = document.createElement("p");
  intro.className = "jugador-extra";
  intro.textContent = en
    ? "Invest your transfer budget in multi-season works. Each finished level grows the stadium capacity or the training ground."
    : "Invierte el presupuesto de fichajes en obras de varias temporadas. Cada nivel terminado amplía el aforo del estadio o mejora la ciudad deportiva.";
  tarjeta.cuerpo.append(intro, crearIlustracionInversiones(vista, en));

  const pintarObra = (obra: ObraVista, etiqueta: string): HTMLElement => {
    const bloque = document.createElement("div");
    bloque.className = "inversion-bloque";
    bloque.dataset.tipo = obra.tipo;
    const titulo = document.createElement("h4");
    titulo.textContent = etiqueta;
    const nivel = document.createElement("p");
    nivel.className = "inv-nivel";
    nivel.textContent = en
      ? `Level ${obra.nivel}/${obra.maxNivel}`
      : `Nivel ${obra.nivel}/${obra.maxNivel}`;
    const efecto = document.createElement("p");
    efecto.className = "inv-efecto";
    efecto.textContent = obra.efecto;
    if (obra.tipo === "estadio") {
      const aforo = document.createElement("p");
      aforo.className = "inv-aforo";
      aforo.textContent = en
        ? `Capacity: ${obra.aforoActual.toLocaleString("es-ES")} → ${obra.aforoSiguiente.toLocaleString("es-ES")}`
        : `Aforo: ${obra.aforoActual.toLocaleString("es-ES")} → ${obra.aforoSiguiente.toLocaleString("es-ES")}`;
      bloque.append(titulo, nivel, aforo, efecto);
    } else {
      bloque.append(titulo, nivel, efecto);
    }

    const obraEnCurso = obra.temporadasRestantes > 0;
    if (obraEnCurso) {
      const curso = document.createElement("p");
      curso.className = "inv-obra";
      curso.textContent = en
        ? `Work in progress: level ${obra.nivelObjetivo} in ${obra.temporadasRestantes} season(s).`
        : `Obra en marcha: nivel ${obra.nivelObjetivo} en ${obra.temporadasRestantes} temporada(s).`;
      bloque.append(curso);
    }

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "boton-secundario inv-invertir";
    boton.dataset.tipo = obra.tipo;
    const maximo = obra.nivel >= obra.maxNivel;
    const sinDinero = !maximo && vista.presupuesto + 1e-9 < obra.costeSiguiente;
    if (maximo) {
      boton.textContent = en ? "Max level" : "Nivel máximo";
      boton.disabled = true;
    } else if (obraEnCurso) {
      boton.textContent = en ? "Work in progress" : "Obra en marcha";
      boton.disabled = true;
    } else {
      boton.textContent = `${en ? "Invest" : "Invertir"} (${millones(obra.costeSiguiente)})`;
      boton.disabled = sinDinero;
      boton.setAttribute("aria-label", `${boton.textContent} · ${etiqueta}`);
      boton.addEventListener("click", () => acciones.invertirObra(obra.tipo));
    }
    bloque.append(boton);
    if (sinDinero && !obraEnCurso) {
      const aviso = document.createElement("p");
      aviso.className = "staff-aviso";
      aviso.textContent = en ? "Not enough budget." : "Presupuesto insuficiente.";
      bloque.append(aviso);
    }
    return bloque;
  };

  const lista = document.createElement("div");
  lista.className = "inversiones-lista";
  lista.append(
    pintarObra(vista.estadio, en ? "Stadium" : "Estadio"),
    pintarObra(vista.ciudad, en ? "Training ground" : "Ciudad deportiva"),
  );
  tarjeta.cuerpo.append(lista);
  return tarjeta.tarjeta;
}
