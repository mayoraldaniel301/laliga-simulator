# Datos de LaLiga 2026-27: origen y fiabilidad

Este documento dice de dónde sale cada dato de `src/data/teams.json` (y su
copia `public/data/teams.json`) y si es **real** (con fuente), **estimado**
(deducido o aproximado, sin fuente exacta) o **ficticio** (generado por el
juego, marcado con `"ficticio": true`).

## Equipos 2026-27 (real, con fuente)

Los 20 equipos de LaLiga EA Sports 2026-27: Athletic Club, Atlético de
Madrid, CA Osasuna, Celta de Vigo, Deportivo Alavés, Elche CF, FC
Barcelona, Getafe CF, Levante UD, Málaga CF, Racing Santander, Rayo
Vallecano, RC Deportivo, RCD Espanyol, Real Betis, Real Madrid, Real
Sociedad, Sevilla FC, Valencia CF y Villarreal CF.

- Fuentes: [LALIGA – Clubes 2026/27](https://www.laliga.com/en-US/laliga-easports/clubs),
  [Wikipedia – 2026–27 La Liga](https://en.wikipedia.org/wiki/2026%E2%80%9327_La_Liga),
  [ElDesmarque – Confirmados los 20 equipos 2026/27](https://www.eldesmarque.com/futbol/liga-1a-division/20260620/confirmados-laliga-ea-sports-hypermotion_18_019504221.html).
- Ascendidos: **Málaga CF, Racing Santander y RC Deportivo**.
- Descendidos: **RCD Mallorca, Girona FC y Real Oviedo** (sustituidos en los datos).

## Fichajes de verano 2026 (real, con fuente)

Fuente principal:
[LALIGA – Repaso del mercado de fichajes 2026-27](https://www.laliga.com/en-GB/news/repasa-el-mercado-de-fichajes-de-laliga-ea-sports-2026-27),
las fichas de traspasos de cada club en laliga.com y notas oficiales de los
clubes (Real Betis: Dani Ceballos; Real Sociedad: Héctor Fort; Osasuna:
Jonathan Dubasin; Sevilla: salida de Oso Martínez; Valencia: Aliou Dieng;
Rayo: Pedrosa y Rayane Belaid; Elche: Javi Morcillo; Real Madrid: Carlos
Espí). Se han añadido a las plantillas del proyecto los nombres y
posiciones que constan en esas fuentes. Otras llegadas menores (por
ejemplo Celta o Getafe) están tomadas de la ficha de traspasos de LALIGA.

## Plantillas de los ascendidos (real, con fuente)

- **Málaga CF**: [plantilla oficial del club](https://www.malagacf.com/malaga-club-de-futbol).
- **Racing Santander**: [plantilla oficial del club](https://www.realracingclub.es/jugadores).
- **RC Deportivo**: [plantilla oficial del club](https://www.rcdeportivo.es/es/depor).
- LALIGA confirma los ascensos en su [nota oficial](https://www.laliga.com/noticias/laliga-da-la-bienvenida-a-los-siete-clubes-ascendidos-para-la-temporada-2026-27).

De esas páginas salen **nombres, posición y dorsal**. La edad y la
nacionalidad de la mayoría de esos jugadores no constan en la fuente
primaria: se marcan como **estimadas** más abajo. Para completar 22
jugadores por equipo (faltaban medios en Racing y Deportivo) se generó
**un jugador ficticio por equipo** (marcado `"ficticio": true`).

## Estadios y aforos (real, con fuente; alguno estimado)

Fuente: [ElDesmarque – Estadios de LaLiga 2026-27](https://www.eldesmarque.com/futbol/liga-1a-division/20260623/clasificacion-estadios-laliga-2026-2027-capacidad_18_019517477.html),
confirmada para Camp Nou (62.652), Metropolitano (70.692), San Mamés
(53.331) y La Cartuja (70.000) por las web oficiales de los clubes.

- **Real**: San Mamés 53.331, Riyadh Air Metropolitano 70.692, El Sadar
  23.576, Mendizorrotza 19.840, Martínez Valero 31.388, Camp Nou 62.652,
  Ciutat de València 26.354, La Rosaleda 30.044, El Sardinero 22.514,
  Vallecas 14.708, Riazor 32.490, RCDE Stadium 40.500, La Cartuja 70.000,
  Reale Arena 39.313, Sánchez-Pizjuán 43.883, Mestalla 49.430.
- **Estimados** (la fuente da cifras aproximadas o cambiantes por obras):
  Bernabéu 79.000, Balaídos 23.000, Coliseum 10.000, Cerámica 21.332.
- **Getafe**: el Coliseum está en obras; el aforo puede variar.

## Patrocinadores, camisetas, colores y escudos

- **Patrocinadores**: los nombres son los patrocinadores principales
  conocidos o estimados para 2026-27; **estimados**, sin fuente primaria
  verificada para todos.
- **Colores de camiseta local y visitante**: **estimados** a partir de los
  colores tradicionales de cada club; no se usan escudos ni diseños
  oficiales.
- **Forma de escudo (`escudoForma`)**: **estimada**; el escudo es siempre
  procedural (SVG generado por código).

## Jugadores de los 17 equipos que siguen (mixto)

- Los nombres de las plantillas anteriores del proyecto proceden de la
  base de datos del simulador de fases previas. Una parte son jugadores
  reales conocidos y otra parte eran nombres generados de relleno; no hay
  una fuente única que separe ambos grupos con fiabilidad, así que se
  tratan como **estimados** salvo los fichajes 2026 verificados.
- **Valoraciones, atributos, edades, valores de mercado, salarios, años de
  contrato y cláusulas**: **estimados** y ajustados por bloques
  (estrellas 85-92, titulares 72-84, suplentes 60-72, cantera 50-65).
- **Nacionalidad y dorsal** de los jugadores que siguen: **estimados**
  (los dorsales se asignan sin repetir en cada plantilla).
- **Jugadores ficticios**
 y los generados por el juego (cantera, ojeos,
  pretemporada y el relleno de Racing y Deportivo) llevan
  `"ficticio": true`.

## Resumen de fiabilidad

| Dato | Tipo | Fuente |
| --- | --- | --- |
| 20 equipos y ascensos/descensos | Real | LALIGA / Wikipedia / ElDesmarque |
| Fichajes de verano 2026 listados | Real | LALIGA / clubes |
| Nombres, posiciones y dorsales de ascendidos | Real | Web oficial de cada club |
| Estadios y aforos (16) | Real | ElDesmarque / clubes |
| Estadios y aforos (4) | Estimado | ElDesmarque (cifras aproximadas) |
| Edad y nacionalidad de ascendidos no confirmados | Estimado | — |
| Nacionalidad y dorsal de los demás jugadores | Estimado | — |
| Valoraciones, atributos, precios, salarios, cláusulas | Estimado | Reglas del juego |
| Patrocinadores, camisetas y forma de escudo | Estimado | Colores tradicionales |
| Jugadores de relleno generados | Ficticio | `"ficticio": true` |

## Escudos reales (Bloque G, Punto 2)

- Los 20 escudos de LaLiga 2026-27 se descargaron de Wikimedia Commons el
  27/12/2026. Origen, URL y licencia que indica Wikimedia por club en
  `docs/ESCUDOS.md`. La mayoría son **uso legítimo/fair use** según Wikimedia
  (marca de cada club); dos se marcan PD. No se afirma ninguna licencia libre
  que no conste: se reproduce la que devuelve la API de Wikimedia. Es un
  proyecto personal sin ánimo de lucro; si un club pide retirarlo, basta
  quitar su archivo del manifiesto.
- Formato: SVG en 17 clubes; PNG de 256×256 con transparencia en Betis,
  Getafe y Sevilla (SVG originales demasiado pesados).
- Los 22 clubes de Segunda del motor **no** tienen escudo real descargado:
  usan el procedural y están listados como faltantes en `docs/ESCUDOS.md`.

## Segunda División (Fase 4)

- **Clubes de Segunda División 2026-27**: los 22 clubes de `SEGUNDA` en
  `engine/src/temporada.rs` son **estimados** (nombres de clubes habituales
  de la categoría; la composición exacta 2026-27 no se ha verificado con
  fuente). Incluye a los tres descendidos de LaLiga de 2025-26 (Mallorca,
  Girona y Oviedo). Los niveles de fuerza son **estimados**.
- Cada temporada los tres ascendidos sustituyen a los tres descendidos de
  LaLiga; el campeón y el subcampeón ascienden directos y el tercer
  ascenso sale de un playoff entre 3.º y 6.º.
- **Premios** (Balón de Oro, once ideal, máximo goleador, mejor portero y
  mejor joven): **ficticios** dentro del juego, calculados con valoración,
  goles y posición del equipo.
- **Supercopa de España**: campeón de Liga, campeón de Copa, 2.º de Liga y
  subcampeón de Copa; formato real de semifinales y final a partido único,
  con resultados simulados.
- **Ofertas de la IA, cláusulas de rescisión y taquilla/patrocinio**:
  **estimados** según las reglas del juego (aforo real × 19 partidos ×
  ocupación estimada × precio estimado).

## Bloque A: carrera y directiva (datos del juego)

No hay datos reales nuevos en este bloque: todo son reglas del juego
marcadas como **estimadas** o **ficticias**.

| Dato | Tipo | Origen |
| --- | --- | --- |
| Objetivo de puesto de la directiva | Estimado | Regla del juego según el nivel del equipo |
| Objetivo de balance (90 % del presupuesto inicial) | Estimado | Regla del juego |
| Objetivo de minutos de cantera (180 + 90 por sub-21, máximo 4) | Estimado | Regla del juego |
| Minutos de cantera por jornada (sub-21 disponibles × 9, máximo 180) | Estimado | Regla del juego |
| Confianza de la directiva, afición y moral | Ficticio | Resultados, conflictos y respuestas de prensa |
| Despido y ofertas de otros clubes | Ficticio | Regla del juego (confianza ≤ 8) |
| Capitanes, grupos y conflictos del vestuario | Ficticio | Calculado con la plantilla del juego |
| Preguntas y respuestas de la rueda de prensa | Ficticio | Plantillas propias del juego (es/en) |
| Leyendas, camisetas retiradas y línea de tiempo | Ficticio | Historial simulado del usuario (32+ años y 12+ goles para retirar la camiseta) |

## Bloque B: partido y táctica (datos del juego)

No hay datos reales nuevos en este bloque: todo son reglas del juego
marcadas como **estimadas** o **ficticias**.

| Dato | Tipo | Origen |
| --- | --- | --- |
| Líneas de fuerza del informe (ataque, medio, defensa, portería) | Estimado | Fórmula del motor (`team_strength_con_moral` y valoración efectiva del portero) |
| Forma de los últimos cinco partidos | Ficticio | Resultados simulados de la temporada |
| Alineación probable del rival | Ficticio | Once que elige el motor (`choose_lineup`) |
| Puntos débiles del rival | Ficticio | Regla del juego: línea más baja, cansancio ≥ 65, bajas y 2+ derrotas en 5 |
| Plan de partido (equilibrado, presionar, bloque bajo, juego directo, controlar) | Estimado | Multiplicador de goles esperados por jornada: 1/1, 1,06/1,05, 0,94/0,94, 1,03/1,00, 1,00/0,97 (propios/contrarios) |
| Pizarra avanzada (presión, anchura, línea defensiva, balón parado) | Estimado | Regla del juego: cada punto sobre 50 suma +0,12 %/+0,10 % (presión), +0,06 %/-0,04 % (anchura), +0,04 %/+0,08 % (línea), +0,08 %/-0,02 % (balón parado) a ataque/riesgo; multiplicador total acotado a 0,85-1,15 |
| Órdenes individuales (Atacar/Defender) | Estimado | ±0,2-0,3 % por jugador, máximo ±3 % |
| Cansancio extra por presión alta | Estimado | +1 por cada 10 puntos de presión sobre 50 (máximo +5) |
| Cambios y ajustes en directo | Ficticio | Regla del juego: conserva lo jugado hasta el minuto M y simula el tramo M+1 a 90 con el once sin el jugador que sale y la semilla del partido, minuto, ajuste y jugadores |
| Ajuste táctico en directo (Ofensivo/Defensivo) | Estimado | Multiplicador de goles esperados del tramo restante: ataque y riesgo ×1,15 / ×0,85 |
| Energía por jugador en el directo | Estimado | 100 − cansancio del jugador; la forma y las bajas salen de los datos del juego |
| Repetición 2D (trayectoria, jugadores, marcador del momento) | Ficticio | Reconstrucción procedural determinista a partir de la narración del partido y de la semilla base; no es una traza física real |

## Bloque C: club, lesiones y cuerpo técnico (datos del juego)

No hay datos reales nuevos en este bloque: todo son reglas del juego
marcadas como **estimadas** o **ficticias**.

| Dato | Tipo | Origen |
| --- | --- | --- |
| Tipo de lesión (golpe, muscular, esguince, rotura fibrilar) | Ficticio | Determinista según la duración base de la lesión y la semilla del jugador (no es un diagnóstico médico real) |
| Recaída | Ficticio | Regla del juego: nueva lesión del mismo jugador dentro de la ventana (4 jornadas − nivel del cuerpo médico, mínimo 1); conserva el tipo y suma 2 jornadas (1 con cuerpo médico nivel 2 o 3) |
| Cuerpo médico (nivel 0-3, coste 2/4/7 M€) | Estimado | Acorta la baja un 10 % por nivel, 10 % de opciones de recuperación extra por jornada y ventana de recaída de 4 − nivel jornadas (mínimo 1) |
| Entrenamiento individual y mentor | Ficticio | Regla del juego: jóvenes sub-24 sanos con foco suman una sesión por jornada con probabilidad 18 % (32 % con mentor de 28 años o más); +1 al atributo del foco (tope 99), +1 de valoración cada 2 sesiones y +3 % de valor de mercado por subida de valoración |
| Cuerpo técnico: entrenador de porteros (2/4/6 M€) | Estimado | +nivel de forma a los porteros del usuario por jornada (tope 100) |
| Cuerpo técnico: preparador físico (2/4/6 M€) | Estimado | −nivel de cansancio a toda la plantilla del usuario por jornada (mínimo 0) |
| Cuerpo técnico: analista (2/4/7 M€) | Estimado | +1,5 % de ocasiones propias y −1 % de ocasiones rivales por nivel; afecta a la probabilidad estimada de victoria |
| Probabilidad estimada de victoria del informe del rival | Estimado | Modelo Poisson con medias derivadas de las líneas de fuerza propias y del rival, ventaja de casa y modificadores de plan, pizarra y analista; no es una probabilidad real |

## Bloque D: mercado, instalaciones, selección y otras ligas

No hay datos reales nuevos en este bloque: todo son reglas del juego
marcadas como **estimadas** o **ficticias**, salvo la lista de clubes de
las otras ligas, que se marca expresamente como **estimada**.

| Dato | Tipo | Origen |
| --- | --- | --- |
| Agentes (4, uno por posición) | Estimado | Regla del juego: 2 M€ por temporada y 10 % de descuento en el precio de compra de esa posición |
| Cláusula de recompra | Estimado | Regla del juego: al vender a un jugador de 23 años o menos, recompra por 1,5 veces el precio de venta durante 2 temporadas |
| Porcentaje de reventa | Estimado | Regla del juego: al vender a un jugador de 25 años o menos, 10 % de una futura venta entre clubes de la IA |
| Trueque | Estimado | Regla del juego: jugador propio + dinero por un jugador rival; el rival acepta con al menos el 95 % del valor del jugador que entrega |
| Inversión en estadio (niveles 1-3) | Estimado | Coste 15/25/40 M€, obras de 1/2/2 temporadas y +4.000/+9.000/+16.000 asientos al terminar |
| Inversión en ciudad deportiva (niveles 1-3) | Estimado | Coste 10/18/28 M€, obras de 1/2/2 temporadas, +2 % de probabilidad de sesión de entrenamiento y +2 de potencial de canteranos por nivel |
| Convocatorias de la selección | Ficticio | 4 ventanas (jornadas 8, 16, 26 y 34), hasta 3 jugadores del usuario con valoración ≥ 78 y nacionalidad conocida; riesgo de lesión 6 % + 0,1 % por punto de cansancio (tope 35 %) |
| Clubes y niveles de Premier League, Serie A, Bundesliga y Ligue 1 | Estimado | Lista propia de 8 clubes por liga escrita para el juego; los nombres de club son reales conocidos, pero **los niveles y la lista no tienen fuente verificada** y se muestran con el sello «estimado» en la interfaz |
| Rivales europeos de otras ligas | Estimado | Elegidos de forma determinista entre los 32 clubes anteriores; nivel ajustado al de la ronda ± 2 |

## Bloque G: modos de juego y dificultad (datos del juego)

No hay datos reales nuevos: son reglas del juego **estimadas/ficticias**.

| Dato | Tipo | Origen |
| --- | --- | --- |
| Dificultad fácil/normal/difícil/leyenda | Estimado | Presupuesto ×1,2/×1/×0,85/×0,75, moral +8/0/−4/−8 y fuerza IA: genera ×1,08/×1/×0,94/×0,90 y concede ×0,92/×1/×1,08/×1,16 |
| Plantillas de Segunda (reto-segunda) | Ficticio | Generadas en el motor (nombres propios del juego, atributos alrededor del nivel estimado de cada club, `ficticio: true`) |
| Salvar al equipo | Ficticio | Se adelantan 10 jornadas (simuladas por el motor) y los resultados del usuario en ellas se fijan 0-3 |
| Solo cantera / presupuesto cero | Estimado | Reglas de bloqueo en el motor (sin fichajes) y presupuesto inicial 0 |
| Torneo rápido | Ficticio | Cuadro de 16 con semilla de la partida; cruces simulados con el motor de partidos |
| Asistencias (nuevo campo `asistente`) | Ficticio | Elección ponderada por pase+regate entre los otros diez del once, determinista por semilla del partido |
| Rankings de porteros | Estimado | Porterías a cero por equipo asignadas al portero de mayor valoración de su plantilla |
| Historial de valor de mercado | Estimado | Valor tras cada jornada (máx. 40), alimentado por la progresión y el entrenamiento del juego |
