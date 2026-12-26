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

## Limitaciones que siguen

### Motor y juego

- **Narrativa generada por el motor en español**: noticias, rumores,
  decisiones y narración minuto a minuto siguen en español aunque la
  interfaz esté en inglés. Las pantallas y todos sus textos fijos sí están
  traducidos.
- **Competiciones**: la Copa del Rey es eliminatoria única y las europeas
  tienen rondas únicas con rivales sintéticos; no hay fase de grupos ni
  ida y vuelta.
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
- **Accesibilidad**: Lighthouse da 96 en Accesibilidad (por encima de 90);
  no se ha auditado con lector de pantalla real.
- **Navegadores**: probado en Chromium con Playwright; sin prueba en Firefox,
  Safari ni dispositivos físicos.
- **Tema claro**: la interfaz es solo oscura.
