import { loadTeams } from "../data";
import type { AccionesVista, AppState } from "../state";
import { hayPartidaGuardada } from "../storage";
import { esColorClaro, escudoEquipo } from "../ui/escudo";
import { actualizarCabecera } from "./helpers";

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

export function pintarInicio(
  contenedor: HTMLElement,
  estado: AppState,
  acciones: AccionesVista,
): void {
  actualizarCabecera(estado, acciones);
  const equipos = loadTeams();
  let seleccionadoId =
    equipos.find((e) => e.id === estado.equipoId)?.id ?? equipos[0].id;

  contenedor.classList.add("vista-inicio");

  const hero = document.createElement("section");
  hero.className = "inicio-hero";
  const kicker = document.createElement("p");
  kicker.className = "inicio-kicker";
  kicker.textContent = "Simulador de LaLiga · Temporada 2026/27";

  const titulo = document.createElement("h2");
  titulo.tabIndex = -1;
  titulo.textContent = "Elige tu equipo";

  const parrafo = document.createElement("p");
  parrafo.className = "subtitulo";
  parrafo.textContent = "Serás el presidente y el entrenador. Elige un club para empezar.";

  const paso = document.createElement("p");
  paso.className = "paso";
  paso.textContent = "Paso 1 · Elige tu club";

  hero.append(kicker, titulo, parrafo, paso);
  contenedor.append(hero);

  if (estado.mensaje) {
    const aviso = document.createElement("p");
    aviso.className = "mensaje";
    aviso.setAttribute("role", "alert");
    aviso.textContent = estado.mensaje;
    contenedor.append(aviso);
  }

  if (hayPartidaGuardada()) {
    const guardada = document.createElement("section");
    guardada.className = "partida-guardada";
    const textoGuardada = document.createElement("p");
    const fuerte = document.createElement("strong");
    fuerte.textContent = "Tienes una partida guardada";
    textoGuardada.append(fuerte);

    const botones = document.createElement("div");
    botones.className = "controles";

    const botonContinuar = document.createElement("button");
    botonContinuar.type = "button";
    botonContinuar.className = "boton-principal";
    botonContinuar.textContent = "Continuar partida";
    botonContinuar.addEventListener("click", () =>
      acciones.continuarPartida(),
    );

    let confirmandoNueva = false;
    const botonNueva = document.createElement("button");
    botonNueva.type = "button";
    botonNueva.className = "boton-secundario";
    botonNueva.textContent = "Nueva partida";
    botonNueva.addEventListener("click", () => {
      if (!confirmandoNueva) {
        confirmandoNueva = true;
        botonNueva.textContent = "Sí, borrar la guardada y empezar de cero";
        botonCancelar.hidden = false;
        return;
      }
      acciones.nuevaPartida();
    });

    const botonCancelar = document.createElement("button");
    botonCancelar.type = "button";
    botonCancelar.className = "boton-secundario";
    botonCancelar.textContent = "Cancelar";
    botonCancelar.hidden = true;
    botonCancelar.addEventListener("click", () => {
      confirmandoNueva = false;
      botonNueva.textContent = "Nueva partida";
      botonCancelar.hidden = true;
    });

    botones.append(botonContinuar, botonNueva, botonCancelar);
    guardada.append(textoGuardada, botones);
    contenedor.append(guardada);
  }

  const rejilla = document.createElement("div");
  rejilla.className = "equipo-list";
  const tarjetas: Array<{ id: string; boton: HTMLButtonElement }> = [];

  equipos.forEach((equipo, indice) => {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "equipo-row";
    boton.dataset.equipoId = equipo.id;
    boton.setAttribute("aria-pressed", String(equipo.id === seleccionadoId));

    const numero = document.createElement("span");
    numero.className = "equipo-numero";
    numero.textContent = String(indice + 1).padStart(2, "0");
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

    boton.append(numero, escudoEquipo(equipo), info, nivel);
    boton.addEventListener("click", () => {
      seleccionadoId = equipo.id;
      acciones.elegirEquipo(equipo.id);
      if (esColorClaro(equipo.colorPrincipal)) {
        document.documentElement.style.removeProperty("--acento");
      } else {
        document.documentElement.style.setProperty("--acento", equipo.colorPrincipal);
      }
      for (const tarjeta of tarjetas) {
        const elegido = tarjeta.id === seleccionadoId;
        tarjeta.boton.classList.toggle("elegido", elegido);
        tarjeta.boton.setAttribute("aria-pressed", String(elegido));
      }
    });

    if (equipo.id === seleccionadoId) {
      boton.classList.add("elegido");
    }
    tarjetas.push({ id: equipo.id, boton });
    rejilla.append(boton);
  });
  contenedor.append(rejilla);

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

  const botonEmpezar = document.createElement("button");
  botonEmpezar.type = "button";
  botonEmpezar.className = "boton-principal boton-grande";
  botonEmpezar.textContent = "Empezar temporada";
  botonEmpezar.addEventListener("click", () => {
    acciones.empezarTemporada(seleccionadoId, semillaDelCampo(entradaSemilla));
  });

  controles.append(etiquetaSemilla, botonEmpezar);
  contenedor.append(controles);
}
