// Bloque B, punto 8: visor de repetición 2D de goles y ocasiones clave.
// Dibuja un campo SVG con jugadores, trayectoria del balón y marcador del
// momento. Respeta prefers-reduced-motion (sin animación: fotograma final).
import type { AppState } from "../state";
import type { MomentoReplay, ReplayPartido } from "../types";
import { obtenerReplay } from "../views/helpers";
import { esColorClaro } from "./escudo";
import { idiomaActual } from "../i18n";

const NS = "http://www.w3.org/2000/svg";
const DURACION_MS = 1600;

function elNS(tag: string, attrs: Record<string, string | number> = {}): SVGElement {
  const el = document.createElementNS(NS, tag);
  for (const [clave, valor] of Object.entries(attrs)) {
    el.setAttribute(clave, String(valor));
  }
  return el;
}

function etiquetaTipo(tipo: string, en: boolean): string {
  if (tipo === "gol") return en ? "Goal" : "Gol";
  if (tipo === "penalti") return en ? "Penalty" : "Penalti";
  return en ? "Chance" : "Ocasión";
}

function posicionEnCamino(camino: Array<{ x: number; y: number }>, t: number): { x: number; y: number } {
  if (camino.length === 0) return { x: 50, y: 32 };
  if (camino.length === 1) return camino[0];
  const longitudes: number[] = [];
  let total = 0;
  for (let i = 1; i < camino.length; i++) {
    const dx = camino[i].x - camino[i - 1].x;
    const dy = camino[i].y - camino[i - 1].y;
    const d = Math.hypot(dx, dy);
    longitudes.push(d);
    total += d;
  }
  if (total === 0) return camino[0];
  let restante = Math.max(0, Math.min(1, t)) * total;
  for (let i = 0; i < longitudes.length; i++) {
    if (restante <= longitudes[i] || i === longitudes.length - 1) {
      const f = longitudes[i] === 0 ? 0 : Math.min(1, restante / longitudes[i]);
      return {
        x: camino[i].x + (camino[i + 1].x - camino[i].x) * f,
        y: camino[i].y + (camino[i + 1].y - camino[i].y) * f,
      };
    }
    restante -= longitudes[i];
  }
  return camino[camino.length - 1];
}

export function crearReplay2D(estado: AppState): HTMLElement {
  const en = idiomaActual() === "en";
  const seccion = document.createElement("section");
  seccion.className = "tarjeta replay-2d";
  const titulo = document.createElement("h3");
  titulo.textContent = "Repetición 2D";
  seccion.append(titulo);

  let replay: ReplayPartido | null = null;
  try {
    replay = obtenerReplay(estado);
  } catch {
    replay = null;
  }
  if (!replay || replay.momentos.length === 0) {
    const vacio = document.createElement("p");
    vacio.className = "estado-vacio";
    vacio.textContent = "No hay ocasiones clave para repetir en este partido.";
    seccion.append(vacio);
    return seccion;
  }

  const ayuda = document.createElement("p");
  ayuda.className = "replay-ayuda";
  ayuda.textContent =
    "Elige un momento y reproduce la jugada: trayectoria del balón, jugadores y marcador.";
  seccion.append(ayuda);

  const momentosEl = document.createElement("div");
  momentosEl.className = "replay-momentos";
  momentosEl.setAttribute("role", "group");
  momentosEl.setAttribute("aria-label", "Momentos de la repetición");

  const lienzo = document.createElement("div");
  lienzo.className = "replay-lienzo";
  const marcador = document.createElement("p");
  marcador.className = "replay-marcador";
  marcador.setAttribute("aria-live", "polite");

  const campo = elNS("svg", {
    viewBox: "0 0 100 64",
    class: "replay-campo",
    role: "img",
    "aria-label": "Campo de fútbol con la repetición del momento elegido",
  });
  campo.append(elNS("rect", { class: "replay-cesped", x: 0, y: 0, width: 100, height: 64 }));
  campo.append(elNS("rect", { class: "replay-linea", x: 2, y: 2, width: 96, height: 60 }));
  campo.append(elNS("line", { class: "replay-linea", x1: 50, y1: 2, x2: 50, y2: 62 }));
  campo.append(elNS("circle", { class: "replay-linea", cx: 50, cy: 32, r: 9 }));
  campo.append(elNS("circle", { class: "replay-linea relleno", cx: 50, cy: 32, r: 0.7 }));
  campo.append(elNS("rect", { class: "replay-linea", x: 2, y: 20, width: 15, height: 24 }));
  campo.append(elNS("rect", { class: "replay-linea", x: 83, y: 20, width: 15, height: 24 }));
  campo.append(elNS("rect", { class: "replay-linea", x: 2, y: 27, width: 5, height: 10 }));
  campo.append(elNS("rect", { class: "replay-linea", x: 93, y: 27, width: 5, height: 10 }));
  campo.append(elNS("rect", { class: "replay-porteria", x: 0, y: 27, width: 2, height: 10 }));
  campo.append(elNS("rect", { class: "replay-porteria", x: 98, y: 27, width: 2, height: 10 }));
  const capaJugadores = elNS("g", { class: "replay-jugadores" });
  campo.append(capaJugadores);
  const trayectoria = elNS("polyline", { class: "replay-trayectoria" });
  campo.append(trayectoria);
  const balon = elNS("circle", { class: "replay-balon", cx: 50, cy: 32, r: 1.3 });
  campo.append(balon);
  lienzo.append(campo, marcador);

  const info = document.createElement("p");
  info.className = "replay-info";
  info.setAttribute("aria-live", "polite");

  const controles = document.createElement("div");
  controles.className = "replay-controles";
  const botonPlay = document.createElement("button");
  botonPlay.type = "button";
  botonPlay.className = "boton-secundario replay-play";

  let velocidad = 1;
  const botonesVel: HTMLButtonElement[] = [];
  for (const valor of [1, 2]) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `chip${valor === velocidad ? " activo" : ""}`;
    boton.textContent = `${valor}x`;
    boton.dataset.vel = String(valor);
    boton.setAttribute("aria-pressed", String(valor === velocidad));
    boton.addEventListener("click", () => {
      velocidad = valor;
      for (const otro of botonesVel) {
        const activo = Number(otro.dataset.vel) === velocidad;
        otro.classList.toggle("activo", activo);
        otro.setAttribute("aria-pressed", String(activo));
      }
    });
    botonesVel.push(boton);
    controles.append(boton);
  }
  controles.prepend(botonPlay);

  const leyenda = document.createElement("div");
  leyenda.className = "replay-leyenda";
  for (const [nombre, color, visitante] of [
    [replay.localNombre, replay.localColor, false],
    [replay.visitanteNombre, replay.visitanteColor, true],
  ] as Array<[string, string, boolean]>) {
    const item = document.createElement("span");
    item.className = "replay-leyenda-item";
    const punto = document.createElement("span");
    punto.className = `replay-punto${visitante ? " visitante" : ""}`;
    punto.style.background = color;
    punto.setAttribute("aria-hidden", "true");
    const texto = document.createElement("span");
    texto.textContent = nombre;
    item.append(punto, texto);
    leyenda.append(item);
  }

  seccion.append(momentosEl, lienzo, leyenda, info, controles);

  const prefiereReducido = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let momentoActual = replay.momentos[0];
  let raf = 0;
  let jugando = false;
  let progreso = 1;
  let inicioMs = 0;

  const actualizarBoton = () => {
    botonPlay.textContent = en
      ? jugando
        ? "Pause"
        : "Play"
      : jugando
        ? "Pausar"
        : "Reproducir";
    botonPlay.setAttribute("aria-pressed", String(jugando));
  };

  const colocarBalon = (t: number) => {
    const p = posicionEnCamino(momentoActual.camino, t);
    balon.setAttribute("cx", p.x.toFixed(2));
    balon.setAttribute("cy", p.y.toFixed(2));
  };

  const parar = () => {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    jugando = false;
    actualizarBoton();
  };

  const tick = (ts: number) => {
    if (!document.body.contains(campo)) {
      parar();
      return;
    }
    if (!inicioMs) inicioMs = ts;
    const duracion = DURACION_MS / velocidad;
    progreso = Math.min(1, (ts - inicioMs) / duracion);
    colocarBalon(progreso);
    if (progreso >= 1) {
      parar();
      return;
    }
    raf = window.requestAnimationFrame(tick);
  };

  const reproducir = () => {
    if (prefiereReducido()) {
      parar();
      progreso = 1;
      colocarBalon(1);
      return;
    }
    if (progreso >= 1) progreso = 0;
    inicioMs = 0;
    jugando = true;
    actualizarBoton();
    raf = window.requestAnimationFrame(tick);
  };

  botonPlay.addEventListener("click", () => {
    if (jugando) {
      parar();
    } else {
      reproducir();
    }
  });

  const pintarMomento = (momento: MomentoReplay, auto: boolean) => {
    parar();
    momentoActual = momento;
    marcador.textContent = `${replay.localCorto} ${momento.golesLocal} - ${momento.golesVisitante} ${replay.visitanteCorto}`;
    const etiqueta = etiquetaTipo(momento.tipo, en);
    info.textContent = en
      ? `${momento.minuto}' · ${etiqueta} · ${momento.equipo} — ${momento.descripcion}`
      : `${momento.minuto}' · ${etiqueta} · ${momento.equipo} — ${momento.descripcion}`;
    campo.setAttribute(
      "aria-label",
      en
        ? `2D replay: ${etiqueta} by ${momento.equipo} in minute ${momento.minuto}`
        : `Repetición 2D: ${etiqueta.toLowerCase()} de ${momento.equipo} en el minuto ${momento.minuto}`,
    );
    capaJugadores.replaceChildren();
    for (const jugador of momento.jugadores) {
      const color = jugador.equipo === 0 ? replay.localColor : replay.visitanteColor;
      const grupo = elNS("g", { class: "replay-jugador" });
      grupo.append(
        elNS("circle", {
          cx: jugador.x,
          cy: jugador.y,
          r: 2.3,
          fill: color,
          stroke: jugador.equipo === 0 ? "rgba(0, 0, 0, 0.7)" : "rgba(255, 64, 64, 0.95)",
          "stroke-width": 0.55,
        }),
      );
      if (jugador.dorsal > 0) {
        const texto = elNS("text", {
          x: jugador.x,
          y: jugador.y,
          "font-size": 2.1,
          "text-anchor": "middle",
          "dominant-baseline": "central",
          fill: esColorClaro(color) ? "#111111" : "#ffffff",
        });
        texto.textContent = String(jugador.dorsal);
        grupo.append(texto);
      }
      capaJugadores.append(grupo);
    }
    trayectoria.setAttribute(
      "points",
      momento.camino.map((p) => `${p.x},${p.y}`).join(" "),
    );
    progreso = 0;
    colocarBalon(0);
    actualizarBoton();
    if (auto && !prefiereReducido()) {
      reproducir();
    } else {
      progreso = 1;
      colocarBalon(1);
      actualizarBoton();
    }
  };

  const botones: HTMLButtonElement[] = [];
  replay.momentos.forEach((momento, i) => {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "replay-momento";
    boton.dataset.indice = String(i);
    boton.setAttribute("aria-pressed", String(i === 0));
    const minuto = document.createElement("strong");
    minuto.textContent = `${momento.minuto}'`;
    const etiqueta = document.createElement("span");
    etiqueta.textContent = `${etiquetaTipo(momento.tipo, en)} · ${
      momento.equipo === replay?.localNombre ? replay.localCorto : replay?.visitanteCorto ?? ""
    }`;
    boton.append(minuto, etiqueta);
    boton.addEventListener("click", () => {
      for (const otro of botones) {
        const activo = otro === boton;
        otro.classList.toggle("activo", activo);
        otro.setAttribute("aria-pressed", String(activo));
      }
      pintarMomento(momento, true);
    });
    botones.push(boton);
    momentosEl.append(boton);
  });

  pintarMomento(replay.momentos[0], false);
  return seccion;
}
