import { loadTeams } from "../data";
import type { AccionesVista, AppState } from "../state";
import type { Player } from "../types";
import { escudoEquipo } from "../ui/escudo";
import { crearIlustracion } from "../ui/ilustraciones";
import { indicacionScroll } from "../ui/filaTabla";
import { crearTarjeta } from "../ui/tarjeta";
import { icono, iconoSvg } from "../ui/iconos";
import { IDIOMAS, cambiarIdioma, idiomaActual, t } from "../i18n";
import {
  MODELOS_IA,
  claveIA,
  guardarClaveIA,
  guardarModeloIA,
  modeloIA,
} from "../ai";
import {
  actualizarCabecera,
  clasificacion,
  millones,
  obtenerLigas,
  obtenerResumen,
} from "./helpers";

const CLAVE_RANKING = "laliga-simulator-reto-ranking";

export interface EntradaRanking {
  fecha: string;
  equipoNombre: string;
  seed: number;
  posicion: number;
  puntos: number;
}

export function leerRanking(): EntradaRanking[] {
  try {
    const crudo = window.localStorage.getItem(CLAVE_RANKING);
    if (!crudo) return [];
    const datos = JSON.parse(crudo) as unknown;
    return Array.isArray(datos) ? (datos as EntradaRanking[]) : [];
  } catch {
    return [];
  }
}

export function guardarResultadoReto(entrada: EntradaRanking): void {
  try {
    const ranking = leerRanking();
    ranking.push(entrada);
    ranking.sort((a, b) => b.puntos - a.puntos);
    window.localStorage.setItem(CLAVE_RANKING, JSON.stringify(ranking.slice(0, 50)));
  } catch {
    // Sin almacenamiento no se guarda el ranking.
  }
}

const CLAVE_RECORDS = "laliga-simulator-records-modos";

export interface RecordModo {
  mejorPosicion: number;
  mejorPuntos: number;
  objetivosCumplidos: number;
}

export function leerRecords(): Record<string, RecordModo> {
  try {
    const crudo = window.localStorage.getItem(CLAVE_RECORDS);
    const datos = crudo ? (JSON.parse(crudo) as unknown) : null;
    return typeof datos === "object" && datos !== null && !Array.isArray(datos)
      ? (datos as Record<string, RecordModo>)
      : {};
  } catch {
    return {};
  }
}

/** Guarda o mejora el récord de un modo (mejor posición, puntos y objetivos). */
export function guardarRecordModo(
  modo: string,
  posicion: number,
  puntos: number,
  cumplido: boolean | null,
): void {
  try {
    const records = leerRecords();
    const anterior = records[modo];
    records[modo] = {
      mejorPosicion: anterior
        ? Math.min(anterior.mejorPosicion, posicion)
        : posicion,
      mejorPuntos: anterior
        ? Math.max(anterior.mejorPuntos, puntos)
        : puntos,
      objetivosCumplidos:
        (anterior?.objetivosCumplidos ?? 0) + (cumplido === true ? 1 : 0),
    };
    window.localStorage.setItem(CLAVE_RECORDS, JSON.stringify(records));
  } catch {
    // Sin almacenamiento no se guarda el récord.
  }
}

export function fechaHoy(): string {
  const ahora = new Date();
  const y = ahora.getFullYear();
  const m = String(ahora.getMonth() + 1).padStart(2, "0");
  const d = String(ahora.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function seedDelDia(): number {
  return Number(fechaHoy().replaceAll("-", ""));
}

function pintarCompeticiones(contenedor: HTMLElement, estado: AppState): void {
  const tarjeta = crearTarjeta(t("mas.competiciones"));
  tarjeta.tarjeta.classList.add("competiciones");
  const season = estado.season;
  if (!season) {
    contenedor.append(tarjeta.tarjeta);
    return;
  }
  if (!season.copa) {
    const texto = document.createElement("p");
    texto.className = "estado-vacio";
    texto.textContent =
      "La Copa del Rey y las competiciones europeas se juegan al terminar la liga (jornada 38).";
    tarjeta.cuerpo.append(texto);
  } else {
    const campeon = document.createElement("p");
    campeon.innerHTML = `<strong>${season.copa.campeonNombre}</strong> es el campeón de la Copa del Rey. Subcampeón: ${season.copa.subcampeonNombre}.`;
    tarjeta.cuerpo.append(campeon);
    for (const ronda of season.copa.rondas) {
      const titulo = document.createElement("h3");
      titulo.textContent = ronda.nombre;
      tarjeta.cuerpo.append(titulo);
      const lista = document.createElement("ul");
      lista.className = "fixture-list";
      for (const e of ronda.eliminatorias) {
        const fila = document.createElement("li");
        fila.className = "fixture-row";
        if (
          e.localId === estado.equipoId ||
          e.visitanteId === estado.equipoId
        ) {
          fila.classList.add("mi-equipo");
        }
        fila.textContent = `${e.localNombre} ${e.golesLocal} - ${e.golesVisitante} ${e.visitanteNombre}${e.penaltis ? " (pen.)" : ""}`;
        lista.append(fila);
      }
      tarjeta.cuerpo.append(lista);
    }
  }
  if (season.continental) {
    const titulo = document.createElement("h3");
    titulo.textContent = season.continental.competicion;
    tarjeta.cuerpo.append(titulo);
    const lista = document.createElement("ul");
    lista.className = "lista-noticias";
    for (const r of season.continental.rondas) {
      const item = document.createElement("li");
      item.textContent = r;
      lista.append(item);
    }
    tarjeta.cuerpo.append(lista);
    const rivales = season.continental.rivales ?? [];
    if (rivales.length > 0) {
      const subtitulo = document.createElement("h4");
      subtitulo.textContent = "Rivales de otras ligas (datos estimados)";
      const listaRivales = document.createElement("ul");
      listaRivales.className = "continental-rivales";
      for (const rival of rivales) {
        const item = document.createElement("li");
        item.className = "continental-rival";
        item.dataset.liga = rival.liga;
        item.textContent =
          `${rival.ronda}: ${rival.nombre} (${rival.liga} · nivel ${rival.nivel}${rival.estimado ? " · estimado" : ""})`;
        listaRivales.append(item);
      }
      tarjeta.cuerpo.append(subtitulo, listaRivales);
    }
    const premio = document.createElement("p");
    premio.textContent = `Premio europeo: ${millones(season.continental.premio)}.`;
    tarjeta.cuerpo.append(premio);
  }
  contenedor.append(tarjeta.tarjeta);
}

const ETIQUETAS_LOGRO: Record<string, string> = {
  "primer-titulo": "Campeón de LaLiga",
  champions: "Clasificado para la Champions",
  "temporada-90": "Temporada de 90 o más puntos",
  veterano: "Tres temporadas al frente del club",
  copa: "Campeón de la Copa del Rey",
  europa: "Campeón de Europa",
};

function pintarPalmares(contenedor: HTMLElement, estado: AppState): void {
  const tarjeta = crearTarjeta(t("mas.palmares"));
  const season = estado.season;
  const palmares = season?.palmares ?? [];
  const logros = season?.logros ?? [];
  const historial = season?.historial ?? [];

  const tituloTrofeos = document.createElement("h3");
  tituloTrofeos.textContent = "Sala de trofeos";
  tarjeta.cuerpo.append(tituloTrofeos);
  if (palmares.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "Aún no has ganado títulos. La primera copa está por llegar.";
    tarjeta.cuerpo.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "lista-noticias";
    for (const titulo of palmares) {
      const item = document.createElement("li");
      item.className = "item-icono";
      item.innerHTML = `${iconoSvg("trofeo")}<span></span>`;
      (item.querySelector("span") as HTMLElement).textContent = titulo;
      lista.append(item);
    }
    tarjeta.cuerpo.append(lista);
  }

  const tituloLogros = document.createElement("h3");
  tituloLogros.textContent = "Logros";
  tarjeta.cuerpo.append(tituloLogros);
  const listaLogros = document.createElement("ul");
  listaLogros.className = "lista-noticias";
  for (const [id, etiqueta] of Object.entries(ETIQUETAS_LOGRO)) {
    const item = document.createElement("li");
    item.className = "item-icono";
    const conseguido = logros.includes(id);
    item.append(icono(conseguido ? "check" : "pendiente"));
    const textoLogro = document.createElement("span");
    textoLogro.textContent = etiqueta;
    item.append(textoLogro);
    listaLogros.append(item);
  }
  tarjeta.cuerpo.append(listaLogros);

  if (historial.length > 0) {
    const tituloRecords = document.createElement("h3");
    tituloRecords.textContent = "Récords históricos";
    tarjeta.cuerpo.append(tituloRecords);
    const mejorPosicion = Math.min(...historial.map((h) => h.posicion));
    const mejorPuntuacion = Math.max(...historial.map((h) => h.puntos));
    const reseña = document.createElement("p");
    reseña.textContent =
      `Temporadas completadas: ${historial.length} · Mejor posición: ${mejorPosicion}.º · ` +
      `Máximo de puntos: ${mejorPuntuacion}.`;
    tarjeta.cuerpo.append(reseña);
  }
  contenedor.append(tarjeta.tarjeta);
}

function pintarComparador(contenedor: HTMLElement, estado: AppState): void {
  const tarjeta = crearTarjeta(t("mas.comparador"));
  const equipos = estado.season?.equipos ?? loadTeams();
  const jugadores: Array<{ id: string; etiqueta: string; jugador: Player }> = [];
  for (const equipo of equipos) {
    for (const jugador of equipo.jugadores) {
      jugadores.push({
        id: jugador.id,
        etiqueta: `${jugador.nombre} · ${equipo.nombreCorto} (${jugador.posicion} ${jugador.valoracionGeneral})`,
        jugador,
      });
    }
  }
  jugadores.sort((a, b) => b.jugador.valoracionGeneral - a.jugador.valoracionGeneral);

  const controles = document.createElement("div");
  controles.className = "filtros-mercado";
  const crearSelect = (id: string, etiqueta: string, indice: number) => {
    const label = document.createElement("label");
    label.htmlFor = id;
    label.textContent = etiqueta;
    const select = document.createElement("select");
    select.id = id;
    for (const j of jugadores) {
      const opcion = document.createElement("option");
      opcion.value = j.id;
      opcion.textContent = j.etiqueta;
      select.append(opcion);
    }
    select.selectedIndex = Math.min(indice, jugadores.length - 1);
    label.append(select);
    return select;
  };
  const selectA = crearSelect("comparar-a", "Jugador A", 0);
  const selectB = crearSelect("comparar-b", "Jugador B", 1);
  controles.append(selectA.parentElement!, selectB.parentElement!);
  tarjeta.cuerpo.append(controles);

  const resultado = document.createElement("div");
  tarjeta.cuerpo.append(resultado);

  const pintar = () => {
    resultado.replaceChildren();
    const a = jugadores.find((j) => j.id === selectA.value);
    const b = jugadores.find((j) => j.id === selectB.value);
    if (!a || !b) return;
    const filas: Array<[string, number, number]> = [
      ["Valoración", a.jugador.valoracionGeneral, b.jugador.valoracionGeneral],
      ["Ritmo", a.jugador.ritmo, b.jugador.ritmo],
      ["Tiro", a.jugador.tiro, b.jugador.tiro],
      ["Pase", a.jugador.pase, b.jugador.pase],
      ["Regate", a.jugador.regate, b.jugador.regate],
      ["Defensa", a.jugador.defensa, b.jugador.defensa],
      ["Físico", a.jugador.fisico, b.jugador.fisico],
      ["Edad", a.jugador.edad, b.jugador.edad],
      ["Valor de mercado", a.jugador.valorMercado, b.jugador.valorMercado],
    ];
    const tabla = document.createElement("table");
    const thead = document.createElement("thead");
    thead.innerHTML = `<tr><th>Atributo</th><th>${a.jugador.nombre}</th><th>${b.jugador.nombre}</th></tr>`;
    const tbody = document.createElement("tbody");
    for (const [etiqueta, va, vb] of filas) {
      const tr = document.createElement("tr");
      const mejorA = va >= vb ? "·" : "";
      const mejorB = vb >= va ? "·" : "";
      tr.innerHTML = `<td>${etiqueta}</td><td>${va} ${mejorA}</td><td>${vb} ${mejorB}</td>`;
      tbody.append(tr);
    }
    tabla.append(thead, tbody);
    const envoltorio = document.createElement("div");
    envoltorio.className = "tabla-container comparador-tabla";
    envoltorio.tabIndex = 0;
    envoltorio.setAttribute("role", "region");
    envoltorio.setAttribute("aria-label", "Comparador de jugadores");
    envoltorio.append(tabla);
    resultado.append(indicacionScroll("Desliza para ver toda la comparación"), envoltorio);
  };
  selectA.addEventListener("change", pintar);
  selectB.addEventListener("change", pintar);
  pintar();
  contenedor.append(tarjeta.tarjeta);
}

function pintarReto(contenedor: HTMLElement, estado: AppState, acciones: AccionesVista): void {
  const tarjeta = crearTarjeta(t("mas.reto"));
  const hoy = fechaHoy();
  const seed = seedDelDia();
  const texto = document.createElement("p");
  texto.textContent =
    `Reto de hoy (${hoy}): todos juegan con la semilla fija ${seed}. ` +
    "Elige tu equipo y compárate con otros jugadores en este navegador.";
  tarjeta.cuerpo.append(texto);

  const controles = document.createElement("div");
  controles.className = "controles";
  const select = document.createElement("select");
  select.id = "reto-equipo";
  select.className = "selector-idioma";
  select.setAttribute("aria-label", "Equipo para el reto diario");
  for (const equipo of estado.season?.equipos ?? loadTeams()) {
    const opcion = document.createElement("option");
    opcion.value = equipo.id;
    opcion.textContent = equipo.nombre;
    if (equipo.id === estado.equipoId) opcion.selected = true;
    select.append(opcion);
  }
  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "boton-principal";
  boton.textContent = "Empezar reto diario";
  boton.disabled = estado.ocupado;
  boton.addEventListener("click", () =>
    acciones.empezarRetoDiario(select.value, seed),
  );
  controles.append(select, boton);
  tarjeta.cuerpo.append(controles);

  // Enlace compartible del reto (Bloque G): quien lo abre empieza con la
  // misma semilla y equipo.
  const filaEnlace = document.createElement("div");
  filaEnlace.className = "controles";
  const botonEnlace = document.createElement("button");
  botonEnlace.type = "button";
  botonEnlace.className = "boton-secundario";
  botonEnlace.textContent = t("g.copiarEnlace");
  botonEnlace.addEventListener("click", () => {
    const enlace = `${window.location.origin}${import.meta.env.BASE_URL}?reto=diario&equipo=${encodeURIComponent(select.value)}&semilla=${seed}`;
    void navigator.clipboard
      ?.writeText(enlace)
      .then(() => {
        botonEnlace.textContent = t("g.enlaceCopiado");
      })
      .catch(() => {
        botonEnlace.textContent = enlace;
      });
  });
  filaEnlace.append(botonEnlace);
  tarjeta.cuerpo.append(filaEnlace);

  // Récords por modo (Bloque G).
  const tituloRecords = document.createElement("h3");
  tituloRecords.textContent = t("g.recordsTitulo");
  tarjeta.cuerpo.append(tituloRecords);
  const records = leerRecords();
  const modosConRecord = Object.keys(records);
  if (modosConRecord.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = t("g.sinRecords");
    vacio.insertBefore(crearIlustracion("vacia"), vacio.firstChild);
    tarjeta.cuerpo.append(vacio);
  } else {
    const listaRecords = document.createElement("ul");
    listaRecords.className = "lista-noticias";
    for (const modo of modosConRecord) {
      const r = records[modo];
      const item = document.createElement("li");
      item.textContent = `${modo}: mejor ${r.mejorPosicion}.º · ${r.mejorPuntos} pts · objetivos ${r.objetivosCumplidos}`;
      listaRecords.append(item);
    }
    tarjeta.cuerpo.append(listaRecords);
  }

  const tituloRanking = document.createElement("h3");
  tituloRanking.textContent = "Ranking local";
  tarjeta.cuerpo.append(tituloRanking);
  const ranking = leerRanking().filter((r) => r.fecha === hoy);
  if (ranking.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "Aún no hay resultados del reto de hoy.";
    tarjeta.cuerpo.append(vacio);
  } else {
    const lista = document.createElement("ul");
    lista.className = "lista-noticias";
    ranking.forEach((r, i) => {
      const item = document.createElement("li");
      item.textContent = `${i + 1}. ${r.equipoNombre} · ${r.posicion}.º · ${r.puntos} pts`;
      lista.append(item);
    });
    tarjeta.cuerpo.append(lista);
  }
  contenedor.append(tarjeta.tarjeta);
}

function pintarAjustes(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  const tarjeta = crearTarjeta(t("mas.ajustes"));
  const idiomaLabel = document.createElement("label");
  idiomaLabel.htmlFor = "ajuste-idioma";
  idiomaLabel.textContent = "Idioma";
  const selectIdioma = document.createElement("select");
  selectIdioma.id = "ajuste-idioma";
  selectIdioma.className = "selector-idioma";
  for (const idioma of IDIOMAS) {
    const opcion = document.createElement("option");
    opcion.value = idioma.id;
    opcion.textContent = idioma.etiqueta;
    if (idioma.id === idiomaActual()) opcion.selected = true;
    selectIdioma.append(opcion);
  }
  selectIdioma.addEventListener("change", () => {
    cambiarIdioma(selectIdioma.value as "es" | "en");
    acciones.cambiarIdiomaApp(selectIdioma.value as "es" | "en");
  });
  idiomaLabel.append(selectIdioma);
  tarjeta.cuerpo.append(idiomaLabel);

  // Bloque G P5: dificultad ajustable en mitad de la partida.
  if (estado.season) {
    const difLabel = document.createElement("label");
    difLabel.textContent = `${t("g.dificultadAjuste")} `;
    const selectDificultad = document.createElement("select");
    selectDificultad.id = "ajuste-dificultad";
    selectDificultad.className = "selector-idioma";
    for (const [valor, clave] of [
      ["facil", "g.difFacil"],
      ["normal", "g.difNormal"],
      ["dificil", "g.difDificil"],
      ["leyenda", "g.difLeyenda"],
    ] as Array<[string, string]>) {
      const op = document.createElement("option");
      op.value = valor;
      op.textContent = t(clave);
      op.selected = (estado.season.dificultad ?? "normal") === valor;
      selectDificultad.append(op);
    }
    selectDificultad.addEventListener("change", () =>
      acciones.fijarDificultad(selectDificultad.value),
    );
    difLabel.append(selectDificultad);
    tarjeta.cuerpo.append(difLabel);
  }

  // Bloque G P6: personalización guardada en este navegador.
  const guardarPref = (clave: string, valor: string) => {
    try {
      window.localStorage.setItem(clave, valor);
    } catch {
      // Sin almacenamiento: la preferencia dura solo la visita.
    }
  };
  const leerPref = (clave: string, defecto: string): string => {
    try {
      return window.localStorage.getItem(clave) ?? defecto;
    } catch {
      return defecto;
    }
  };

  const tituloPersonal = document.createElement("h3");
  tituloPersonal.textContent = "Personalización";
  tarjeta.cuerpo.append(tituloPersonal);

  const crearSelectPref = (
    etiqueta: string,
    id: string,
    opciones: Array<[string, string]>,
    actual: string,
    aplicar: (valor: string) => void,
  ) => {
    const label = document.createElement("label");
    label.textContent = `${etiqueta} `;
    const select = document.createElement("select");
    select.id = id;
    select.className = "selector-idioma";
    for (const [valor, texto] of opciones) {
      const op = document.createElement("option");
      op.value = valor;
      op.textContent = texto;
      op.selected = valor === actual;
      select.append(op);
    }
    select.addEventListener("change", () => aplicar(select.value));
    label.append(select);
    tarjeta.cuerpo.append(label);
  };

  crearSelectPref(
    "Color de acento",
    "pref-acento",
    [
      ["auto", "Automático (del club)"],
      ["#1b7a4b", "Verde"],
      ["#2563eb", "Azul"],
      ["#b45309", "Ámbar"],
      ["#b91c1c", "Rojo"],
    ],
    leerPref("laliga-sim-acento", "auto"),
    (valor) => {
      guardarPref("laliga-sim-acento", valor);
      acciones.navegar(estado.vista);
    },
  );
  crearSelectPref(
    "Densidad",
    "pref-densidad",
    [
      ["comoda", "Cómoda"],
      ["compacta", "Compacta"],
    ],
    leerPref("laliga-sim-densidad", "comoda"),
    (valor) => {
      guardarPref("laliga-sim-densidad", valor);
      document.documentElement.dataset.densidad =
        valor === "compacta" ? "compacta" : "";
    },
  );
  crearSelectPref(
    "Tamaño del texto",
    "pref-texto",
    [
      ["normal", "Normal"],
      ["grande", "Grande"],
    ],
    leerPref("laliga-sim-texto", "normal"),
    (valor) => {
      guardarPref("laliga-sim-texto", valor);
      document.documentElement.dataset.texto = valor === "grande" ? "grande" : "";
    },
  );

  const crearCheckPref = (
    etiqueta: string,
    id: string,
    clave: string,
    aplicar: (activo: boolean) => void,
  ) => {
    const label = document.createElement("label");
    label.className = "pref-check";
    const check = document.createElement("input");
    check.type = "checkbox";
    check.id = id;
    check.checked = leerPref(clave, "0") === "1";
    check.addEventListener("change", () => {
      guardarPref(clave, check.checked ? "1" : "0");
      aplicar(check.checked);
    });
    label.append(check, document.createTextNode(` ${etiqueta}`));
    tarjeta.cuerpo.append(label);
  };
  crearCheckPref("Alto contraste", "pref-contraste", "laliga-sim-contraste", (activo) => {
    document.documentElement.dataset.contraste = activo ? "alto" : "";
  });
  crearCheckPref("Responder con vibración en los botones principales", "pref-haptica", "laliga-sim-haptica", () => {
    // Se lee en cada pulsación desde main.ts.
  });

  const tituloAtajos = document.createElement("h3");
  tituloAtajos.textContent = "Atajos de teclado";
  const textoAtajos = document.createElement("p");
  textoAtajos.className = "jugador-extra";
  textoAtajos.textContent =
    "Ctrl+K o /: buscar. 1-7: cambiar de pantalla. S: simular jornada. En el móvil, desliza de lado a lado sobre el contenido para cambiar de pantalla.";
  tarjeta.cuerpo.append(tituloAtajos, textoAtajos);

  const tituloIA = document.createElement("h3");
  tituloIA.textContent = "Asistente IA (opcional)";
  tarjeta.cuerpo.append(tituloIA);
  const aviso = document.createElement("p");
  aviso.className = "jugador-extra";
  aviso.textContent =
    "Sin clave se usan crónicas locales con plantillas. Si pegas tu propia clave de API, se guarda solo en este navegador y se usa para generar crónicas. Nunca se incluye en el código ni se envía a nuestros servidores.";
  tarjeta.cuerpo.append(aviso);

  const labelClave = document.createElement("label");
  labelClave.htmlFor = "ajuste-ia-clave";
  labelClave.textContent = "Clave de API (solo en tu navegador)";
  const entradaClave = document.createElement("input");
  entradaClave.id = "ajuste-ia-clave";
  entradaClave.type = "password";
  entradaClave.autocomplete = "off";
  entradaClave.value = claveIA();
  entradaClave.placeholder = "sk-…";
  labelClave.append(entradaClave);

  const labelModelo = document.createElement("label");
  labelModelo.htmlFor = "ajuste-ia-modelo";
  labelModelo.textContent = "Modelo";
  const selectModelo = document.createElement("select");
  selectModelo.id = "ajuste-ia-modelo";
  selectModelo.className = "selector-idioma";
  for (const modelo of MODELOS_IA) {
    const opcion = document.createElement("option");
    opcion.value = modelo.id;
    opcion.textContent = modelo.etiqueta;
    if (modelo.id === modeloIA()) opcion.selected = true;
    selectModelo.append(opcion);
  }
  labelModelo.append(selectModelo);

  const guardar = document.createElement("button");
  guardar.type = "button";
  guardar.className = "boton-secundario";
  guardar.textContent = "Guardar ajustes de IA";
  const estadoGuardado = document.createElement("p");
  estadoGuardado.className = "estado-vacio";
  estadoGuardado.setAttribute("role", "status");
  guardar.addEventListener("click", () => {
    guardarClaveIA(entradaClave.value);
    guardarModeloIA(selectModelo.value);
    estadoGuardado.textContent =
      entradaClave.value.trim() === ""
        ? "Clave borrada. Se usarán las crónicas locales."
        : "Clave guardada solo en este navegador.";
  });

  const controles = document.createElement("div");
  controles.className = "filtros-mercado";
  controles.append(labelClave, labelModelo);
  tarjeta.cuerpo.append(controles, guardar, estadoGuardado);
  contenedor.append(tarjeta.tarjeta);
}

/** Bloque G P5: rankings de goleadores, asistentes y porteros. */
function pintarRankings(contenedor: HTMLElement, estado: AppState): void {
  const season = estado.season;
  if (!season) return;
  const tarjeta = crearTarjeta(t("g.rankings"));
  const goles = new Map<string, { nombre: string; equipo: string; total: number }>();
  const asistencias = new Map<string, { nombre: string; equipo: string; total: number }>();
  const porterias = new Map<string, number>();
  for (const r of season.resultados) {
    if (r.resultado.golesVisitante === 0) {
      porterias.set(r.localId, (porterias.get(r.localId) ?? 0) + 1);
    }
    if (r.resultado.golesLocal === 0) {
      porterias.set(r.visitanteId, (porterias.get(r.visitanteId) ?? 0) + 1);
    }
    for (const e of r.resultado.eventos) {
      const g = goles.get(`${e.equipo}:${e.jugador}`) ?? {
        nombre: e.jugador,
        equipo: e.equipo,
        total: 0,
      };
      g.total += 1;
      goles.set(`${e.equipo}:${e.jugador}`, g);
      if (e.asistente) {
        const a = asistencias.get(`${e.equipo}:${e.asistente}`) ?? {
          nombre: e.asistente,
          equipo: e.equipo,
          total: 0,
        };
        a.total += 1;
        asistencias.set(`${e.equipo}:${e.asistente}`, a);
      }
    }
  }
  const listaRanking = (
    tituloKey: string,
    filas: Array<{ texto: string }>,
  ) => {
    const h = document.createElement("h4");
    h.textContent = t(tituloKey);
    tarjeta.cuerpo.append(h);
    if (filas.length === 0) {
      const p = document.createElement("p");
      p.className = "estado-vacio";
      p.textContent = "Sin datos todavía.";
      tarjeta.cuerpo.append(p);
      return;
    }
    const ul = document.createElement("ul");
    ul.className = "lista-noticias ranking-lista";
    for (const fila of filas.slice(0, 10)) {
      const li = document.createElement("li");
      li.textContent = fila.texto;
      ul.append(li);
    }
    tarjeta.cuerpo.append(ul);
  };
  const orden = (
    mapa: Map<string, { nombre: string; equipo: string; total: number }>,
  ) =>
    [...mapa.values()]
      .sort((a, b) => b.total - a.total)
      .map((f) => ({ texto: `${f.nombre} (${f.equipo}) · ${f.total}` }));
  listaRanking("g.goleadores", orden(goles));
  listaRanking("g.asistentes", orden(asistencias));
  const porteros = [...porterias.entries()]
    .map(([equipoId, total]) => {
      const equipo = season.equipos.find((e) => e.id === equipoId);
      const portero = equipo?.jugadores
        .filter((j) => j.posicion === "POR")
        .sort((a, b) => b.valoracionGeneral - a.valoracionGeneral)[0];
      return {
        total,
        texto: `${portero?.nombre ?? equipoId} (${equipo?.nombreCorto ?? equipoId}) · ${total}`,
      };
    })
    .sort((a, b) => b.total - a.total)
    .map((f) => ({ texto: f.texto }));
  listaRanking("g.porteros", porteros);
  contenedor.append(tarjeta.tarjeta);
}

/** Bloque G P5: comparador de dos equipos. */
function pintarComparadorEquipos(
  contenedor: HTMLElement,
  estado: AppState,
): void {
  const season = estado.season;
  if (!season) return;
  const tarjeta = crearTarjeta(t("g.comparadorEquipos"));
  const controles = document.createElement("div");
  controles.className = "controles comparador-equipos-controles";
  const crearSelect = (id: string, defecto: string): HTMLSelectElement => {
    const select = document.createElement("select");
    select.id = id;
    select.className = "selector-idioma";
    select.setAttribute(
      "aria-label",
      id.includes("-a") ? "Primer equipo" : "Segundo equipo",
    );
    for (const equipo of season.equipos) {
      const op = document.createElement("option");
      op.value = equipo.id;
      op.textContent = equipo.nombre;
      if (equipo.id === defecto) op.selected = true;
      select.append(op);
    }
    return select;
  };
  const selectA = crearSelect("comp-equipo-a", estado.equipoId);
  const selectB = crearSelect(
    "comp-equipo-b",
    season.equipos.find((e) => e.id !== estado.equipoId)?.id ?? estado.equipoId,
  );
  controles.append(selectA, selectB);
  tarjeta.cuerpo.append(controles);
  const resultado = document.createElement("div");
  tarjeta.cuerpo.append(resultado);

  const pintar = () => {
    resultado.replaceChildren();
    const tabla = clasificacion(estado);
    const datosDe = (id: string) => {
      const equipo = season.equipos.find((e) => e.id === id);
      const fila = tabla.find((f) => f.equipoId === id);
      const media = equipo?.jugadores.length
        ? Math.round(
            equipo.jugadores.reduce((s, j) => s + j.valoracionGeneral, 0) /
              equipo.jugadores.length,
          )
        : 0;
      const valorPlantilla =
        equipo?.jugadores.reduce((s, j) => s + j.valorMercado, 0) ?? 0;
      return [
        ["Puesto", fila ? `${fila.posicion}.º (${fila.puntos} pts)` : "—"],
        ["Presupuesto", equipo ? millones(equipo.presupuestoFichajes) : "—"],
        ["Nivel", String(equipo?.nivelGeneral ?? "—")],
        ["Media de valoración", String(media)],
        ["Valor de la plantilla", millones(valorPlantilla)],
        [
          "Goles",
          fila ? `${fila.golesFavor} a favor · ${fila.golesContra} en contra` : "—",
        ],
      ] as Array<[string, string]>;
    };
    const a = season.equipos.find((e) => e.id === selectA.value);
    const b = season.equipos.find((e) => e.id === selectB.value);
    const datosA = datosDe(selectA.value);
    const datosB = datosDe(selectB.value);
    const tablaEl = document.createElement("table");
    tablaEl.innerHTML = `<thead><tr><th>Atributo</th><th>${a?.nombreCorto ?? ""}</th><th>${b?.nombreCorto ?? ""}</th></tr></thead>`;
    const tbody = document.createElement("tbody");
    datosA.forEach(([etiqueta], i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `<td>${etiqueta}</td><td>${datosA[i][1]}</td><td>${datosB[i][1]}</td>`;
      tbody.append(tr);
    });
    tablaEl.append(tbody);
    const envoltorio = document.createElement("div");
    envoltorio.className = "tabla-container comparador-tabla";
    envoltorio.tabIndex = 0;
    envoltorio.setAttribute("role", "region");
    envoltorio.setAttribute("aria-label", t("g.comparadorEquipos"));
    envoltorio.append(tablaEl);
    resultado.append(indicacionScroll("Desliza para ver toda la comparación"), envoltorio);
  };
  selectA.addEventListener("change", pintar);
  selectB.addEventListener("change", pintar);
  pintar();
  contenedor.append(tarjeta.tarjeta);
}

interface NotificacionVista {
  id: string;
  tipo: "noticias" | "ofertas" | "avisos";
  texto: string;
}

/** Bloque G P5: bandeja central de notificaciones con filtros. */
function pintarNotificaciones(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  const season = estado.season;
  if (!season) return;
  const tarjeta = crearTarjeta(t("g.notificaciones"));
  const leidas = new Set(season.notificacionesLeidas ?? []);
  const todas: NotificacionVista[] = [
    ...(season.noticias ?? []).map((n) => ({
      id: `noticia-${n.id}`,
      tipo: "noticias" as const,
      texto: n.titulo,
    })),
    ...(season.ofertas ?? []).map((o) => ({
      id: `oferta-${o.id}`,
      tipo: "ofertas" as const,
      texto: `${o.jugadorNombre} (${millones(o.precio)})`,
    })),
    ...(season.prensa
      ? [{ id: "prensa", tipo: "avisos" as const, texto: "Rueda de prensa pendiente" }]
      : []),
    ...(season.decisionPendiente
      ? [{ id: "decision", tipo: "avisos" as const, texto: "Decisión pendiente" }]
      : []),
    ...(season.despido
      ? [{ id: "despido", tipo: "avisos" as const, texto: "Despido de la directiva" }]
      : []),
    ...(season.lesiones ?? []).map((l) => ({
      id: `lesion-${l.jugadorId}`,
      tipo: "avisos" as const,
      texto: `${l.jugadorNombre}: ${l.tipo}`,
    })),
  ];
  const sinLeer = todas.filter((n) => !leidas.has(n.id)).length;

  const controles = document.createElement("div");
  controles.className = "controles";
  const labelFiltro = document.createElement("label");
  labelFiltro.textContent = "";
  const selectFiltro = document.createElement("select");
  selectFiltro.id = "filtro-notificaciones";
  selectFiltro.className = "selector-idioma";
  selectFiltro.setAttribute("aria-label", t("g.notificaciones"));
  for (const [valor, clave] of [
    ["todas", "g.notifTodas"],
    ["noticias", "g.notifNoticias"],
    ["ofertas", "g.notifOfertas"],
    ["avisos", "g.notifAvisos"],
  ] as Array<[string, string]>) {
    const op = document.createElement("option");
    op.value = valor;
    op.textContent =
      valor === "todas" ? `${t(clave)} (${sinLeer})` : t(clave);
    selectFiltro.append(op);
  }
  labelFiltro.append(selectFiltro);
  const btnTodas = document.createElement("button");
  btnTodas.type = "button";
  btnTodas.className = "boton-secundario";
  btnTodas.textContent = t("g.marcarTodas");
  controles.append(labelFiltro, btnTodas);
  tarjeta.cuerpo.append(controles);

  const lista = document.createElement("ul");
  lista.className = "lista-noticias notificaciones-lista";
  tarjeta.cuerpo.append(lista);

  const pintarLista = () => {
    lista.replaceChildren();
    const filtro = selectFiltro.value;
    const visibles = todas.filter(
      (n) => filtro === "todas" || n.tipo === filtro,
    );
    if (visibles.length === 0) {
      const li = document.createElement("li");
      li.className = "estado-vacio";
      li.textContent = t("g.sinNotificaciones");
      li.insertBefore(crearIlustracion("vacia"), li.firstChild);
      lista.append(li);
      return;
    }
    for (const n of visibles) {
      const li = document.createElement("li");
      li.className = leidas.has(n.id) ? "notificacion-leida" : "notificacion-nueva";
      const texto = document.createElement("span");
      texto.textContent = n.texto;
      li.append(texto);
      if (!leidas.has(n.id)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "boton-secundario";
        btn.textContent = t("g.marcarLeida");
        btn.addEventListener("click", () =>
          acciones.marcarNotificacionLeida(n.id),
        );
        li.append(btn);
      }
      lista.append(li);
    }
  };
  selectFiltro.addEventListener("change", pintarLista);
  btnTodas.addEventListener("click", () => {
    const filtro = selectFiltro.value;
    acciones.marcarNotificacionesLeidas(
      todas
        .filter((n) => filtro === "todas" || n.tipo === filtro)
        .map((n) => n.id),
    );
  });
  pintarLista();
  contenedor.append(tarjeta.tarjeta);
}

export function pintarMas(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = t("mas.titulo");
  contenedor.append(titulo);

  if (estado.season) {
    const resumen = obtenerResumen(estado);
    if (resumen) {
      const cabecera = document.createElement("p");
      cabecera.className = "subtitulo";
      cabecera.textContent =
        `Temporada ${estado.season.temporadaNumero ?? 1} · Objetivo: ${resumen.objetivo}` +
        (resumen.objetivoCumplido ? " (cumplido)" : " (en juego)");
      contenedor.append(cabecera);
    }
  }

  function pintarOtrasLigas(): void {
    if (!estado.season) {
      return;
    }
    const vista = obtenerLigas(estado);
    if (!vista) {
      return;
    }
    const tarjeta = crearTarjeta("Otras ligas (datos estimados)");
    tarjeta.tarjeta.classList.add("otras-ligas");
    const intro = document.createElement("p");
    intro.className = "jugador-extra";
    intro.textContent =
      "Rivales de las competiciones europeas: Premier League, Serie A, Bundesliga y Ligue 1. Los clubes y sus niveles son estimados, sin fuente verificada.";
    tarjeta.cuerpo.append(intro);
    const nota = document.createElement("p");
    nota.className = "nota-estimado";
    nota.textContent = vista.nota;
    tarjeta.cuerpo.append(nota);
    const contenedorLigas = document.createElement("div");
    contenedorLigas.className = "ligas-lista";
    for (const liga of vista.ligas) {
      const fila = document.createElement("div");
      fila.className = "liga-row";
      fila.dataset.ligaId = liga.id;
      const titulo = document.createElement("h4");
      titulo.textContent = `${liga.nombre} (${liga.pais})`;
      const equipos = document.createElement("p");
      equipos.className = "liga-equipos";
      equipos.textContent = liga.equipos
        .map((e) => `${e.nombre} ${e.nivel}`)
        .join(" · ");
      const sello = document.createElement("span");
      sello.className = "liga-estimado";
      sello.textContent = liga.estimado ? "Estimado · 8 clubes" : "";
      fila.append(titulo, equipos, sello);
      contenedorLigas.append(fila);
    }
    tarjeta.cuerpo.append(contenedorLigas);
    contenedor.append(tarjeta.tarjeta);
  }

  if (estado.season) {
    const tarjetaCarrera = crearTarjeta("Carrera y directiva");
    const textoCarrera = document.createElement("p");
    textoCarrera.textContent =
      "Objetivos de la directiva, confianza, vestuario, rueda de prensa y salón de la fama.";
    const botonCarrera = document.createElement("button");
    botonCarrera.type = "button";
    botonCarrera.className = "boton-principal";
    botonCarrera.textContent = "Abrir carrera y directiva";
    botonCarrera.addEventListener("click", () => acciones.navegar("carrera"));
    tarjetaCarrera.cuerpo.append(textoCarrera, botonCarrera);
    contenedor.append(tarjetaCarrera.tarjeta);
    pintarCompeticiones(contenedor, estado);
    pintarOtrasLigas();
    pintarPalmares(contenedor, estado);
    pintarComparador(contenedor, estado);
    pintarRankings(contenedor, estado);
    pintarComparadorEquipos(contenedor, estado);
    pintarNotificaciones(contenedor, estado, acciones);
  }
  pintarReto(contenedor, estado, acciones);
  pintarAjustes(contenedor, estado, acciones);

  if (estado.season) {
    const tarjeta = crearTarjeta(t("mas.noticias"));
    const noticias = estado.season.noticias ?? [];
    if (noticias.length === 0) {
      const vacio = document.createElement("p");
      vacio.className = "estado-vacio";
      vacio.textContent = "Sin noticias todavía.";
      tarjeta.cuerpo.append(vacio);
    } else {
      const lista = document.createElement("ul");
      lista.className = "lista-noticias";
      for (const noticia of noticias.slice(0, 12)) {
        const item = document.createElement("li");
        item.innerHTML = `<strong>${noticia.titulo}</strong>${noticia.texto} <small>(J${noticia.jornada})</small>`;
        lista.append(item);
      }
      tarjeta.cuerpo.append(lista);
    }
    contenedor.append(tarjeta.tarjeta);
  }
}
