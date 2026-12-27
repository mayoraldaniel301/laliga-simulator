# Simulador de LaLiga

Juego web de simulación de una liga de fútbol: eliges un equipo, simulas las
38 jornadas, fichas y vendes jugadores en las ventanas de mercado, gestionas
la forma, el cansancio y las lesiones de tu plantilla, y encadenas temporadas
con ascensos, descensos, premios y progresión de jugadores.

Demo: https://mayoraldaniel301.github.io/laliga-simulator/

## Funcionalidades

- **Tácticas**: formaciones 4-3-3, 4-4-2, 3-5-2 y 4-2-3-1 (cambian la
  alineación titular) y estilos equilibrado, presión, posesión y
  contraataque (modifican los goles esperados). Todo con efecto medido y
  tests en Rust.
- **Partido en directo**: narración minuto a minuto con goles, ocasiones,
  tarjetas, penaltis fallados, cambios y lesiones; velocidad 1x/2x/4x y
  botón para saltar al final.
- **Competiciones**: Copa del Rey en eliminatorias (ronda previa, octavos,
  cuartos, semifinal y final) y Champions, Europa League o Conference para
  los seis primeros, con premios. Los rivales europeos son clubes
  sintéticos.
- **Directiva y finanzas**: ingresos estimados de taquilla, patrocinio,
  derechos de TV y salarios; objetivo de temporada y confianza de la
  directiva, que cambia al cerrar la temporada.
- **Narrativa**: decisiones con porcentaje de éxito y consecuencias reales
  en moral, confianza y presupuesto; noticias y rumores sin repetir
  plantilla en la temporada; capitán y jugadores descontentos que piden
  salir. La moral modula la forma del equipo.
- **Asistente IA opcional**: crónicas con plantillas locales por defecto;
  si pegas tu propia clave de API en Más → Ajustes (se guarda solo en tu
  navegador), se usa un modelo de lenguaje. Sin claves en el repositorio.
- **Cantera y cesiones**: hornada de jóvenes con potencial cada temporada,
  subida al primer equipo, cesión con tarifa y vuelta automática al
  terminar la temporada.
- **Ojeadores**: búsqueda de talentos por posición, edad máxima y
  potencial mínimo; cuesta 2 M€, el informe tiene un porcentaje de acierto
  y, si falla, el jugador llega peor de lo anunciado.
- **Renovaciones**: oferta de salario y duración; el jugador puede negarse
  según lo que espera cobrar, los años, la moral y una tirada determinista.
- **Producto**: logros, sala de trofeos, récords históricos, comparador
  de jugadores, reto diario con semilla fija y ranking local, guardado
  v8 con migración de partidas v1 a v7 e idioma guardado en la partida,
  español e inglés en todas las pantallas, escudos reales de Primera
  (con respaldo procedural) y camisetas SVG procedurales, ficha PNG de
  fichaje y datos de jugadores cargados desde
  un JSON externo actualizable (`public/data/teams.json`).
- **Bloque G (rediseño copero, modos y escudos reales)**: inicio con
  identidad y asistente de nueva carrera en 5 pasos (entrenador, club con
  buscador y ficha rápida, dificultad, modo y resumen), guía rápida omitible,
  varias partidas guardadas con copia/duplicado/borrado, escudos reales de
  los 20 clubes de LaLiga (Wikimedia, con origen y licencia en
  `docs/ESCUDOS.md`; respaldo procedural si fallan), 8 modos de juego
  (clásica, reto desde Segunda jugable, salvar al equipo en descenso, solo
  cantera, presupuesto cero, leyenda sin guardado manual, reto diario con
  enlace compartible y torneo rápido de 16), calendario con filtros,
  rankings de goleadores/asistentes/porteros, comparador de equipos,
  bandeja de notificaciones, búsqueda global (Ctrl+K), personalización
  (acento, densidad, texto, contraste, háptica) y modo retransmisión TV.
- **Simulación en un Web Worker**: una temporada completa se calcula fuera del
  hilo principal (unos 100 ms en un portátil normal; el panel muestra el
  tiempo de la última simulación) con botón para simularla al instante.
- **PWA instalable y modo offline**: manifest, service worker con caché del
  shell y de los recursos y iconos 192/512. Se puede instalar desde el
  navegador y abrir sin conexión tras la primera visita.
- **Motor de partidos con Poisson**: los goles esperados salen de la fuerza
  de cada equipo (ataque, medio y defensa desde su mejor once), con ventaja
  de local y una media de ~2,6 goles por partido. Todo es determinista por
  semilla.
- **Temporada de 38 jornadas**: calendario completo ida y vuelta, simula
  jornada a jornada y clasificación con zonas (Champions, Europa League,
  Conference League y descenso) y desempates.
- **Mercado de fichajes**: precio según valor de mercado, edad, valoración y
  contrato; presupuesto y tope salarial; ventanas de verano e invierno y
  fichajes de IA entre equipos. Puedes comprar y vender (con confirmación).
- **Realismo**: forma y cansancio por jugador que modifican la valoración
  efectiva, lesiones leves, medias y graves, rotaciones automáticas y
  alineaciones sin lesionados.
- **Progresión**: ajustes de valoración a mitad y final de temporada, premios
  económicos por posición, retiros, renovaciones, ascensos y descensos entre
  temporadas.
- **Guardado**: guardado automático en el navegador tras cada jornada y
  fichaje, continuidad entre sesiones, exportación/importación a JSON con
  validación de versión y resumen de fin de temporada con descarga en PNG.

## Arquitectura

El proyecto se divide en dos capas que se comunican con JSON:

- **Rust + WebAssembly (`engine/`)**: el motor del juego. Calcula la fuerza
  de los equipos, simula partidos (Poisson con generador propio sembrado),
  lleva la temporada, el mercado, el realismo (forma, cansancio, lesiones,
  alineaciones) y el cierre de temporada (premios, progresión, retiros y
  ascensos/descensos). Se compila con `wasm-pack` y se exporta a JavaScript.
- **TypeScript + Vite (`src/`)**: la interfaz. Carga los datos de los 20
  equipos, mantiene el estado de la aplicación, pinta las pantallas
  (Inicio, Panel, Plantilla, Mercado, Tabla, Calendario, Historial y Fin de
  temporada), guarda la partida en `localStorage` y llama al motor WASM
  pasándole el estado de la temporada en JSON.

Los datos de equipos y jugadores incluidos viven en `src/data/teams.json`
(validadas con `npm run validate:data`). Al arrancar, la app intenta cargar
`public/data/teams.json` (servido como `data/teams.json`); si existe y es
válido, se usan esos datos, de modo que se pueden actualizar sin recompilar.
`npm run sync:data` copia los datos incluidos al JSON externo. Una vez
empezada la partida, los datos viven en el estado de la temporada que viaja
entre TypeScript y Rust.

## Lighthouse

Puntuaciones medidas con Lighthouse 12 sobre la demo publicada
(informes en `docs/lighthouse-mobile.json` y `docs/lighthouse-desktop.json`):

| Categoría        | Móvil | Escritorio |
| ---------------- | ----- | ---------- |
| Rendimiento      | 96    | 100        |
| Accesibilidad    | 100   | 100        |
| Buenas prácticas | 100   | 100        |
| SEO              | 100   | 100        |

Todas las categorías están por encima de 90 en móvil y escritorio.

## Dependencias

- **Producción**: ninguna. Rust/WASM y TypeScript puro; los estilos son CSS.
- **Desarrollo**: Vite (compilación, justificación: ya estaba en el proyecto),
  TypeScript, tsx (validar datos), vite-plugin-wasm (cargar el WASM) y
  `@playwright/test` (nuevo, solo desarrollo: tests end-to-end del flujo
  completo, PWA, offline y desbordamiento en 3 anchos). No se añade ninguna
  librería de interfaz ni de gráficos: las fichas PNG se dibujan con canvas.
- **Rust**: `wasm-bindgen`, `serde` y `serde_json` (ya estaban).

## Requisitos

- **Node.js** 20 o superior (incluye npm).
- **Rust** con `cargo` y `rustup`:
  <https://www.rust-lang.org/tools/install>
- Target de WebAssembly (una sola vez):

  ```bash
  rustup target add wasm32-unknown-unknown
  ```

- **wasm-pack**: <https://rustwasm.github.io/wasm-pack/installer/>
  (en Windows también con `cargo install wasm-pack`).

## Instalación

```bash
npm install
npm run build:wasm
```

El segundo comando compila el motor Rust a WebAssembly en `engine/pkg/`
(hay que repetirlo cuando cambies código Rust).

## Desarrollo

```bash
npm run dev
```

Abre la dirección que muestra Vite (por defecto http://localhost:5173).
En local la app se sirve desde `/`; para GitHub Pages se usa la variable
`VITE_BASE=/laliga-simulator/`.

## Scripts

| Script                  | Qué hace                                             |
| ----------------------- | ---------------------------------------------------- |
| `npm run dev`           | Arranca Vite en desarrollo.                          |
| `npm run build:wasm`    | Compila el motor Rust a WASM con wasm-pack.          |
| `npm run build`         | Compila el WASM, comprueba tipos (`tsc`) y genera `dist/`. |
| `npm run validate:data` | Valida equipos y jugadores de `teams.json`.          |
| `npm run preview`       | Sirve `dist/` para probar la compilación.            |
| `npm run test:e2e`      | Tests end-to-end con Playwright (requiere `dist/`).  |
| `npm run icons`         | Regenera los iconos PNG de la PWA.                   |
| `npm run sync:data`     | Copia `src/data/teams.json` a `public/data/teams.json`. |
| `node scripts/auditoria.mjs` | Capturas de auditoría a 390, 768 y 1440 px.     |
| `node scripts/medir.mjs` | Mide la simulación de una temporada en el worker.  |

## Tests

```bash
cargo test --manifest-path engine/Cargo.toml
npm run validate:data
npm run build:wasm
npm run build
```

En GitHub, cada push a `main` ejecuta los mismos comandos y publica la web
en GitHub Pages (`.github/workflows/deploy.yml`), y cada pull request los
ejecuta en CI (`.github/workflows/ci.yml`).

## Proyecto no oficial

Este es un **proyecto no oficial** hecho por aficionados y para practicar.
No está afiliado, patrocinado ni respaldado por LaLiga, la RFEF, la UEFA ni
ningún club. Los escudos de los 20 clubes de Primera proceden de Wikimedia
Commons (origen y licencia por club en `docs/ESCUDOS.md`; son marcas de cada
club y se muestran sin ánimo comercial, con escudo procedural de respaldo).
Las camisetas siguen siendo SVG generados por código.

## Aviso sobre los datos

Los nombres de equipos y jugadores, valoraciones, precios y salarios son
**aproximados** y sirven solo para jugar. Este es un proyecto de práctica
**no oficial**, sin afiliación con LaLiga ni con ningún club.

## Capturas (Bloque G)

Inicio con el héroe y la guía rápida:

![Inicio del Bloque G](docs/auditoria/bloque-g-inicio-1440-oscuro.png)

Panel tipo manager con escudos reales:

![Panel con escudos reales](docs/auditoria/bloque-g-escudos-390-oscuro.png)

Modo retransmisión en el partido en directo:

![Modo TV en el directo](docs/auditoria/bloque-g-tv-1440-oscuro.png)

## Roadmap

- Mejorar la IA de mercado y las alineaciones.
- Resumen de fin de temporada más detallado.
- Competiciones adicionales y guardado en la nube.

## Licencia

MIT. Consulta el archivo `LICENSE`.
