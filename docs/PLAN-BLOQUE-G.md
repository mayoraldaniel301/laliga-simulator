# Bloque G — Rediseño completo, modos de juego, escudos reales y estilo copero — Implementation Plan

**Estado (27/12/2026): COMPLETADO.** Puntos 0-6 implementados, cada uno con commit, push y deploy en verde; verificación final sobre la demo en `docs/AUDITORIA.md` (129 Rust, 46 E2E, axe 0, Lighthouse móvil 96 / escritorio 100). Las casillas de abajo quedan como registro del plan original.

**Goal:** Completar los Puntos 0–6 del Bloque G (P0/P1 ya commiteados; P2 descargado sin commitear) con commit, push y deploy en verde por punto, verificando la demo publicada.

**Architecture:** Incremental sobre v8 (sin bump: campos nuevos con `serde(default)` en Rust y valores por defecto al validar en TS). Motor: módulo nuevo `engine/src/modos.rs` (`configurar_carrera`, modos, torneo rápido, dificultad en `tactica::mods_usuario`). UI: wizard en `src/views/inicio.ts`, personalización/búsqueda/comparador/notificaciones en `src/views/mas.ts`, tokens/componentes solo en `src/theme.css`/`src/design.css`. Textos es/en en `src/i18n.ts` (unslop: frases cortas y naturales en ambos idiomas).

Decisiones de diseño (brainstorming: el encargo ya fija el diseño; no se abre consulta):
- Wizard paso a paso con las 5 secciones visibles en orden y navegación por anclas + botones Siguiente: mantiene compatibilidad con los E2E existentes (`.equipo-row` + «Empezar temporada») sin esconder pasos.
- Reto desde Segunda: liga jugable de 20 clubes de Segunda con plantillas generadas en el motor (ficticias, marcadas), objetivo ascenso (top 2). No se finge que son las plantillas reales.
- Salvar al equipo: se adelantan 10 jornadas y los resultados del usuario en ellas se fijan como derrotas, de modo que empieza en descenso de verdad.
- Torneo rápido: cuadro de 16 jugable desde el panel con motor de partidos existente, independiente de la liga.
- Varias partidas: ranuras en `localStorage` (`laliga-simulator-slot-<id>`) con índice; la partida principal v8 sigue siendo la ranura por defecto (compatibilidad total).

**Tech Stack:** Rust/WASM (wasm-pack), TypeScript, Vite, Playwright, axe, Lighthouse, GitHub Pages.

**Spec:** encargo del usuario «BLOQUE G» (Puntos 0–6) + `docs/PENDIENTE.md`.

## Global Constraints

- Guardado migrable v8 desde v1–v7 con `serde(default)`; ningún campo nuevo rompe partidas viejas.
- Solo tokens de `src/theme.css` y componentes de `src/design.css`; lo que falte se añade ahí.
- Tema claro/oscuro, contraste AA, es/en, `prefers-reduced-motion` respetado.
- Móvil primero: objetivos ≥44 px, sin desbordes a 360/390/768/1440 px.
- Lighthouse ≥90 móvil/escritorio, accesibilidad 100, axe 0 avisos.
- Cada punto: tests Rust y E2E, capturas 390/1440 en ambos temas en `docs/auditoria/bloque-g-*`, commit+push+deploy verificado.
- Nada inventado como real: lo estimado/ficticio se marca en `docs/DATOS.md`.

## Review Focus

- Una partida v1–v7 sin campos nuevos debe cargar y jugar (validadores TS + `serde(default)`).
- Un escudo que falla (404/red) debe volver al procedural, nunca dejar hueco ni quitar el elemento.
- Modo Solo cantera / Presupuesto cero no deben poder fichar pagando (bloqueo en motor, no solo en UI).
- Leyenda no debe ofrecer guardado manual; el automático tras cada jornada sigue funcionando.
- El wizard con valores por defecto debe poder terminar una partida con un clic en «Empezar temporada» (compatibilidad E2E).

---

### Task P0/P1 (hechos, referencia)
Ya commiteados (`639fdbd`, `bab2fa1`): rejilla de plantilla, Vender accesible, estilo copero, home manager. No se rehacen.

### Task P2: Escudos reales
**Files:** `public/escudos/*`, `public/escudos/manifest.json`, `docs/ESCUDOS.md`, `public/data/teams.json`, `src/data/teams.json`, `src/types.ts`, `src/storage.ts`, `src/ui/escudo.ts`, `public/sw.js`, `engine/src/models.rs`, `scripts/validate-data.ts`, `tests/e2e/bloque-g.spec.ts` (G2), `scripts/capturas-bloque-g.mjs` (g2).
**Produces:** `Team.escudoArchivo` en JSON y tipos; `aplicarEscudosPropios` con restauración del procedural si la imagen falla; SW con precache/runtime de `/escudos/`.
- [ ] Añadir `escudoArchivo` a los 20 equipos en ambos `teams.json` (sync:data) y tipos/validador/motor.
- [ ] Corregir `aplicarEscudosPropios`: `alt` con nombre, `loading=lazy`, tamaño fijo por CSS, guardar el SVG procedural y restaurarlo en `error` (sin `remove()`).
- [ ] SW v4: precache de escudos del manifiesto y red-primero con respaldo para `/escudos/`.
- [ ] Borrar `public/escudos/osa.png` (duplicado RGB sin transparencia, fuera del manifiesto).
- [ ] `docs/ESCUDOS.md`: Segunda (22) en lista de faltantes; nota PNG 256.
- [ ] E2E G2: imágenes `.escudo-propio-img` con `src`, `alt`, `loading=lazy`, tamaño >0; con ruta abortada, el escudo procedural vuelve.
- [ ] Tests Rust (deserialización con/sin `escudoArchivo`) + `validate:data` comprueba archivos y manifiesto.
- [ ] Capturas `bloque-g-escudos-*`; commit, push, deploy y verificación en la demo.

### Task P3: Inicio y nueva partida
**Files:** `src/views/inicio.ts`, `src/main.ts`, `src/state.ts`, `src/storage.ts` (ranuras), `src/i18n.ts`, `src/design.css`, `engine/src/modos.rs`, `engine/src/lib.rs`, `engine/src/season.rs`, `src/types.ts`, E2E G3, capturas g3.
**Produces:** `configurar_carrera(state, nombre, nacionalidad, dificultad, modo)`; campos `entrenadorNombre/Nacionalidad`, `dificultad`, `modoJuego` en Season (default); ranuras `listarPartidasGuardadas/guardarEnRanura/cargarRanura/borrarRanura/duplicarRanura`.
- [ ] Hero a pantalla completa (SVG estadio propio) con Nueva carrera / Continuar / Retos / Ajustes, idioma y tema.
- [ ] Wizard 5 pasos: entrenador; liga+equipo (filtro, buscador, ficha rápida); dificultad; modo; resumen.
- [ ] Presentación de la directiva tras empezar (tarjeta en panel, descartable) + tutorial 5 pasos saltable (`localStorage`).
- [ ] Ranuras con escudo/temporada, borrar y duplicar en inicio.
- [ ] E2E G3 (wizard completo, ranura duplicada/borrada), capturas g3.
- [ ] Commit/push/deploy verificado.

### Task P4: Modos de juego
**Files:** `engine/src/modos.rs`, `engine/src/tactica.rs` (dificultad), `engine/src/market.rs` (bloqueos), `engine/src/lib.rs`, `src/views/panel.ts`, `src/views/mercado.ts`, `src/main.ts`, E2E G4, capturas g4.
- [ ] Modos: clásica, reto-segunda (liga Segunda jugable generada), salvar (10 jornadas y en descenso), solo-cantera y presupuesto-cero (bloqueo en `buy_player`/trueque/recompra), leyenda (dificultad máx., sin guardado manual en UI de Más/exportar), torneo rápido de 16 jugable.
- [ ] Reto diario/semanal: semilla por fecha con enlace compartible (`?reto=…&equipo=…`), resultados guardados y comparación local.
- [ ] Objetivo, resultado, logro y récord por modo (historial local `laliga-sim-reto-resultados` + `logros` del motor).
- [ ] Tests Rust por modo (presupuesto 0 no compra; solo-cantera no compra; salvar empieza en descenso; segunda tiene 20 clubes y campeón jugable; leyenda dificultad).
- [ ] E2E G4, capturas g4, commit/push/deploy.

### Task P5: Jugabilidad general
**Files:** `src/views/calendario.ts`, `src/views/partido.ts`/`panel.ts` (resumen jornada), `src/views/mas.ts` (comparadores, notificaciones, ranking), `src/views/plantilla.ts` (ficha), `engine/src/models.rs` (`valorHistorial`), `engine/src/season.rs` (actualizar historial), `engine/src/modos.rs` (calibración), docs/CALIBRACION.md.
- [ ] Calendario con filtros liga/copa/Europa/torneo y resultados de la jornada.
- [ ] Simular hasta el próximo partido (sin entrar al directo), simular temporada por tandas con pausa y resumen final.
- [ ] Resumen de jornada (tarjetas por partido, goleadores, MVP calculado de eventos).
- [ ] Rankings goleadores / asistentes (si el evento trae asistencia; si no, estimado marcado) / porteros (porterías a cero).
- [ ] Ficha completa: radar existente + gráfica de valor (historial), contrato, lesiones, historial de la temporada.
- [ ] Comparador de 2 jugadores y 2 equipos en Más.
- [ ] Bandeja de notificaciones con filtros y marcar leído (`notificacionesLeidas` default).
- [ ] Ajuste de dificultad en Más (reutiliza `configurar_carrera`/setter).
- [ ] Calibración 10 temporadas × 3 semillas → `docs/CALIBRACION.md` (números reales del test).
- [ ] E2E G5, capturas g5, commit/push/deploy.

### Task P6: Diseño fino y microinteracciones
**Files:** `src/theme.css`, `src/design.css`, `src/main.ts` (cortinilla, atajos, háptica), `src/views/mas.ts` (personalización, búsqueda), `src/ui/ilustraciones.ts` (SVG vacíos), `src/views/partidoDirecto.ts` (modo TV).
- [ ] Personalización: acento, densidad, tamaño de texto, alto contraste (preferencias en `localStorage`).
- [ ] Búsqueda global (Ctrl+K o `/`) y atajos 1–7/S en escritorio, documentados.
- [ ] Cortinilla con escudo entre vistas (respeta reduced-motion), háptica opcional, stagger/elevación CSS.
- [ ] Estados vacío/carga/error con ilustraciones propias; modo retransmisión (marcador TV, rótulo de gol, ticker).
- [ ] break-ui final sobre todas las pantallas: nombres largos/emoji/números extremos vía datos reales de juego y arreglos.
- [ ] E2E G6, capturas g6, commit/push/deploy.

### Task Final: verificación completa
- [ ] `cargo test`, `validate:data`, `build`, E2E completos, axe 0, capturas 360/390/768/1440 ambos temas.
- [ ] Lighthouse móvil/escritorio sobre la demo publicada → `docs/lighthouse-*.json`.
- [ ] Actualizar `docs/PENDIENTE.md`, `docs/DATOS.md`, `docs/AUDITORIA.md`, `README.md` (capturas nuevas).
- [ ] Informe honesto: skills cargadas, escudos faltantes, inferencias Copero, datos reales/estimados/ficticios, no probado (Firefox/Safari/móviles reales/lector de pantalla).
