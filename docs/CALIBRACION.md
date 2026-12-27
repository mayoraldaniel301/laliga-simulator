# Calibración del motor (Fase 2)

Medido con `cargo run --release --example calibrar --manifest-path engine/Cargo.toml`,
que simula **100 temporadas completas** (38 jornadas, 380 partidos cada una) con
los 20 equipos de LaLiga 2026-27 y semillas 0 a 99.

## Resultado

| Métrica | Medida (100 temporadas) | Objetivo | Estado |
| --- | --- | --- | --- |
| Goles por partido | **2,710** | 2,6 – 2,9 | Cumple |
| Puntos medios del campeón | **83,6** (máx. 102) | 80 – 95 | Cumple |
| Puntos medios del 18.º (primer descendido) | **37,2** (mín. 26) | 30 – 40 | Cumple |
| Puntos medios del 2.º | 76,1 | — | — |
| Puntos medios del 3.º | 71,1 | — | — |
| Puntos medios del colista (20.º) | 28,5 | — | — |
| Victorias locales | 41,6 % | — | — |
| Empates | 23,7 % | — | — |
| Tarjetas amarillas por partido | 4,02 | — | — |
| Tarjetas rojas por partido | 0,201 | — | — |
| Córners por partido | 11,0 | — | — |
| Posesión media del local | 52,0 % | — | — |

Campeones en las 100 temporadas: Real Madrid 43, FC Barcelona 37, Atlético de
Madrid 16, Athletic Club 2, Real Betis 1, Real Sociedad 1.

## Qué entra en la simulación

- **Fuerza del equipo**: media de los 11 titulares según la formación y el
  estilo, con forma y cansancio individuales; profundidad del banquillo (media
  de los 5 mejores suplentes disponibles, de −2 % a +3 %) y moral del
  vestuario (de −14 % a +6 %; 70 es neutra). Los rivales usan moral neutra.
- **Ventaja de local**: el local genera un 12 % más de goles esperados, con
  normalización para no cambiar la media total.
- **Goles**: Poisson con goles esperados de ataque contra defensa más el
  dominio del medio campo; estilos tácticos (equilibrado, presión, posesión,
  contraataque) con efecto medido.
- **Tarjetas**: 1 a 3 amarillas por equipo y partido (media 4,02 en total);
  expulsión en el 10 % de los partidos por equipo (0,20 rojas por partido).
  Cinco amarillas en la temporada = 1 jornada de sanción; roja directa = 2
  jornadas. El sancionado no entra en la convocatoria.
- **Lesiones**: 1-2 jornadas (50 %), 3-6 (35 %), 7-15 (15 %), con riesgo
  según cansancio y edad.
- **Córners y posesión**: 3-8 córners por equipo y partido; posesión del
  local entre 32 % y 68 % según el centro del campo.
- **Penaltis**: los goles se narran como penalti en 1 de cada 4 casos y hay
  un penalti fallado en el 35 % de los partidos con menos de 6 goles.
- **Fuerza de local y visitante**: los equipos fuertes quedan arriba y los
  ascendidos (Málaga, Racing y Deportivo) son los más débiles.

## Bloque G P5: 10 temporadas con dificultades rotativas (27/12/2026)

Medido con el test Rust `modos::tests::calibracion_diez_temporadas_con_dificultades_no_se_rompe`
(`cargo test --manifest-path engine/Cargo.toml modos:: -- --nocapture`):
10 temporadas encadenadas por semilla, rotando la dificultad
(fácil → normal → difícil → leyenda) cada temporada. Cifras reales de la corrida:

| Semilla / club | Presupuesto mín–máx del usuario (M€) | Masa salarial / tope (máx) | Lesiones en 10 temporadas |
| --- | --- | --- | --- |
| 7 / Real Madrid | 187,0 – 822,4 | 0,33 | 102 |
| 2026 / Real Betis | 61,0 – 250,8 | 0,54 | 102 |
| 99 / FC Barcelona | 115,0 – 637,8 | 0,38 | 110 |

El test exige además: presupuesto nunca negativo ni ≥5000 M€, masa/tope ≤1,35,
lesiones por temporada ≤30 y ninguna cifra no finita. Salarios, lesiones y
premios son reglas **estimadas** del juego; no hay datos reales de mercado en
esta tabla.

## Tests que fijan la calibración

`engine/src/season.rs` incluye un test que simula 100 temporadas y exige:
goles entre 2,6 y 2,9 por partido, campeón entre 80 y 95 puntos y 18.º entre
30 y 40 puntos. `engine/src/match_engine.rs` fija la media de goles entre
equipos iguales y la coherencia de tarjetas, rojas, córners y posesión.
