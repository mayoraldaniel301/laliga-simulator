import { loadTeams } from "../data";
import { EQUIPOS_SEGUNDA } from "../data/segunda";
import type { AccionesVista, AppState } from "../state";
import { hayPartidaGuardada, listarPartidasGuardadas } from "../storage";
import type { Team } from "../types";
import { escudoEquipo } from "../ui/escudo";
import { crearIlustracion } from "../ui/ilustraciones";
import { actualizarCabecera } from "./helpers";
import { IDIOMAS, idiomaActual, t } from "../i18n";
import { seedDelDia } from "./mas";

const CLAVE_TUTORIAL = "laliga-simulator-tutorial-visto";
const NACIONALIDADES = [
  "ESP", "ARG", "MEX", "BRA", "URU", "COL", "CHI", "PER", "FRA", "ENG",
  "GER", "ITA", "POR", "NED", "BEL", "USA", "MAR", "JPN", "KOR",
];

function semillaDelCampo(entrada: HTMLInputElement): number {
  const valor = Number(entrada.value);
  return Number.isFinite(valor) && valor > 0 ? Math.trunc(valor) >>> 0 : 0;
}

function estrellasDe(nivel: number): string {
  if (nivel >= 87) return "★★★★★";
  if (nivel >= 83) return "★★★★☆";
  if (nivel >= 79) return "★★★☆☆";
  if (nivel >= 75) return "★★☆☆☆";
  return "★☆☆☆☆";
}

function objetivoPorNivel(nivel: number): string {
  if (nivel >= 85) return "Pelear por el título";
  if (nivel >= 80) return "Entrar en Europa";
  if (nivel >= 75) return "Terminar en la mitad alta";
  if (nivel >= 70) return "Salvar la categoría con margen";
  return "Evitar el descenso";
}

function boton(texto: string, clase: string): HTMLButtonElement {
  const b = document.createElement("button");
  b.type = "button";
  b.className = clase;
  b.textContent = texto;
  return b;
}

/** Fondo de estadio en SVG propio para el héroe (sin imágenes externas). */
const ESTADIO_SVG = `<svg viewBox="0 0 800 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
  <path d="M0 210 Q400 120 800 210 L800 260 L0 260 Z" fill="rgba(198,255,61,0.10)"/>
  <path d="M0 196 Q400 104 800 196" fill="none" stroke="rgba(243,247,238,0.35)" stroke-width="3"/>
  <ellipse cx="400" cy="232" rx="150" ry="20" fill="none" stroke="rgba(243,247,238,0.4)" stroke-width="3"/>
  <rect x="160" y="150" width="90" height="34" fill="none" stroke="rgba(243,247,238,0.35)" stroke-width="3"/>
  <rect x="550" y="150" width="90" height="34" fill="none" stroke="rgba(243,247,238,0.35)" stroke-width="3"/>
  <path d="M60 90 Q400 20 740 90" fill="none" stroke="rgba(198,255,61,0.30)" stroke-width="5"/>
  <path d="M60 90 Q400 20 740 90 L740 118 Q400 52 60 118 Z" fill="rgba(243,247,238,0.05)"/>
</svg>`;

interface OpcionModo {
  id: string;
  tituloKey: string;
  textoKey: string;
}

const MODOS: OpcionModo[] = [
  { id: "clasica", tituloKey: "g.modoClasica", textoKey: "g.modoClasicaTxt" },
  { id: "reto-segunda", tituloKey: "g.modoSegunda", textoKey: "g.modoSegundaTxt" },
  { id: "salvar-equipo", tituloKey: "g.modoSalvar", textoKey: "g.modoSalvarTxt" },
  { id: "solo-cantera", tituloKey: "g.modoCantera", textoKey: "g.modoCanteraTxt" },
  { id: "presupuesto-cero", tituloKey: "g.modoCero", textoKey: "g.modoCeroTxt" },
  { id: "leyenda", tituloKey: "g.modoLeyenda", textoKey: "g.modoLeyendaTxt" },
  { id: "reto-diario", tituloKey: "g.modoReto", textoKey: "g.modoRetoTxt" },
  { id: "torneo-rapido", tituloKey: "g.modoTorneo", textoKey: "g.modoTorneoTxt" },
];

export function pintarInicio(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const equiposPrimera = loadTeams();
  let liga: "primera" | "segunda" = "primera";
  let seleccionadoId =
    equiposPrimera.find((e) => e.id === estado.equipoId)?.id ?? equiposPrimera[0].id;

  contenedor.classList.add("vista-inicio");

  // ---------- Héroe ----------
  const hero = document.createElement("section");
  hero.className = "inicio-hero inicio-hero-estadio";
  const fondo = document.createElement("div");
  fondo.className = "inicio-estadio-svg";
  fondo.innerHTML = ESTADIO_SVG;
  const kicker = document.createElement("p");
  kicker.className = "inicio-kicker";
  kicker.textContent = "Simulador de LaLiga · Temporada 2026/27";
  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Elige tu equipo";
  const parrafo = document.createElement("p");
  parrafo.className = "subtitulo";
  parrafo.textContent = "Serás el presidente y el entrenador. Elige un club para empezar.";
  hero.append(fondo, kicker, titulo, parrafo);

  const heroBotones = document.createElement("div");
  heroBotones.className = "controles inicio-botones";
  const irA = (selector: string) => () => {
    document
      .querySelector(selector)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const btnNueva = boton(t("g.nuevaCarrera"), "boton-principal");
  btnNueva.addEventListener("click", irA("#paso-entrenador"));
  const btnRetos = boton(t("g.retos"), "boton-secundario");
  btnRetos.addEventListener("click", irA("#seccion-retos"));
  const btnAjustes = boton(t("g.ajustes"), "boton-secundario");
  btnAjustes.addEventListener("click", irA("#seccion-ajustes-inicio"));
  heroBotones.append(btnNueva, btnRetos, btnAjustes);
  if (hayPartidaGuardada()) {
    const btnContinuar = boton(t("g.continuar"), "boton-secundario");
    btnContinuar.addEventListener("click", () => acciones.continuarPartida());
    heroBotones.append(btnContinuar);
  }
  hero.append(heroBotones);
  contenedor.append(hero);

  if (estado.mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "alert");
    aviso.textContent = estado.mensaje;
    contenedor.append(aviso);
  }

  // ---------- Tutorial (saltable) ----------
  let tutorialVisto = false;
  try {
    tutorialVisto = window.localStorage.getItem(CLAVE_TUTORIAL) === "1";
  } catch {
    tutorialVisto = true;
  }
  if (!tutorialVisto) {
    const tarjeta = document.createElement("section");
    tarjeta.className = "tarjeta tutorial-tarjeta";
    const h = document.createElement("h3");
    h.textContent = t("g.tutorialTitulo");
    tarjeta.append(h);
    const lista = document.createElement("ol");
    lista.className = "tutorial-lista";
    for (const clave of ["g.tutorial1", "g.tutorial2", "g.tutorial3", "g.tutorial4", "g.tutorial5"]) {
      const li = document.createElement("li");
      li.textContent = t(clave);
      lista.append(li);
    }
    tarjeta.append(lista);
    const cerrar = () => {
      try {
        window.localStorage.setItem(CLAVE_TUTORIAL, "1");
      } catch {
        // Sin almacenamiento: la guía se esconde solo en esta visita.
      }
      tarjeta.remove();
    };
    const fila = document.createElement("div");
    fila.className = "controles";
    const btnEntendido = boton(t("g.entendido"), "boton-principal");
    btnEntendido.addEventListener("click", cerrar);
    const btnOmitir = boton(t("g.omitir"), "boton-secundario");
    btnOmitir.addEventListener("click", cerrar);
    fila.append(btnEntendido, btnOmitir);
    tarjeta.append(fila);
    contenedor.append(tarjeta);
  }

  // ---------- Partida principal guardada (compatibilidad) ----------
  if (hayPartidaGuardada()) {
    const guardada = document.createElement("section");
    guardada.className = "partida-guardada";
    const textoGuardada = document.createElement("p");
    const fuerte = document.createElement("strong");
    fuerte.textContent = "Tienes una partida guardada";
    textoGuardada.append(fuerte);
    const botones = document.createElement("div");
    botones.className = "controles";
    const botonContinuar = boton("Continuar partida", "boton-principal");
    botonContinuar.addEventListener("click", () => acciones.continuarPartida());
    let confirmandoNueva = false;
    const botonNueva = boton("Nueva partida", "boton-secundario");
    const botonCancelar = boton("Cancelar", "boton-secundario");
    botonCancelar.hidden = true;
    botonNueva.addEventListener("click", () => {
      if (!confirmandoNueva) {
        confirmandoNueva = true;
        botonNueva.textContent = "Sí, borrar la guardada y empezar de cero";
        botonCancelar.hidden = false;
        return;
      }
      acciones.nuevaPartida();
    });
    botonCancelar.addEventListener("click", () => {
      confirmandoNueva = false;
      botonNueva.textContent = "Nueva partida";
      botonCancelar.hidden = true;
    });
    botones.append(botonContinuar, botonNueva, botonCancelar);
    guardada.append(textoGuardada, botones);
    contenedor.append(guardada);
  }

  // ---------- Varias partidas (copias) ----------
  const copias = listarPartidasGuardadas().filter((m) => !m.esPrincipal);
  const seccionPartidas = document.createElement("section");
  seccionPartidas.className = "tarjeta";
  const hPartidas = document.createElement("h3");
  hPartidas.textContent = t("g.tusPartidas");
  seccionPartidas.append(hPartidas);
  if (copias.length === 0) {
    const p = document.createElement("p");
    p.className = "estado-vacio";
    p.textContent = t("g.sinPartidas");
    p.insertBefore(crearIlustracion("vacia"), p.firstChild);
    seccionPartidas.append(p);
  } else {
    const listaSlots = document.createElement("ul");
    listaSlots.className = "lista-ranuras";
    for (const meta of copias) {
      const li = document.createElement("li");
      li.className = "ranura-row";
      const equipoMini: Team =
        [...equiposPrimera, ...EQUIPOS_SEGUNDA].find((e) => e.id === meta.equipoId) ?? {
          id: meta.equipoId,
          nombre: meta.equipoNombre,
          nombreCorto: meta.equipoNombre.slice(0, 3).toUpperCase(),
          colorPrincipal: "#888888",
          presupuestoFichajes: 0,
          topeSalarial: 0,
          nivelGeneral: 70,
          jugadores: [],
        };
      const info = document.createElement("span");
      info.className = "ranura-info";
      const nombre = document.createElement("strong");
      nombre.textContent = meta.equipoNombre;
      const detalle = document.createElement("small");
      detalle.textContent = `T${meta.temporadaNumero} · J${meta.jornadaActual} · ${meta.modoJuego} · ${meta.dificultad}`;
      info.append(nombre, detalle);
      const filaBotones = document.createElement("span");
      filaBotones.className = "ranura-botones";
      const btnSeguir = boton(t("g.continuar"), "boton-secundario");
      btnSeguir.addEventListener("click", () => acciones.continuarRanura(meta.id));
      const btnDuplicar = boton(t("g.duplicar"), "boton-secundario");
      btnDuplicar.addEventListener("click", () => acciones.duplicarRanura(meta.id));
      let confirmandoBorrado = false;
      const btnBorrar = boton(t("g.borrar"), "boton-secundario");
      btnBorrar.addEventListener("click", () => {
        if (!confirmandoBorrado) {
          confirmandoBorrado = true;
          btnBorrar.textContent = "¿Seguro?";
          return;
        }
        acciones.borrarRanura(meta.id);
      });
      filaBotones.append(btnSeguir, btnDuplicar, btnBorrar);
      li.append(escudoEquipo(equipoMini), info, filaBotones);
      listaSlots.append(li);
    }
    seccionPartidas.append(listaSlots);
  }
  contenedor.append(seccionPartidas);

  // ---------- Asistente de nueva carrera ----------
  const wizard = document.createElement("form");
  wizard.className = "wizard";
  wizard.addEventListener("submit", (e) => e.preventDefault());

  const campo = (
    pasoId: string,
    tituloTexto: string,
  ): { fs: HTMLFieldSetElement; cuerpo: HTMLElement } => {
    const fs = document.createElement("fieldset");
    fs.className = "wizard-paso tarjeta";
    fs.id = pasoId;
    const legend = document.createElement("legend");
    legend.textContent = tituloTexto;
    fs.append(legend);
    return { fs, cuerpo: fs };
  };

  // Paso 1: entrenador
  const paso1 = campo("paso-entrenador", t("g.paso1"));
  const nombreLabel = document.createElement("label");
  nombreLabel.textContent = `${t("g.nombreEntrenador")} `;
  const entradaNombre = document.createElement("input");
  entradaNombre.id = "entrenador-nombre";
  entradaNombre.type = "text";
  entradaNombre.maxLength = 40;
  entradaNombre.autocomplete = "off";
  entradaNombre.placeholder = "Alex García";
  nombreLabel.append(entradaNombre);
  const nacLabel = document.createElement("label");
  nacLabel.textContent = `${t("g.nacionalidad")} `;
  const selectNac = document.createElement("select");
  selectNac.id = "entrenador-nacionalidad";
  for (const cod of NACIONALIDADES) {
    const op = document.createElement("option");
    op.value = cod;
    op.textContent = cod;
    selectNac.append(op);
  }
  nacLabel.append(selectNac);
  paso1.cuerpo.append(nombreLabel, nacLabel);
  wizard.append(paso1.fs);

  // Paso 2: liga y equipo
  const paso2 = campo("paso-club", t("g.paso2"));
  const ligaLabel = document.createElement("label");
  ligaLabel.textContent = `${t("g.liga")} `;
  const selectLiga = document.createElement("select");
  selectLiga.id = "selector-liga";
  for (const [valor, clave] of [
    ["primera", "g.ligaPrimera"],
    ["segunda", "g.ligaSegunda"],
  ] as Array<[string, string]>) {
    const op = document.createElement("option");
    op.value = valor;
    op.textContent = t(clave);
    selectLiga.append(op);
  }
  ligaLabel.append(selectLiga);
  const buscarLabel = document.createElement("label");
  buscarLabel.textContent = `${t("g.buscarClub")} `;
  const entradaBuscar = document.createElement("input");
  entradaBuscar.id = "buscar-club";
  entradaBuscar.type = "search";
  entradaBuscar.placeholder = t("g.buscarClub");
  buscarLabel.append(entradaBuscar);
  paso2.cuerpo.append(ligaLabel, buscarLabel);

  const ficha = document.createElement("div");
  ficha.className = "ficha-club-rapida";
  ficha.setAttribute("aria-live", "polite");
  paso2.cuerpo.append(ficha);

  const rejilla = document.createElement("div");
  rejilla.className = "equipo-list";
  paso2.cuerpo.append(rejilla);
  wizard.append(paso2.fs);

  const equiposDeLiga = (): Team[] =>
    liga === "primera" ? equiposPrimera : EQUIPOS_SEGUNDA;

  const pintarFicha = () => {
    const equipo = equiposDeLiga().find((e) => e.id === seleccionadoId);
    ficha.replaceChildren();
    if (!equipo) return;
    ficha.append(escudoEquipo(equipo));
    const datos = document.createElement("dl");
    datos.className = "ficha-datos";
    const estrella = equipo.jugadores.length
      ? [...equipo.jugadores].sort(
          (a, b) => b.valoracionGeneral - a.valoracionGeneral,
        )[0].nombre
      : "—";
    const filas: Array<[string, string]> = [
      [t("g.estrella"), estrella],
      [t("g.presupuesto"), `${equipo.presupuestoFichajes} M€`],
      [t("g.estadio"), equipo.estadio?.trim() ? equipo.estadio : "—"],
      [t("g.objetivoDirectiva"), objetivoPorNivel(equipo.nivelGeneral)],
    ];
    for (const [k, v] of filas) {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      datos.append(dt, dd);
    }
    const estrellas = document.createElement("span");
    estrellas.className = "estrellas";
    estrellas.textContent = estrellasDe(equipo.nivelGeneral);
    estrellas.setAttribute("aria-label", `${equipo.nivelGeneral}/100`);
    const envoltorioEstrellas = document.createElement("div");
    envoltorioEstrellas.append(estrellas);
    ficha.append(datos, envoltorioEstrellas);
  };

  const pintarRejilla = () => {
    rejilla.replaceChildren();
    const filtro = entradaBuscar.value.trim().toLowerCase();
    for (const equipo of equiposDeLiga()) {
      if (filtro && !equipo.nombre.toLowerCase().includes(filtro)) {
        continue;
      }
      const botonEquipo = document.createElement("button");
      botonEquipo.type = "button";
      botonEquipo.className = "equipo-row";
      botonEquipo.dataset.equipoId = equipo.id;
      botonEquipo.setAttribute("aria-pressed", String(equipo.id === seleccionadoId));
      const numero = document.createElement("span");
      numero.className = "equipo-numero";
      numero.textContent = String(equiposDeLiga().indexOf(equipo) + 1).padStart(2, "0");
      numero.setAttribute("aria-hidden", "true");
      const info = document.createElement("span");
      info.className = "equipo-row-info";
      const nombre = document.createElement("strong");
      nombre.textContent = equipo.nombre;
      const estrellas = document.createElement("span");
      estrellas.className = "estrellas";
      estrellas.textContent = estrellasDe(equipo.nivelGeneral);
      estrellas.setAttribute("aria-hidden", "true");
      const barraNivel = document.createElement("span");
      barraNivel.className = "nivel-barra";
      barraNivel.setAttribute("aria-hidden", "true");
      const rellenoNivel = document.createElement("span");
      rellenoNivel.style.width = `${equipo.nivelGeneral}%`;
      barraNivel.append(rellenoNivel);
      info.append(nombre, estrellas, barraNivel);
      const nivel = document.createElement("span");
      nivel.className = "equipo-nivel";
      nivel.textContent = String(equipo.nivelGeneral);
      const etiquetaNivel = document.createElement("small");
      etiquetaNivel.textContent = "Nivel";
      nivel.append(etiquetaNivel);
      botonEquipo.append(numero, escudoEquipo(equipo), info, nivel);
      botonEquipo.addEventListener("click", () => {
        seleccionadoId = equipo.id;
        acciones.elegirEquipo(equipo.id);
        pintarRejilla();
        pintarFicha();
        pintarResumen();
      });
      if (equipo.id === seleccionadoId) {
        botonEquipo.classList.add("elegido");
      }
      rejilla.append(botonEquipo);
    }
  };

  entradaBuscar.addEventListener("input", pintarRejilla);

  // Paso 3: dificultad
  const paso3 = campo("paso-dificultad", t("g.paso3"));
  const dificultades: Array<[string, string, string]> = [
    ["facil", "g.difFacil", "g.difFacilTxt"],
    ["normal", "g.difNormal", "g.difNormalTxt"],
    ["dificil", "g.difDificil", "g.difDificilTxt"],
    ["leyenda", "g.difLeyenda", "g.difLeyendaTxt"],
  ];
  for (const [valor, tituloKey, textoKey] of dificultades) {
    const label = document.createElement("label");
    label.className = "opcion-card";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "dificultad";
    input.value = valor;
    input.checked = valor === "normal";
    input.addEventListener("change", pintarResumen);
    const fuerte = document.createElement("strong");
    fuerte.textContent = t(tituloKey);
    const small = document.createElement("small");
    small.textContent = t(textoKey);
    label.append(input, fuerte, small);
    paso3.cuerpo.append(label);
  }
  wizard.append(paso3.fs);

  // Paso 4: modo de juego
  const paso4 = campo("paso-modo", t("g.paso4"));
  const radiosModo = new Map<string, HTMLInputElement>();
  for (const modo of MODOS) {
    const label = document.createElement("label");
    label.className = "opcion-card";
    label.dataset.modo = modo.id;
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "modo-juego";
    input.value = modo.id;
    input.checked = modo.id === "clasica";
    input.addEventListener("change", () => {
      if (modo.id === "reto-segunda" && liga !== "segunda") {
        liga = "segunda";
        selectLiga.value = "segunda";
        if (!EQUIPOS_SEGUNDA.some((e) => e.id === seleccionadoId)) {
          seleccionadoId = EQUIPOS_SEGUNDA[0].id;
        }
        pintarRejilla();
        pintarFicha();
      }
      pintarResumen();
    });
    radiosModo.set(modo.id, input);
    const fuerte = document.createElement("strong");
    fuerte.textContent = t(modo.tituloKey);
    const small = document.createElement("small");
    small.textContent = t(modo.textoKey);
    label.append(input, fuerte, small);
    paso4.cuerpo.append(label);
  }
  wizard.append(paso4.fs);

  const sincronizarLigaModo = () => {
    const radioSegunda = radiosModo.get("reto-segunda");
    const radioClasica = radiosModo.get("clasica");
    if (liga === "segunda") {
      if (radioSegunda) radioSegunda.checked = true;
    } else if (radioSegunda?.checked) {
      if (radioClasica) radioClasica.checked = true;
    }
    for (const [id, radio] of radiosModo) {
      const label = radio.closest("label");
      if (label) {
        label.classList.toggle(
          "opcion-deshabilitada",
          liga === "segunda" && id !== "reto-segunda",
        );
      }
      if (liga === "segunda" && id !== "reto-segunda") {
        radio.disabled = true;
      } else {
        radio.disabled = false;
      }
    }
    pintarResumen();
  };

  selectLiga.addEventListener("change", () => {
    liga = selectLiga.value === "segunda" ? "segunda" : "primera";
    const lista = equiposDeLiga();
    if (!lista.some((e) => e.id === seleccionadoId)) {
      seleccionadoId = lista[0].id;
    }
    pintarRejilla();
    pintarFicha();
    sincronizarLigaModo();
  });

  // Paso 5: resumen y empezar
  const paso5 = campo("paso-resumen", t("g.paso5"));
  const resumen = document.createElement("dl");
  resumen.className = "wizard-resumen";
  resumen.setAttribute("aria-live", "polite");
  paso5.cuerpo.append(resumen);

  const controles = document.createElement("div");
  controles.className = "controles";
  const etiquetaSemilla = document.createElement("label");
  etiquetaSemilla.htmlFor = "semilla-temporada";
  etiquetaSemilla.textContent = "Semilla";
  const entradaSemilla = document.createElement("input");
  entradaSemilla.id = "semilla-temporada";
  entradaSemilla.type = "number";
  entradaSemilla.min = "0";
  entradaSemilla.step = "1";
  entradaSemilla.value = "1";
  entradaSemilla.inputMode = "numeric";
  etiquetaSemilla.append(entradaSemilla);

  const botonEmpezar = boton("Empezar temporada", "boton-principal boton-grande");
  botonEmpezar.addEventListener("click", () => {
    const dif =
      wizard.querySelector<HTMLInputElement>('input[name="dificultad"]:checked')
        ?.value ?? "normal";
    const modo =
      wizard.querySelector<HTMLInputElement>('input[name="modo-juego"]:checked')
        ?.value ?? "clasica";
    const semilla =
      modo === "reto-diario" ? seedDelDia() : semillaDelCampo(entradaSemilla);
    acciones.empezarTemporada(seleccionadoId, semilla, {
      entrenadorNombre: entradaNombre.value,
      entrenadorNacionalidad: selectNac.value,
      dificultad: modo === "leyenda" ? "leyenda" : dif,
      modo,
      liga,
    });
  });
  controles.append(etiquetaSemilla, botonEmpezar);
  paso5.cuerpo.append(controles);
  wizard.append(paso5.fs);

  function pintarResumen(): void {
    resumen.replaceChildren();
    const equipo = equiposDeLiga().find((e) => e.id === seleccionadoId);
    const modoSel =
      wizard.querySelector<HTMLInputElement>('input[name="modo-juego"]:checked')
        ?.value ?? "clasica";
    const modoInfo = MODOS.find((m) => m.id === modoSel);
    const difSel =
      wizard.querySelector<HTMLInputElement>('input[name="dificultad"]:checked')
        ?.value ?? "normal";
    const difInfo = dificultades.find((d) => d[0] === difSel);
    const filas: Array<[string, string]> = [
      [t("g.entrenador"), entradaNombre.value.trim() || "Entrenador"],
      [t("g.equipo"), equipo?.nombre ?? seleccionadoId],
      [t("g.dificultad"), difInfo ? t(difInfo[1]) : difSel],
      [t("g.modo"), modoInfo ? t(modoInfo.tituloKey) : modoSel],
    ];
    for (const [k, v] of filas) {
      const dt = document.createElement("dt");
      dt.textContent = k;
      const dd = document.createElement("dd");
      dd.textContent = v;
      resumen.append(dt, dd);
    }
  }

  // Botones «siguiente paso» entre secciones (desplaza el foco, no oculta).
  const pasos = [paso1.fs, paso2.fs, paso3.fs, paso4.fs, paso5.fs];
  pasos.forEach((fs, i) => {
    if (i === pasos.length - 1) return;
    const btn = boton(t("g.siguiente"), "boton-secundario wizard-siguiente");
    btn.addEventListener("click", () => {
      pasos[i + 1].scrollIntoView({ behavior: "smooth", block: "start" });
      pasos[i + 1].querySelector<HTMLElement>("input, select")?.focus();
    });
    fs.append(btn);
  });

  entradaNombre.addEventListener("input", pintarResumen);
  pintarRejilla();
  pintarFicha();
  pintarResumen();
  contenedor.append(wizard);

  // ---------- Retos ----------
  const seccionRetos = document.createElement("section");
  seccionRetos.className = "tarjeta";
  seccionRetos.id = "seccion-retos";
  const hRetos = document.createElement("h3");
  hRetos.textContent = t("g.retos");
  const pRetos = document.createElement("p");
  pRetos.textContent = t("g.retoTxt");
  const filaRetos = document.createElement("div");
  filaRetos.className = "controles";
  const btnDiario = boton(t("g.retoDiarioBtn"), "boton-principal");
  btnDiario.addEventListener("click", () =>
    acciones.empezarRetoDiario(seleccionadoId, seedDelDia()),
  );
  const btnSemanal = boton(t("g.retoSemanalBtn"), "boton-secundario");
  btnSemanal.addEventListener("click", () => {
    const ahora = new Date();
    const semana = Math.floor(
      (ahora.getTime() - new Date(ahora.getFullYear(), 0, 1).getTime()) /
        (7 * 24 * 60 * 60 * 1000),
    );
    acciones.empezarRetoDiario(
      seleccionadoId,
      ahora.getFullYear() * 1000 + semana * 17 + 3,
    );
  });
  filaRetos.append(btnDiario, btnSemanal);
  seccionRetos.append(hRetos, pRetos, filaRetos);
  contenedor.append(seccionRetos);

  // ---------- Ajustes rápidos ----------
  const seccionAjustes = document.createElement("section");
  seccionAjustes.className = "tarjeta";
  seccionAjustes.id = "seccion-ajustes-inicio";
  const hAjustes = document.createElement("h3");
  hAjustes.textContent = t("g.ajustes");
  seccionAjustes.append(hAjustes);
  const idiomaLabel = document.createElement("label");
  idiomaLabel.textContent = `${t("g.idioma")} `;
  const selectIdioma = document.createElement("select");
  selectIdioma.id = "ajuste-idioma-inicio";
  for (const idioma of IDIOMAS) {
    const op = document.createElement("option");
    op.value = idioma.id;
    op.textContent = idioma.etiqueta;
    op.selected = idioma.id === idiomaActual();
    selectIdioma.append(op);
  }
  selectIdioma.addEventListener("change", () => {
    acciones.cambiarIdiomaApp(selectIdioma.value as "es" | "en");
  });
  idiomaLabel.append(selectIdioma);
  const btnTema = boton(t("g.cambiarTema"), "boton-secundario");
  btnTema.addEventListener("click", () => {
    document.querySelector<HTMLButtonElement>("#tema-toggle")?.click();
  });
  seccionAjustes.append(idiomaLabel, btnTema);
  contenedor.append(seccionAjustes);
}
