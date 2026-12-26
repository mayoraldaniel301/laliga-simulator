// Carga diferida del motor Rust/WASM: la pantalla de inicio se pinta sin
// esperar a que se compile el WASM y este se carga al empezar o continuar.
type Motor = typeof import("../engine/pkg/engine.js");

let motor: Motor | null = null;
let promesa: Promise<Motor> | null = null;

export function cargarMotor(): Promise<Motor> {
  if (motor) {
    return Promise.resolve(motor);
  }
  if (!promesa) {
    promesa = import("../engine/pkg/engine.js").then((modulo) => {
      motor = modulo;
      return modulo;
    });
  }
  return promesa;
}

/** Devuelve el motor ya cargado (las vistas con partida siempre lo tienen). */
export function motorListo(): Motor {
  if (!motor) {
    throw new Error("El motor todavía no está cargado.");
  }
  return motor;
}

export function motorCargado(): boolean {
  return motor !== null;
}
