# Break-UI — Bloque G Punto 6 (27/12/2026)

Método (skill `break-ui`): datos reales de juego llevados al peor caso
plausible e inyectados por la misma frontera que usa la app (la partida
guardada en `localStorage`), sin tocar el código de los componentes.
Script reproducible: `scripts/break-ui-g6.mjs` (no forma parte del producto).
Capturas: `docs/auditoria/bloque-g-break-{panel,plantilla,tabla,mercado,mas}-{390,1440}-oscuro.png`.

Peor caso usado: nombres compuestos largos («Aleksandra Wiśniewska-Kowalczyk
de los Ángeles Rosario»), nombre de 1 letra («Jo»), sufijo («Bartholomew
Fitzgerald-Windsor III»), nombre con caracteres CJK y emoji, club renombrado
a «Real Club Deportivo Ciudad Muy Larga del Norte de España» y un valor de
mercado de 9.999,9 M€. Vistas revisadas a 390 y 1440 px: panel, plantilla,
tabla, mercado y Más.

## Qué se rompió y se arregló

| # | Gravedad | Vista | Qué pasaba | Arreglo |
| --- | --- | --- | --- | --- |
| 1 | Roto | Más (comparador de jugadores) | La tabla medía 527 px a 390 px: `white-space: nowrap` global y columnas sin límite empujaban la página 142 px | `table-layout: fixed`, ancho 100 % y envoltura de texto en `.comparador-tabla` (`src/design.css`); el contenedor ya desplazaba en horizontal |
| 2 | Roto | Más (selectores) | Los `<select>` se expandían a la opción más larga (503 px) | `max-width: 100%` y `min-width: 0` en `.selector-idioma` y en los `select` dentro de `.controles` |

Tras los arreglos: **0 desbordes de página** a 390 y 1440 px en todas las
vistas revisadas.

## Decisiones (truncar, a propósito)

| Elemento | Comportamiento | Por qué se queda |
| --- | --- | --- |
| `.mini-nombre` (mini clasificación del panel) | Elipsis con el nombre muy largo | Es metadato secundario; el nombre completo está en el héroe del club y en la Tabla |
| `.carta-nombre` (cartas de jugador) | Corte a 2 líneas (`line-clamp`) | La carta es la vista resumida; el nombre completo está en la ficha |
| `.boton-vender-texto` en móvil | Texto visualmente oculto tras el icono (44×44) | Falso positivo del escáner: el botón pasa el test E2E G0 y lleva `aria-label` «Vender a …» |

## Qué aguantó

- La rejilla de plantilla del Punto 0 con nombres compuestos y de 1 letra:
  sin solapes ni cortes de cabeceras.
- La tabla de clasificación y el mercado a 390 px con el club renombrado.
- El valor extremo (9.999,9 M€) sin romper el formato de millones.
- Sin errores de consola en ninguna vista con el peor caso.
