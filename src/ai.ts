// Asistente «IA» opcional: por defecto usa plantillas locales; si el
// usuario pega su propia clave de API (se guarda solo en su navegador),
// genera crónicas y noticias con un modelo de lenguaje.
// La clave nunca se envía a nuestro servidor: no existe tal servidor.

const CLAVE_API = "laliga-simulator-ia-api-key";
const CLAVE_MODELO = "laliga-simulator-ia-modelo";
import { idiomaActual } from "./i18n";

export const MODELOS_IA = [
  { id: "gpt-4o-mini", etiqueta: "OpenAI · gpt-4o-mini" },
  { id: "gpt-4.1-mini", etiqueta: "OpenAI · gpt-4.1-mini" },
];

export function claveIA(): string {
  try {
    return window.localStorage.getItem(CLAVE_API) ?? "";
  } catch {
    return "";
  }
}

export function guardarClaveIA(clave: string): void {
  try {
    if (clave.trim() === "") {
      window.localStorage.removeItem(CLAVE_API);
    } else {
      window.localStorage.setItem(CLAVE_API, clave.trim());
    }
  } catch {
    // Sin almacenamiento no se guarda nada.
  }
}

export function modeloIA(): string {
  try {
    return window.localStorage.getItem(CLAVE_MODELO) ?? MODELOS_IA[0].id;
  } catch {
    return MODELOS_IA[0].id;
  }
}

export function guardarModeloIA(modelo: string): void {
  try {
    window.localStorage.setItem(CLAVE_MODELO, modelo);
  } catch {
    // Ignorar.
  }
}

export interface DatosCronica {
  equipo: string;
  temporada: number;
  posicion: number;
  puntos: number;
  campeon: string;
  maximoGoleador: string;
  copa: string;
  continental: string;
}

/** Crónica local (plantilla, sin red). */
export function cronicaLocal(datos: DatosCronica): string {
  if (idiomaActual() === "en") {
    const europe =
      datos.posicion <= 4
        ? "The team reached the Champions League and the project looks exciting."
        : datos.posicion <= 6
          ? "The team earned a European place and the fans are celebrating."
          : datos.posicion >= 18
            ? "It was a very hard season and the club must rebuild from scratch."
            : "It was a season of transition and the board wants a step forward.";
    return (
      `Season ${datos.temporada} for ${datos.equipo}: ${datos.posicion}.º place, ${datos.puntos} points. ` +
      `${datos.campeon} won the league and ${datos.maximoGoleador} was the top scorer. ` +
      `Copa del Rey: ${datos.copa || "not played"}. Europe: ${datos.continental || "no European competition"}. ${europe}`
    );
  }
  const puesto = `${datos.posicion}.º`;
  const parteEuropa =
    datos.posicion <= 4
      ? "El equipo se ha metido en la Champions League y el proyecto ilusiona."
      : datos.posicion <= 6
        ? "El equipo ha logrado plaza europea y la afición lo celebra."
        : datos.posicion >= 18
          ? "Ha sido una temporada durísima y toca reconstruir desde cero."
          : "La temporada ha sido de transición y la directiva pide un paso adelante.";
  return (
    `Temporada ${datos.temporada} de ${datos.equipo}: ${puesto} puesto, ${datos.puntos} puntos. ` +
    `${datos.campeon} se llevó la liga y ${datos.maximoGoleador} fue el máximo goleador. ` +
    `${datos.copa} ${datos.continental} ${parteEuropa}`
  );
}

/** Pide una crónica al modelo de lenguaje si hay clave; si no, usa la local. */
export async function generarCronica(
  datos: DatosCronica,
): Promise<{ texto: string; conIA: boolean }> {
  const clave = claveIA();
  if (!clave) {
    return { texto: cronicaLocal(datos), conIA: false };
  }
  try {
    const respuesta = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${clave}`,
      },
      body: JSON.stringify({
        model: modeloIA(),
        max_tokens: 220,
        messages: [
          {
            role: "system",
            content:
              "Eres un periodista deportivo español. Escribe crónicas breves, naturales y sin marcas ni derechos de autor.",
          },
          {
            role: "user",
            content: `Escribe una crónica de dos párrafos con estos datos: ${JSON.stringify(datos)}.`,
          },
        ],
      }),
    });
    if (!respuesta.ok) {
      return { texto: cronicaLocal(datos), conIA: false };
    }
    const json = (await respuesta.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const texto = json.choices?.[0]?.message?.content?.trim();
    if (!texto) {
      return { texto: cronicaLocal(datos), conIA: false };
    }
    return { texto, conIA: true };
  } catch {
    return { texto: cronicaLocal(datos), conIA: false };
  }
}
