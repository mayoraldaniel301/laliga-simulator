// Web Worker que ejecuta las simulaciones pesadas del motor Rust/WASM
// fuera del hilo principal para que la interfaz no se congele.
import {
  create_season,
  play_matchday_wasm,
  play_to_end_wasm,
  start_next_season,
} from "../engine/pkg/engine.js";

export type OperacionMotor =
  | "crearTemporada"
  | "simularJornada"
  | "simularTemporada"
  | "siguienteTemporada";

interface Peticion {
  id: number;
  op: OperacionMotor;
  args: unknown[];
}

// Aviso de que el WASM ya está cargado: las peticiones enviadas antes de
// este punto se pierden en workers de módulo, así que el cliente espera.
self.postMessage({ listo: true });

self.onmessage = (evento: MessageEvent<Peticion>) => {
  const { id, op, args } = evento.data;
  try {
    const inicio = performance.now();
    let resultado: string;
    switch (op) {
      case "crearTemporada":
        resultado = create_season(args[0] as string, args[1] as number);
        break;
      case "simularJornada":
        resultado = play_matchday_wasm(args[0] as string);
        break;
      case "simularTemporada":
        resultado = play_to_end_wasm(args[0] as string);
        break;
      case "siguienteTemporada":
        resultado = start_next_season(args[0] as string);
        break;
    }
    self.postMessage({ id, ok: true, resultado, ms: performance.now() - inicio });
  } catch (error) {
    self.postMessage({
      id,
      ok: false,
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
