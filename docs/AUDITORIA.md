# Auditoría — Simulador de LaLiga (Etapa 0)

Fecha: 26/12/2026. Auditado sobre el commit `1eb7c5c` y la demo publicada.
Capturas: `docs/auditoria/` (390, 768 y 1440 px de cada pantalla). El script
`scripts/auditoria.mjs` recorre el flujo completo (elegir equipo, empezar,
plantilla, ficha, mercado, tabla, calendario, historial, simular una jornada,
terminar la temporada y empezar la siguiente).

## Resumen

| Área | Estado inicial | Prioridad |
| --- | --- | --- |
| Visual y responsive | Base sólida (negro, lima, tipografía gruesa), pero roto a 768 px y en el mercado móvil | Alta |
| Bugs funcionales | Flujo completo OK; búsqueda solo al perder foco; sin medir el tiempo de simulación | Media |
| Rendimiento | Toda la simulación corre en el hilo principal (WASM síncrono) | Alta |
| Accesibilidad | Faltan enlace de salto, foco coherente, contraste en botones desactivados y nombres de equipo visibles en la mini-tabla | Alta |
| PWA / offline | No hay manifest, service worker ni iconos | Alta |
| Tests E2E | No existen | Alta |
| Profundidad de juego | Sin tácticas, finanzas, directiva, competiciones europeas ni eventos narrativos | Alta |
| Realismo | Motor Poisson sólido; tácticas y moral no influyen | Media |
| Datos | `teams.json` válido (20 equipos, 440 jugadores) | OK |

## Fallos detectados

### Diseño y responsive

1. **Desbordamiento horizontal a 768 px (todas las pantallas con partida).**
   La cabecera coloca en una fila el escudo, el título, 6 enlaces de
   navegación y el botón «Simular jornada»: la fila mide ~1048 px con
   768 px de ventana. El cuerpo gana scroll horizontal. Medido con el script
   de auditoría (`scrollWidth` 1048 frente a 768).
2. **La barra de navegación inferior aparece encima del contenido en las
   capturas de página completa.** `.nav` es fija abajo; `body` ya reserva
   92 px, así que al hacer scroll real no tapa el final, pero en las
   capturas `fullPage` sale superpuesta a media página. Conviene revisar
   que el relleno inferior sea suficiente en pantallas con notch.
3. **Mercado roto a 390 px.** Cada fila (`mini-carta`, nombre, precio y
   botón) entra en una rejilla de 4 columnas demasiado estrecha: el nombre
   parte en 3-4 líneas, el precio se corta y los botones desactivados casi
   no se leen.
4. **Mini-tabla sin nombres en móvil.** A 390 px se oculta el nombre del
   club y solo quedan escudo y puntos.
5. **Marcador del partido con poco contraste.** El marcador «1 - 0» usa
   color oscuro sobre el degradado de los clubes y los nombres largos se
   recortan con puntos suspensivos.
6. **Tarjeta del club muy vacía en escritorio.** El bloque de color ocupa
   toda la altura de la columna con un hueco grande sin información.
7. **Botones desactivados ilegibles** (`Fichar`, `Simular jornada`): fondo
   lima apagado con texto oscuro de bajo contraste.

### Bugs funcionales

1. **Búsqueda del mercado solo al perder foco.** El campo `type=search`
   escucha `change` (al hacer clic fuera o pulsar Enter), no `input`.
   Escribir no filtra hasta salir del campo.
2. **Simular temporada bloquea la pestaña.** `play_to_end_wasm` existe en el
   motor pero la interfaz no lo usa; simular 38 jornadas a mano tardó
   ~13 s en el navegador (incluyendo clics).
3. **Sin medir el tiempo de simulación.** No se muestra cuánto tarda una
   jornada o una temporada.
4. **`historial` solo admite los campos antiguos** y el validador descarta
   cualquier campo nuevo: hay que versionar y migrar.
5. **Si la partida guardada es de otra versión, se pierde** (error de
   versión sin migración).

### Rendimiento

1. Motor WASM síncrono en el hilo principal: una temporada completa congela
   la interfaz.
2. `list_market` se recalcula en cada render y aplica los fichajes de IA
   sobre una copia; funciona, pero conviene no repetirlo sin cambios.

### Accesibilidad (AA)

1. Falta enlace «Saltar al contenido».
2. `h2` con foco programático pero sin `aria-live` para resultados de
   simulación; los mensajes aparecen sin anuncio en algunas vistas.
3. Contraste insuficiente en botones desactivados y en textos secundarios
   sobre colores de equipo claros.
4. La mini-tabla móvil oculta información relevante (nombre del equipo).
5. Foco inicial al cambiar de vista correcto, pero el foco no se mueve al
   mensaje de error cuando una compra falla.

### Realismo y profundidad

1. Alineación fija 4-3-3: no hay formaciones ni estilos tácticos.
2. Resultado del partido sin narración minuto a minuto (solo goleadores).
3. Sin finanzas desglosadas ni confianza/objetivos de la directiva.
4. Sin Copa del Rey, Champions, Europa League ni Conference.
5. Sin eventos, decisiones, moral, noticias ni rumores.
6. Sin cantera, cesiones, ojeadores ni negociación de renovaciones.
7. Sin logros, palmarés, comparador de jugadores, reto diario ni fichas
   compartibles más allá del resultado y el resumen.
8. Solo español; sin selector de idioma.
9. Escudos basados en un círculo con siglas, sin SVG procedural.
10. Sin PWA instalable ni modo offline.

## Plan priorizado

1. **Etapa 1**: corregir los 7 fallos visuales; búsqueda en vivo; Web Worker
   para simular (jornada y temporada) con medición; PWA (manifest, service
   worker, iconos); accesibilidad AA y enlace de salto; tests E2E con
   Playwright en CI; guardado con migración de versiones.
2. **Etapa 2**: tácticas (4 formaciones y 3 estilos) con efecto medido en el
   motor y tests; narración del partido minuto a minuto con velocidad y
   saltar; finanzas y directiva; Copa del Rey y competiciones europeas;
   cantera/cesiones/renovaciones.
3. **Etapa 3**: decisiones con consecuencias, noticias y rumores sin
   repetición, moral y química, capitán y descontentos, asistente opcional
   con clave local del usuario.
4. **Etapa 4**: logros y palmarés, récords y comparador, reto diario con
   ranking local, fichas PNG (temporada, fichaje, campeón), español/inglés,
   escudos y camisetas SVG procedurales, datos de jugadores actualizables.



## Fase 6: rediseño y verificación (26/12/2026)

- Capturas antes: `docs/auditoria/antes-*-390.png` y `antes-*-1440.png`.
- Capturas después: `docs/auditoria/despues-*-{390,1440}.png` (inicio, panel, plantilla, tabla, partido) y `despues-panel-claro-1440.png` (tema claro).
- Script de verificación: `node scripts/verificar-fase6.mjs` recorre inicio, panel, plantilla, mercado, tabla, calendario, historial, más y partido en 360, 390, 768 y 1440 px: sin desbordes horizontales, botones de navegación >= 44 px y 0 errores de consola.
- Lighthouse 12 sobre la demo publicada: móvil 99 / 100 / 100 / 100 y escritorio 100 / 100 / 100 / 100 (Rendimiento, Accesibilidad, Buenas prácticas, SEO). Informes: `docs/lighthouse-mobile.json` y `docs/lighthouse-desktop.json`. Se cargó el WASM de forma diferida para no bloquear el primer pintado (antes 70 de rendimiento móvil).


## Bloque A y limites corregidos (26/12/2026)

- Pantalla Carrera y directiva: capturas `docs/auditoria/bloque-a-{objetivos,vestuario,prensa,salon}-{oscuro,claro}-{390,1440}.png` (16 imagenes). Verificacion en 360, 390, 768 y 1440 px en ambos temas: sin desbordes, objetivos tactiles >= 44 px y 0 errores de consola (`scripts/capturas-bloque-a.mjs`).
- Tema claro en movil: `docs/auditoria/despues-claro-<vista>-390.png` (inicio, panel, plantilla, mercado, tabla, calendario, historial, mas, carrera, partido). Verificado a 360/390/768/1440 en ambos temas con `scripts/capturas-fixes.mjs`.
- Auditoria axe (`scripts/auditoria-axe.mjs`): 10 vistas x 2 temas x 2 anchos (390 y 1440 px), 0 avisos y 0 fallos graves tras corregir contraste, nombres accesibles y regiones desplazables. Detalle en `docs/AUDITORIA-AXE.md`.
- Arrastre tactil en el campo y fichas PNG con la paleta del tema activo, con test E2E (`tests/e2e/fixes.spec.ts`).

## Verificacion final sobre la demo publicada (26/12/2026)

- Lighthouse 12: movil 97 / 100 / 100 / 100 (LCP 2.1 s, TBT 100 ms) y escritorio 99 / 100 / 100 / 100 (LCP 0.7 s, TBT 30 ms). Informes actualizados en `docs/lighthouse-mobile.json` y `docs/lighthouse-desktop.json`.
- Axe sobre la demo: 0 avisos en 10 vistas, ambos temas y 390/1440 px (`docs/AUDITORIA-AXE.md`).
- `scripts/capturas-fixes.mjs` contra la demo: sin desbordes ni errores de consola a 360, 390, 768 y 1440 px en ambos temas.

## Bloque G (rediseno, modos, escudos y estilo copero)

- **Punto 0**: capturas `docs/auditoria/bloque-g-plantilla-{390,1440}-{oscuro,claro}.png`, `bloque-g-clasificacion-*` y `bloque-g-mercado-*`. `scripts/diagnostico-g0.mjs` y test E2E G0: sin texto cortado, solapes ni desbordes en plantilla, cantera, clasificacion, mercado, calendario y Mas a 360, 390, 768 y 1440 px. Objetivos tactiles >= 44 px (`scripts/capturas-bloque-g.mjs`). Axe en local: 0 avisos.
- **Punto 1**: capturas `bloque-g-home-{390,1440}-{oscuro,claro}.png` y `bloque-g-partido-*`. Revision visual de las capturas a 390 y 1440 px: home con resumen, proximo partido y 7 accesos; partido con escudos y marcador. Axe 0 avisos tras quitar un `aria-label` que no coincidia con el texto visible. Tarjetas y botones >= 44 px (`scripts/capturas-bloque-g.mjs`).
- **Punto 2**: capturas `bloque-g-escudos-{390,1440}-{oscuro,claro}.png` y `bloque-g-escudos-tabla-*` (escudos reales del Madrid y Málaga en el panel, resto en la tabla). E2E G2: `alt`, `loading=lazy`, tamaño >0 y restauración del procedural si la imagen falla (con el SW desregistrado en esa fase, porque la precache v4 sirve el escudo sin red). Sin desbordes a 360/390/768/1440.
- **Punto 3**: capturas `bloque-g-inicio-{390,1440}-{oscuro,claro}.png` (héroe con estadio SVG, guía y botones) y `bloque-g-panel-*` (mensaje de la directiva). Revisión visual: jerarquía clara, objetivos ≥44 px y sin desbordes. E2E G3/G3b: asistente completo, presupuesto cero en motor, salvar en descenso (jornada 11) y ranuras duplicar/borrar.
- **Punto 4**: capturas `bloque-g-torneo-{390,1440}-{oscuro,claro}.png` (tarjeta del torneo rápido) y `bloque-g-cantera-*` (aviso de solo cantera en Mercado). E2E G4 (torneo jugado y compra bloqueada), G4b (enlace de reto con semilla) y G4c (récord al terminar la temporada).
- **Punto 5**: capturas `bloque-g-resumen-{390,1440}-{oscuro,claro}.png` y `bloque-g-rankings-*`. E2E G5 (resumen, filtros de calendario, rankings, comparador de equipos, bandeja y dificultad) y G5b (hasta el próximo partido y pausa de tandas verificada en el navegador).
- **Punto 6**: capturas `bloque-g-tv-{390,1440}-{oscuro,claro}.png` y `bloque-g-break-*` (peor caso de nombres largos). E2E G6: personalización aplicada al `<html>`, búsqueda global que navega, atajo de teclado, cortinilla en el DOM y modo TV con `aria-pressed`. Break-ui: 2 desbordes reales corregidos (tabla del comparador y `<select>`), resto de cortes son truncados deliberados con el texto completo en la ficha (ver `docs/BREAK-UI-G.md`).

## Verificacion final del Bloque G sobre la demo (27/12/2026)

- `scripts/verificar-demo.mjs` sobre https://mayoraldaniel301.github.io/laliga-simulator/ : crear temporada y simular la temporada en el worker a 390 y 1440 px, competiciones visibles y «Demo verificada sin errores» (sin 404 tras corregir la base de escudos a `BASE_URL`).
- `scripts/capturas-fixes.mjs` sobre la demo: sin desbordes a 360/390/768/1440 px en ambos temas (FIXES OK).
- `scripts/auditoria-axe.mjs` sobre la demo: 0 avisos y 0 graves en 10 vistas × 2 temas × 2 anchos (`docs/AUDITORIA-AXE.md` actualizado con la corrida en demo). Antes de cerrar se corrigieron en G6: `dl` con hijo `span`, orden de encabezados en panel, `th` vacío en el comparador de equipos y `select` sin nombre accesible.
- Lighthouse 12 sobre la demo: móvil 96/100/100/100 (LCP 2,2 s, TBT 180 ms) y escritorio 100/100/100/100 (LCP 0,5 s, TBT 0 ms). Informes en `docs/lighthouse-mobile.json` y `docs/lighthouse-desktop.json`.
- Tests: 129 Rust y 46 E2E en verde en CI; `validate:data` OK.
