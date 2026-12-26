// Cliente del motor: envía las operaciones pesadas a un Web Worker y, si
// el navegador no lo permite, las ejecuta en el hilo principal.
import {
  create_season,
  play_matchday_wasm,
  play_to_end_wasm,
  start_next_season,
} from "../engine/pkg/engine.js";
import type { OperacionMotor } from "./engine.worker";

export interface ResultadoMotor {
  season: string;
  ms: number;
}

interface Pendiente {
  resolver: (valor: ResultadoMotor) => void;
  rechazar: (error: Error) => void;
}

let worker: Worker | null = null;
let workerListo = false;
let cola: Array<{ id: number; op: OperacionMotor; args: unknown[] }> = [];
let siguienteId = 1;
const pendientes = new Map<number, Pendiente>();

function obtenerWorker(): Worker | null {
  if (worker) {
    return worker;
  }
  if (typeof Worker === "undefined") {
    return null;
  }
  try {
    const creado = new Worker(new URL("./engine.worker.ts", import.meta.url), {
      type: "module",
    });
    creado.onmessage = (
      evento: MessageEvent<{
        listo?: boolean;
        id?: number;
        ok?: boolean;
        resultado?: string;
        ms?: number;
        error?: string;
      }>,
    ) => {
      const datos = evento.data;
      if (datos.listo) {
        workerListo = true;
        for (const peticion of cola) {
          creado.postMessage(peticion);
        }
        cola = [];
        return;
      }
      const { id, ok, resultado, ms, error } = datos;
      if (typeof id !== "number") {
        return;
      }
      const pendiente = pendientes.get(id);
      if (!pendiente) {
        return;
      }
      pendientes.delete(id);
      if (ok && typeof resultado === "string") {
        pendiente.resolver({ season: resultado, ms: ms ?? 0 });
      } else {
        pendiente.rechazar(new Error(error ?? "El motor falló al simular."));
      }
    };
    creado.onerror = (evento) => {
      worker = null;
      workerListo = false;
      const error = new Error(
        evento.message || "No se pudo cargar el Web Worker del motor.",
      );
      for (const pendiente of pendientes.values()) {
        pendiente.rechazar(error);
      }
      pendientes.clear();
    };
    worker = creado;
  } catch {
    worker = null;
  }
  return worker;
}

function ejecutarSincrono(op: OperacionMotor, args: unknown[]): ResultadoMotor {
  const inicio = performance.now();
  let season: string;
  switch (op) {
    case "crearTemporada":
      season = create_season(args[0] as string, args[1] as number);
      break;
    case "simularJornada":
      season = play_matchday_wasm(args[0] as string);
      break;
    case "simularTemporada":
      season = play_to_end_wasm(args[0] as string);
      break;
    case "siguienteTemporada":
      season = start_next_season(args[0] as string);
      break;
  }
  return { season, ms: performance.now() - inicio };
}

function ejecutar(op: OperacionMotor, args: unknown[]): Promise<ResultadoMotor> {
  const w = obtenerWorker();
  if (!w) {
    return Promise.resolve(ejecutarSincrono(op, args));
  }
  const id = siguienteId++;
  return new Promise<ResultadoMotor>((resolver, rechazar) => {
    pendientes.set(id, { resolver, rechazar });
    // Si el worker muere o no responde, se ejecuta en el hilo principal.
    const tiempoLimite = window.setTimeout(() => {
      if (pendientes.delete(id)) {
        try {
          resolver(ejecutarSincrono(op, args));
        } catch (error) {
          rechazar(error instanceof Error ? error : new Error(String(error)));
        }
      }
    }, 8000);
    const original = pendientes.get(id)!;
    pendientes.set(id, {
      resolver: (valor) => {
        window.clearTimeout(tiempoLimite);
        original.resolver(valor);
      },
      rechazar: (error) => {
        window.clearTimeout(tiempoLimite);
        original.rechazar(error);
      },
    });
    try {
      if (workerListo) {
        w.postMessage({ id, op, args });
      } else {
        cola.push({ id, op, args });
      }
    } catch {
      window.clearTimeout(tiempoLimite);
      pendientes.delete(id);
      try {
        resolver(ejecutarSincrono(op, args));
      } catch (error) {
        rechazar(error instanceof Error ? error : new Error(String(error)));
      }
    }
  });
}

export function crearTemporada(
  teamsJson: string,
  seed: number,
): Promise<ResultadoMotor> {
  return ejecutar("crearTemporada", [teamsJson, seed]);
}

export function simularJornada(seasonJson: string): Promise<ResultadoMotor> {
  return ejecutar("simularJornada", [seasonJson]);
}

export function simularTemporada(seasonJson: string): Promise<ResultadoMotor> {
  return ejecutar("simularTemporada", [seasonJson]);
}

export function siguienteTemporada(seasonJson: string): Promise<ResultadoMotor> {
  return ejecutar("siguienteTemporada", [seasonJson]);
}
