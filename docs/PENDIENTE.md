# Pendiente y limitaciones conocidas

Estado tras las etapas 0 a 4 y la continuación del 26/12/2026. Lo que falta
se anota aquí de forma honesta; nada de lo listado rompe partidas guardadas.

## Hecho en esta continuación

- **Cantera y cesiones**: hornada de 4 jóvenes por temporada con potencial,
  subida al primer equipo (máximo 25 jugadores) y cesión con tarifa, límite
  de plantilla y vuelta automática al terminar la temporada. Tests Rust y
  E2E.
- **Ojeadores**: búsqueda por posición, edad máxima y potencial mínimo;
  coste fijo de 2 M€, informe con acierto 55-95 % y 2-3 candidatos; al
  fichar, si el ojeador falla el jugador llega con peor valoración y
  potencial. Tests Rust y E2E.
- **Renovaciones**: oferta de salario anual y duración (1-5 años); el
  jugador acepta o se niega según salario esperado, duración, moral y una
  tirada determinista. Una oferta por debajo del 60 % de lo esperado se
  rechaza siempre. Tests Rust (incluido riesgo real con oferta media) y E2E.
- **Inglés completo en las pantallas**: diccionario y reglas aplicados a
  todas las vistas, navegación, avisos y textos nuevos; el idioma se guarda
  en la partida (guardado v3) y se aplica al continuar o importar. Test E2E.
- **Ficha PNG de fichaje** (canvas 1080x1350, español/inglés), **camisetas
  SVG** visibles en el panel y en la plantilla, y **datos externos**:
  `public/data/teams.json` (servido como `data/teams.json`) se carga al
  arrancar con validación y respaldo en los datos incluidos; el service
  worker usa red-primero para `/data/`. Test E2E.
- **Lighthouse** (demo publicada, Lighthouse 12): móvil 98/96/100/100 y
  escritorio 100/96/100/100 en Rendimiento, Accesibilidad, Buenas prácticas
  y SEO. Informes en `docs/lighthouse-mobile.json` y
  `docs/lighthouse-desktop.json`. Se corrigió el contraste de los números
  grandes y una etiqueta accesible de la lista de equipos.

## Fase 4 (contenido)

- **Supercopa de España**: campeón de Liga, campeón de Copa, 2.º y
  subcampeón; semifinales y final a partido único en `engine/src/temporada.rs`.
- **Segunda División**: 22 clubes (3 descendidos + 19 estimados), 42
  jornadas, campeón y tres ascensos (2 directos + playoff 3.º a 6.º); los
  ascendidos se usan en la siguiente temporada.
- **Reglas europeas**: fase de liga de 6 partidos y eliminatorias a ida y
  vuelta (octavos, cuartos, semifinal) más final única.
- **Ventanas y cláusulas**: 4 ventanas (pretemporada, jornadas 18 y 19);
  cláusula de rescisión en el mercado (`buy_release_clause`) y ofertas de
  la IA por jugadores del usuario (`accept_offer`, `reject_offer`), con
  aviso en el panel.
- **Estadios, taquilla y patrocinador**: la taquilla usa aforo × 19 ×
  ocupación × precio de entrada; el patrocinador da una prima del 15 %.
- **Premios**: Balón de Oro, once ideal (4-3-3), máximo goleador, mejor
  portero y mejor joven al cerrar la temporada.
- **Narrativa del motor en inglés**: noticias, rumores, decisiones,
  consecuencias y narración de partido salen en inglés si la partida está
  en inglés (`season.idioma`).
- Tests Rust: cláusula, ofertas, Supercopa, Segunda, premios, inglés y
  aforo/patrocinador. Test E2E 17 de Fase 4.

## Fase 5 (estabilidad)

- **Guardado v4** (clave `laliga-simulator-save-v4`): lee y migra v3, v2 y v1; conserva estadio, aforo, patrocinador, camisetas, escudo, nacionalidad, dorsal, cláusula, sanciones y estadísticas de partido. Tests E2E de migración v1, v2 y v3.
- Tests Rust de compatibilidad: una temporada antigua sin campos nuevos se deserializa con `#[serde(default)]`; casos límite de ofertas (oferta inexistente, plantilla en el mínimo). 73 tests Rust y 18 E2E en verde.

## Fase 6 (diseño y producto)

- **Tokens únicos** en `src/theme.css` (color, tipografía, espaciado, radios, sombras) y capa de componentes en `src/design.css`.
- **Fuentes locales** sin conexión: Manrope (texto) y Barlow Condensed (títulos y cifras) en `src/assets/fuentes/`.
- **Tema claro/oscuro** con botón en la cabecera y preferencia guardada en `laliga-simulator-tema`.
- **Inicio con identidad** (héroe estático también en `index.html` para el LCP).
- **Panel manager**: próximo partido, forma de los últimos 5, mini clasificación, noticias, alertas de ofertas y decisión pendiente.
- **Clasificación** con zonas, escudos y flechas de subida/bajada respecto a la jornada anterior.
- **Campo táctico** con tarjetas arrastrables (orden por línea guardado en el navegador) y **radar** de atributos en la ficha.
- **Partido en directo**: marcador grande, línea de tiempo con iconos SVG, posesión animada, mapa de calor y estadísticas.
- **Animaciones**: cifras que cuentan y confeti si sales campeón; todo se reduce con `prefers-reduced-motion`. Iconos SVG en vez de emojis en logros, palmarés y narración.
- **Móvil primero**: navegación inferior con objetivos >= 44 px, sin desbordes a 360/390/768/1440.
- **WASM diferido**: el motor se carga al empezar o continuar la partida; el inicio pinta antes.
- Lighthouse móvil 99/100/100/100 y escritorio 100/100/100/100.

## Bloque A (carrera y directiva) — hecho

- **Objetivos de la directiva**: puesto en la liga, balance económico (presupuesto al cerrar) y minutos estimados de jugadores sub-21; barras de progreso y medidor de confianza en la pantalla Carrera (`src/views/carrera.ts`, `engine/src/carrera.rs`).
- **Confianza, despido y ofertas de otros clubes**: la confianza sube o baja por resultados y conflictos; con 8 o menos la directiva destituye y llegan hasta 3 ofertas de clubes; al aceptar una, el usuario pasa a entrenar ese club.
- **Vestuario**: capitán y segundo, burbujas por grupo (porteros, defensas, medios, delanteros) con color de moral, conflictos por renovación, minutos o carga y su efecto en la moral (se aplica al cerrar la temporada; se muestra antes).
- **Rueda de prensa**: tipo chat con 3 respuestas y consecuencia visible (moral, confianza y afición); se convoca tras cada jornada y se guarda en noticias.
- **Historial y salón de la fama**: línea de tiempo del club, vitrina de trofeos, leyendas y camisetas retiradas (la del máximo goleador veterano con 32 años o más y 12 goles o más al cerrar la temporada).
- **Guardado v5** (clave `laliga-simulator-save-v5`): lee y migra v4, v3, v2 y v1; los campos nuevos tienen valores por defecto.
- Tests: 79 Rust (6 nuevos de carrera) y 20 E2E (1 nuevo de Bloque A). Capturas `docs/auditoria/bloque-a-*` a 390 y 1440 px en tema oscuro y claro.

## Límites corregidos (antes de los bloques B-F)

- **Arrastre táctil del campo táctico**: las cartas se reordenan con pointer events (dedo o lápiz) además del drag & drop de ratón; el orden se guarda igual. Test E2E en `tests/e2e/fixes.spec.ts`.
- **PNG según el tema**: las fichas de jornada, resumen de temporada y fichaje usan la paleta del tema activo (`src/ui/png.ts`). Test E2E que comprueba el píxel de fondo en oscuro y claro.
- **Auditoría axe**: `scripts/auditoria-axe.mjs` audita 10 vistas en ambos temas a 390 y 1440 px; resultado 0 avisos (ver `docs/AUDITORIA-AXE.md`). Se corrigieron migas como landmark, contraste de la fila propia y opciones activas en tema claro, regiones desplazables accesibles por teclado y nombres accesibles de cartas y botones.
- **Tema claro en móvil**: capturas `docs/auditoria/despues-claro-<vista>-390.png` de inicio, panel, plantilla, mercado, tabla, calendario, historial, Más, carrera y partido.
- **Verificación**: 360/390/768/1440 px en ambos temas sin desbordes ni errores de consola (`scripts/capturas-fixes.mjs`).

## Bloque B (partido y táctica) — hecho

- **Guardado v6** (clave `laliga-simulator-save-v6`): lee y migra v5, v4, v3, v2 y v1; los campos nuevos tienen valores por defecto.
- **Punto 5 · Informe del rival y plan específico (hecho)**: tarjeta en el panel con líneas comparadas (ataque, medio, defensa, portería), forma de los últimos 5, alineación probable desplegable, puntos débiles calculados del rival y 5 planes de partido que modifican los goles esperados solo en esa jornada (`engine/src/tactica.rs`, `informe_rival`, `set_plan_partido`). Tests Rust (5 nuevos) y E2E (`tests/e2e/bloque-b.spec.ts`); capturas `docs/auditoria/bloque-b-informe-rival-*`; axe 0 avisos.
- **Punto 6 · Pizarra avanzada (hecho)**: tarjeta en Plantilla con 4 sliders (Presión, Anchura, Línea defensiva, Balón parado; 0-100, 50 neutro), órdenes individuales por jugador (Equilibrado/Atacar/Defender) y botón de valores neutros (`engine/src/tactica.rs`, `set_pizarra`). Efecto real en goles esperados (multiplicadores acotados a 0,85-1,15 y ±3 % por órdenes); la presión alta añade hasta +5 de cansancio al terminar el partido. Tests Rust (4 nuevos) y E2E; capturas `docs/auditoria/bloque-b-pizarra-*`; axe 0 avisos.
- **Punto 7 · Cambios y ajustes en directo (hecho)**: botón "Abrir cambios y ajustes" en el directo que pausa el reloj y abre un panel inferior deslizante con energía (cansancio), forma y bajas de la plantilla, selección de jugador que sale y entra (solo disponibles) y ajuste táctico (Equilibrado/Ofensivo/Defensivo). Al aplicar, el motor conserva goles y narración hasta ese minuto y vuelve a simular solo el tramo restante con el once y el ajuste nuevos (`engine/src/directo.rs`, `ajustar_partido_directo`); el directo se re-sincroniza y el resultado se guarda. Tests Rust (4 nuevos) y E2E; capturas `docs/auditoria/bloque-b-cambios-directo-*`; axe 0 avisos.
- **Punto 8 · Repetición 2D (hecho)**: sección en la pantalla de partido con un selector de momentos (todos los goles y penaltis y hasta 4 ocasiones, máximo 10), campo SVG con 22 jugadores, trayectoria del balón, marcador del momento y controles de reproducción (Reproducir/Pausar y 1x/2x). Los datos son deterministas (`engine/src/replay.rs`, `replay_partido`) y `prefers-reduced-motion` muestra el fotograma final sin animar. Tests Rust (3 nuevos) y E2E; capturas `docs/auditoria/bloque-b-repeticion-2d-*`; axe 0 avisos.
- **Añadido después**: botón "Ver último partido" en el panel y test E2E del estado vacío de la repetición 2D (`tests/e2e/bloque-b.spec.ts`, caso "B8: estado vacío...").
- Resumen del bloque: 95 tests Rust y 27 E2E en verde; guardado v6 migra v5, v4, v3, v2 y v1; capturas de los 4 puntos a 390 y 1440 px en ambos temas; axe 0 avisos; Lighthouse final en la demo: móvil 96/100/100/100 y escritorio 99/100/100/100.

## Bloque C (club, lesiones y cuerpo técnico) — en curso

- **Guardado v7** (clave `laliga-simulator-save-v7`): lee y migra v6, v5, v4, v3, v2 y v1; los campos nuevos tienen valores por defecto.
- **Punto C1 · Lesiones por tipo, recaídas y cuerpo médico (hecho)**: las lesiones del equipo del usuario se registran con tipo (golpe, muscular, esguince o rotura fibrilar según su duración), jornadas totales y marca de recaída; si el jugador se lesiona otra vez poco después de volver, es una recaída de la misma lesión y suma jornadas (`engine/src/club.rs`, `procesar_lesiones_jornada`, `procesar_recuperacion`). El cuerpo médico (nivel 0-3, 2/4/7 M€ del presupuesto de fichajes) acorta la baja un 10 % por nivel, da un 10 % de opciones de recuperación extra por jornada y reduce la ventana de recaída; `get_club` y `mejorar_staff`. Tarjetas en Plantilla ("Lesiones y parte médico" y "Cuerpo técnico y médico"), tipo y recaída en el parte médico del panel y noticia de lesión. Tests Rust (6 nuevos) y E2E; capturas `docs/auditoria/bloque-c-lesiones-medico-*`, `bloque-c-cuerpo-medico-*` y `bloque-c-repeticion-2d-vacia-*` (estado vacío del punto 0); axe 0 avisos.
- **Punto C2 · Entrenamiento individual con mentor (hecho)**: en Plantilla se elige foco (ataque, defensa, físico; portería solo para porteros) y mentor veterano (28 años o más de la misma plantilla) para cada joven (sub-24). Cada jornada, un joven sano con foco suma una sesión con probabilidad 18 % (32 % con mentor válido): mejora tiro/regate, defensa o físico/ritmo según el foco y cada dos sesiones sube su valoración (portería sube valoración directamente), con tope 99 y ajuste de valor de mercado; `aplicar_entrenamientos`, `fijar_entrenamiento`, `fijar_mentor`, `get_club`. Foco, mentor y sesiones se guardan en la temporada v7 y se sanean al cambiar de plantilla; el cuerpo técnico y los entrenamientos pasan a la siguiente temporada y se reinician al cambiar de club. Tests Rust (5 nuevos) y E2E; capturas `docs/auditoria/bloque-c-entrenamiento-*`; axe 0 avisos.
- **Punto C3 · Cuerpo técnico completo (hecho)**: se contratan y mejoran los cuatro roles (nivel 0-3) con el presupuesto de fichajes: cuerpo médico (2/4/7 M€), entrenador de porteros (2/4/6 M€), preparador físico (2/4/6 M€) y analista (2/4/7 M€). Efectos por jornada en el equipo del usuario: porteros +nivel de forma (tope 100), plantilla −nivel de cansancio; el analista multiplica las ocasiones propias por 1 + 0,015·nivel y las rivales por 1 − 0,01·nivel en `tactica::mods_usuario`. El informe del rival muestra la probabilidad estimada de victoria (0-100 %) calculada con Poisson a partir de las líneas de fuerza y los modificadores (`probabilidad_victoria`, campo `probabilidadVictoria`). Tests Rust (3 nuevos) y E2E; capturas `docs/auditoria/bloque-c-cuerpo-tecnico-*` y `bloque-c-informe-probabilidad-*`; axe 0 avisos.
- **Bloque C completo**: guardado v7, 109 tests Rust y 31 E2E en verde, Lighthouse móvil 97/100/100/100 y escritorio 100/100/100/100.

## Bloque D (mercado, instalaciones, selección y otras ligas) — hecho

- **Guardado v8** (clave `laliga-simulator-save-v8`): lee y migra v7, v6, v5, v4, v3, v2 y v1; los campos nuevos tienen valores por defecto.
- **Punto D1 · Mercado con agentes, cláusula de recompra, porcentaje de reventa y trueques (hecho)**: se contrata un agente por posición (2 M€ por temporada) con 10 % de descuento en el precio de compra de esa posición. Al vender a un jugador de 23 años o menos se crea una cláusula de recompra (1,5 veces el precio, válida 2 temporadas) que se puede ejecutar desde Mercado; al vender a uno de 25 o menos se guarda un 10 % de una futura reventa que se cobra cuando el jugador se traspasa entre clubes de la IA. El trueque ofrece un jugador propio más dinero por un jugador rival; el rival acepta si recibe al menos el 95 % del valor. Tarjeta «Agentes y trueques» en Mercado; `get_mercado_extra`, `contratar_agente`, `ejecutar_recompra`, `ejecutar_trueque`. Tests Rust (3 nuevos) y E2E; capturas `docs/auditoria/bloque-d-mercado-agentes-*`; axe 0 avisos.
- **Punto D2 · Inversión en estadio y ciudad deportiva a varias temporadas con ilustración SVG que crece (hecho)**: tres niveles por instalación con coste 15/25/40 M€ (estadio) y 10/18/28 M€ (ciudad), obras de 1/2/2 temporadas que avanzan al cambiar de temporada. El estadio suma aforo al terminar cada nivel (+4.000/+9.000/+16.000); la ciudad deportiva suma +2 % de probabilidad de sesión de entrenamiento por nivel y +2 de potencial a los canteranos nuevos. Tarjeta «Estadio y ciudad deportiva» en Plantilla con ilustración SVG (`inversion-svg`) cuyas gradas y edificios aparecen con cada nivel terminado. `get_inversiones`, `invertir_obra`. Tests Rust (2 nuevos) y E2E; capturas `docs/auditoria/bloque-d-inversiones-*`; axe 0 avisos.
- **Punto D3 · Selección nacional con convocatorias y riesgo de lesión (hecho)**: cuatro ventanas por temporada (jornadas 8, 16, 26 y 34); hasta 3 jugadores sanos del usuario con valoración ≥ 78 y nacionalidad conocida son convocados. Cada convocado tiene un riesgo estimado de lesión de 6 % + 0,1 % por punto de cansancio (tope 35 %); si se cumple, causa 1-3 jornadas de baja con tipo de lesión. Los no lesionados suman +2 de forma. Se guarda convocatoria actual, historial y ventanas procesadas; la selección se limpia al cambiar de temporada salvo el historial. Tarjeta «Selección nacional» en Plantilla; `get_seleccion`, noticia de convocatoria. Tests Rust (2 nuevos) y E2E; capturas `docs/auditoria/bloque-d-seleccion-*`; axe 0 avisos.
- **Punto D4 · Otras ligas (Premier League, Serie A, Bundesliga y Ligue 1) para competiciones europeas (hecho)**: 32 clubes (8 por liga) con nivel estimado; los rivales de la fase de liga, eliminatorias y final europeas salen de esas cuatro ligas de forma determinista. Todos los datos van marcados como estimados (`estimado: true`, nota en la interfaz y sello «Estimado» por liga). La tarjeta «Otras ligas (datos estimados)» está en Más y los rivales europeos se listan con su liga en Competiciones. `get_ligas`, campos `rivales` y `estimado` en `Continental`. Tests Rust (2 nuevos, incluido el de 10 temporadas) y E2E; capturas `docs/auditoria/bloque-d-continente-*` y `bloque-d-otras-ligas-*`; axe 0 avisos.
- **Simulación de economía a 10 temporadas**: test Rust `diez_temporadas_economia_no_se_rompe` con semillas 7, 2026 y 99 (equipos rma, bet y bar) jugando 10 temporadas con entrenamiento y obras. Resultado: masa salarial máxima 0,33/0,54/0,38 del tope, presupuesto siempre entre 40 y 948 M€, 98-113 lesiones en 10 temporadas (máximo 16 por temporada) y 0 deuda en todos los clubes.
- **Bloque D completo**: guardado v8, 118 tests Rust (9 nuevos de Bloque D) y 36 E2E en verde, Lighthouse móvil 98/100/100/100 y escritorio 100/100/100/100, axe con 0 avisos, capturas a 390/1440 en ambos temas (20 archivos `bloque-d-*`).

## Bloque G (rediseño, modos, escudos y estilo copero) — en curso

- **Punto 0 · Tablas sin solapes (hecho)**: la tabla de plantilla usa rejilla con anchos mínimos por columna (`--col-edad`, `--col-val`, `--col-forma`, `--col-cans`, `--col-valor`), números a la derecha y cabeceras con abreviaturas (`Edad`, `Val`, `Forma`, `Cans.`, `Valor`). En móvil (<760 px) cada jugador es una tarjeta de dos líneas con etiquetas visibles y el botón «Vender» pasa a icono de 44×44 con etiqueta accesible (`aria-label="Vender a …"`). Revisadas clasificación (columnas secundarias ocultas <560 px y aviso «Desliza para ver…»), mercado, cantera, ojeadores, calendario, comparador y resto de listas. Botones de cabecera a 44 px. Test E2E `G0` en `tests/e2e/bloque-g.spec.ts` (sin texto cortado, solapes ni desbordes a 360/390/768/1440), capturas `docs/auditoria/bloque-g-{plantilla,clasificacion,mercado}-*` y axe 0 avisos.

- **Punto 2 · Escudos reales (hecho)**: los 20 escudos de LaLiga 2026-27 descargados de Wikimedia (origen y licencia por club en `docs/ESCUDOS.md`), en `public/escudos/<id>.svg|png` y referenciados desde `escudoArchivo` en `teams.json` (ambos). PNG de 256 px con transparencia para Betis, Getafe y Sevilla. Carga diferida (`loading=lazy`), `alt` con el nombre, tamaño fijo del contenedor (sin saltos) y respaldo procedural restaurado si la imagen falla. Service worker v4 con precache de los 20 escudos y red-primero para `/escudos/`. Los 22 clubes de Segunda siguen con escudo procedural y están listados como faltantes en `docs/ESCUDOS.md`. Tests: Rust (1 nuevo, `escudoArchivo` con defecto), `validate:data` (archivo+manifiesto) y E2E `G2`; capturas `docs/auditoria/bloque-g-escudos-*` y `bloque-g-escudos-tabla-*`.

- **Punto 3 · Inicio y nueva partida (hecho)**: héroe con estadio SVG propio y botones «Nueva carrera», «Continuar», «Retos» y «Ajustes»; asistente en 5 pasos visibles (entrenador y nacionalidad, liga y club con buscador, filtro y ficha rápida con estrella, presupuesto, estadio y objetivo; dificultad fácil/normal/difícil/leyenda; modo de juego; resumen con semilla). Presentación de la directiva en el panel la primera vez, guía de 5 pasos omitible y varias partidas guardadas (copias con escudo, temporada y jornada, con borrar y duplicar). Motor: `configurar_carrera` aplica entrenador, dificultad (presupuesto, moral y fuerza de la IA vía `tactica`) y modo; campos nuevos en `Season` con `serde(default)` y validación en TS. Tests Rust (7 nuevos de `modos`), E2E `G3`/`G3b` y capturas `docs/auditoria/bloque-g-{inicio,panel}-*`.
- **Punto 4 · Modos de juego (hecho)**: reto desde Segunda (liga jugable de 20 clubes con plantillas ficticias generadas), salvar al equipo (10 jornadas adelantadas y descenso forzado), solo cantera (bloqueo de fichajes en motor: mercado, cláusula, recompra, trueque y ojeos, con aviso visible en Mercado), presupuesto cero, leyenda (dificultad máxima y sin guardado manual/exportación, con nota en el panel), reto diario/semanal con enlace compartible (`?reto=diario&equipo=…&semilla=…`, botón «Copiar enlace del reto» en Más) y ranking local, y torneo rápido de 16 jugable desde el panel. Cada modo tiene objetivo, resultado en fin de temporada («Resultado del modo»), logro al cumplirlo y récord personal por modo en Más. Tests Rust (7 de `modos`) y E2E `G4`/`G4b`/`G4c`; capturas `docs/auditoria/bloque-g-{torneo,cantera}-*`.

- **Punto 5 · Jugabilidad general (hecho)**: calendario con filtros (liga, copa, Europa, torneo) y escudos en las filas; «Simular hasta el próximo partido» (se queda en el panel) y simulación por tandas con pausa y resumen; resumen de jornada con todos los resultados, goleadores y jugador de la jornada; rankings de goleadores, asistentes (nuevo campo `asistente` en los eventos del motor) y porteros (porterías a cero); ficha completa con goles/asistencias de la temporada, lesión con tipo y gráfica de valor de mercado (`valorHistorial` por jugador); comparador de dos equipos además del de jugadores; bandeja de notificaciones con filtros (noticias, ofertas, avisos) y marcar leído; dificultad ajustable en Más; calibración de 10 temporadas en `docs/CALIBRACION.md`. Tests Rust (3 nuevos: asistencias, historial y calibración) y E2E `G5`/`G5b`; capturas `docs/auditoria/bloque-g-{resumen,rankings}-*`.

- **Punto 6 · Diseño fino y microinteracciones (hecho)**: tokens de movimiento en `theme.css` (`--ease-out`, duraciones) y respuesta al pulsar (`scale(0.97)` en 120 ms, solo propiedades con nombre), elevación de tarjetas solo con ratón fino, listas con entrada escalonada breve, cortinilla con el escudo entre pantallas (decorativa, respeta `prefers-reduced-motion`), personalización (acento, densidad compacta/cómoda, tamaño de texto, alto contraste y vibración opcional de los botones principales) guardada en el navegador, búsqueda global con Ctrl+K (jugadores, equipos y pantallas), atajos de teclado en escritorio (1-7 y S) y gesto de deslizamiento lateral en móvil, ilustraciones SVG propias para estados vacíos, modo retransmisión en el directo (marcador grande, rótulo de gol y ticker de resultados) y foco visible reforzado. Auditoría `break-ui` final en `docs/BREAK-UI-G.md`: se corrigieron el desborde de la tabla del comparador y de los `<select>` con nombres largos. Tests: E2E `G6` y capturas `docs/auditoria/bloque-g-tv-*`; axe y Lighthouse en la verificación final.

- **Punto 1 · Estilo copero (hecho, con inferencias)**: investigación en `docs/REFERENCIA-COPERO.md` (fuentes públicas de copero.games, copero.net y Google Play; no se pudieron ver capturas ni abrir la app). Tokens nuevos en `src/theme.css` (`--exito`, `--aviso`, `--peligro`, degradados y sombras) y estilos en `src/design.css`: píldoras de estado (`.pill`), tarjetas degradadas, cabeceras condensadas y cifras destacadas. Home tipo manager en el panel: resumen del club (escudo, nombre, temporada/jornada, puesto, puntos y presupuesto), próximo partido destacado con rival, localía y hora estimada, accesos rápidos grandes (Plantilla, Táctica, Mercado, Calendario, Clasificación, Finanzas, Club), alertas con insignias y noticias con etiqueta. Cabecera fija con píldora de presupuesto. Pantalla de partido con escudos a ambos lados del marcador y barra de progreso de eventos. Arreglado el acento del club casi blanco en tema claro. Capturas `docs/auditoria/bloque-g-{home,partido}-*`; axe 0 avisos.

- **Bloque G completo (27/12/2026)**: Puntos 0-6 hechos, cada uno con commit, push y deploy en verde verificados en la demo. Resumen final: 129 tests Rust y 46 E2E en verde en CI, `validate:data` OK, axe 0 avisos/0 graves en la demo, sin desbordes a 360/390/768/1440 px en ambos temas (`scripts/capturas-fixes.mjs` sobre la demo) y Lighthouse móvil 96/100/100/100 · escritorio 100/100/100/100 (informes en `docs/lighthouse-*.json`). Guardado v8 migrable desde v1-v7 (los campos de G tienen defectos). Limitaciones propias de G: la Segunda jugable usa plantillas ficticias generadas (no reales) y una sola temporada (al ascender, la siguiente temporada vuelve a los datos de Primera); los escudos de Segunda siguen procedurales (lista en `docs/ESCUDOS.md`); el wizard muestra los 5 pasos en orden en una sola página (no oculta pasos) para mantener los flujos existentes; el modo TV y los gestos se prueban en Chromium, sin dispositivo real.

## Bloques E a F — pendientes

No se han implementado. El Bloque G Punto 6 ya cubrió de la antigua lista F: microinteracciones, cortinilla, personalización, atajos/búsqueda global, ilustraciones, modo retransmisión y auditoría axe. Queda pendiente, con los mismos requisitos (tests Rust y E2E, textos es/en, capturas y deploy):
- **Bloque E**: multijugador asíncrono, logros/cromos/álbum, exportar con código corto y QR, catalán/portugués/francés y modo mods. (Los retos con semilla compartible y enlace ya existen en G Punto 4.)
- **Bloque F (resto)**: accesibilidad avanzada más allá de lo cubierto en G6 (p. ej. auditoría con lector de pantalla real y tamaños de texto del sistema).


## Limitaciones que siguen

### Motor y juego

- **Bloque D**: los agentes, recompra, reventa, trueques, inversiones y convocatorias son reglas del juego ficticias o estimadas (ver `docs/DATOS.md`); los agentes y el mercado avanzado solo los usa el equipo del usuario; las obras avanzan una temporada al cerrar cada temporada (no hay obra dentro de la misma temporada); la selección convoca solo jugadores del equipo del usuario y no simula partidos internacionales; los clubes y niveles de las otras ligas están estimados sin fuente verificada y no tienen plantillas propias (los rivales europeos se generan con su nivel).
- **Club (Bloque C)**: los tipos de lesión son ficticios (regla determinista, no diagnóstico médico); el detalle de lesiones, recaídas, entrenamiento y cuerpo técnico solo se aplica al equipo del usuario (la IA no contrata staff ni entrena jóvenes); la probabilidad de victoria es una estimación Poisson simplificada (medias calculadas con las líneas de fuerza), no una predicción real; el mentor y el foco se eligen por jugador y no por sesión.
- **Carrera (Bloque A)**: los minutos de cantera son una estimación del juego (jugadores sub-21 disponibles × 9 minutos por jornada); la confianza cambia por resultado y conflictos, no por cada decisión táctica; el despido no termina la partida: si no se acepta otra oferta, se sigue con el mismo club hasta final de temporada.
- **Competiciones**: la Copa del Rey es eliminatoria única; las europeas
  tienen fase de liga de 6 partidos y eliminatorias a ida y vuelta con
  rivales sintéticos (no hay sorteo real ni coeficientes UEFA).
- **Segunda División**: el usuario no puede entrenar en Segunda; la
  categoría se simula al cerrar la temporada y los clubes son estimados.
  El playoff es 3.º-6.º y 4.º-5.º a partido único.
- **Partido en directo**: la narración se calcula con el resultado y luego
  se revela; no se simula en tiempo real.
- **Cesiones**: en caso de descenso del equipo del usuario los cedidos no
  vuelven (el club se regenera como ascendido). No se puede recuperar un
  cedido antes de final de temporada.
- **Finanzas**: ingresos estimados de temporada completa; no hay
  movimientos contables jornada a jornada.
- **Cantera**: el potencial se muestra siempre estimado al 100 % (no hay
  margen de error como en los ojeos); los canteranos no progresan mientras
  están en la cantera dentro de la misma temporada.

### Producto y técnica

- **Datos**: `src/data/teams.json` (incluido, usado por tests y validación)
  y `public/data/teams.json` (externo, usado por la app) deben mantenerse
  sincronizados con `npm run sync:data` si se edita el primero; editar solo
  el segundo actualiza la app sin recompilar.
- **PNG**: las fichas de jornada, resumen de temporada y fichaje se generan
  con canvas; el resumen de fin de temporada sigue en español.
- **Asistente IA**: las crónicas usan plantillas locales o el modelo con la
  clave del usuario; no genera noticias ni decisiones.
- **Reto diario**: el ranking es local del navegador, sin servidor.
- **Accesibilidad**: Lighthouse da 100 en Accesibilidad; no se ha auditado con lector de pantalla real. El tema claro se revisa a mano.
- **Navegadores**: probado en Chromium con Playwright; sin prueba en Firefox,
  Safari ni dispositivos físicos.
- **Tema claro**: disponible en todas las pantallas actuales, con capturas de móvil en tema claro.
- **Arrastre táctil**: el campo táctico admite dedo y ratón; no hay desplazamiento automático al arrastrar cerca del borde de la pantalla.

### Verificacion final (demo publicada, 27/12/2026)

- Lighthouse movil 96/100/100/100 y escritorio 100/100/100/100; axe con 0 avisos y 0 graves sobre la demo; sin desbordes a 360/390/768/1440 px en ambos temas (`scripts/capturas-fixes.mjs` FIXES OK) y flujo completo sin errores de consola ni 404 (`scripts/verificar-demo.mjs`: «Demo verificada sin errores»).
- 129 tests Rust, 46 E2E y `npm run validate:data` en verde.
