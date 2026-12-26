# Pendiente y limitaciones conocidas

Estado tras las etapas 0 a 4 (26/12/2026). Lo que falta se anota aquí de
forma honesta; nada de lo listado rompe partidas guardadas.

## Etapa 1 (calidad)

- **Lighthouse**: no se ha ejecutado Lighthouse en este entorno. Se han
  corregido contraste de botones desactivados, enlace de salto, foco,
  `aria-live`, tamaño de objetivos táctiles, PWA y offline, pero la
  puntuación >90 en las cuatro categorías **no está verificada**.
- **Tema claro / otros navegadores**: probado en Chromium (Playwright). El
  worker se apoya en módulos ES y `WebAssembly`; en navegadores muy antiguos
  cae al modo síncrono.

## Etapa 2 (profundidad de juego)

- **Tácticas**: implementadas 4 formaciones y 4 estilos (incluido
  «equilibrado») con efecto medido en goles esperados y tests Rust.
- **Partido en directo**: narración minuto a minuto (goles, ocasiones,
  tarjetas, penaltis fallados, cambios y lesiones) con velocidad 1x/2x/4x y
  botón de saltar. La narración se calcula junto al resultado y luego se
  revela; no se simula en tiempo real.
- **Competiciones**: Copa del Rey (ronda previa + octavos a final) y una
  competición europea (Champions, Europa League o Conference) para los seis
  primeros, con premios. Los rivales europeos son clubes sintéticos, no hay
  fase de grupos ni eliminatorias de ida y vuelta.
- **Cantera, cesiones, ojeadores y renovaciones con negociación**: **no
  implementado**. El motor ya genera jóvenes al cerrar temporada y renueva
  contratos automáticamente, pero no hay pantalla de cantera, cesiones,
  ojeadores ni mesa de negociación salarial.
- **Finanzas y directiva**: ingresos estimados (taquilla, patrocinio, TV y
  salarios), objetivo de temporada y confianza de la directiva con efecto
  en el presupuesto y en la confianza al cerrar cada temporada. No hay
  movimientos contables jornada a jornada.

## Etapa 3 (narrativa)

- Decisiones con porcentaje de éxito, consecuencias en moral, confianza y
  presupuesto; la moral modula la forma de los jugadores. Noticias y
  rumores con plantillas que no se repiten en la temporada. Capitán y
  jugadores descontentos que piden salir.
- El asistente «IA» usa plantillas locales por defecto y un modelo de
  lenguaje solo con la clave del usuario (guardada en su navegador). Solo
  genera la crónica de fin de temporada; las noticias siguen siendo locales.

## Etapa 4 (producto y comunidad)

- **Logros, palmarés y récords**: sí. **Comparador de jugadores**: sí.
- **Reto diario**: semilla fija del día y ranking local en el navegador.
- **Fichas PNG**: resultado de jornada y resumen de temporada (que incluye
  al campeón). Falta una ficha PNG específica para un fichaje.
- **Idiomas**: sistema de traducciones con español por defecto e inglés.
  Traducidas la navegación y las secciones nuevas; muchas pantallas
  antiguas (mercado, tabla, calendario, textos del panel) siguen solo en
  español.
- **Escudos y camisetas SVG procedurales**: escudos procedurales activos en
  toda la interfaz. La camiseta SVG existe en `src/ui/escudo.ts`
  (`camisetaSvg`) pero aún no se muestra en ninguna pantalla.
- **Datos de jugadores externos**: siguen en `src/data/teams.json`. No hay
  carga de un JSON separado en tiempo de ejecución.
