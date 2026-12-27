# Referencia de estilo: Copero

Investigación hecha el 27/12/2026 para el Bloque G (punto 1). No se han copiado
imágenes, textos ni recursos de Copero: solo se ha estudiado la estructura y la
sensación visual a partir de fuentes públicas.

## Qué es Copero (para no confundirlo)

Hay dos productos con el mismo nombre:

- **Copero (copero.games / copero.net)**: simulador de carrera de futbolista en
  el navegador, gratis y sin cuenta obligatoria. El jugador crea un futbolista,
  elige academia y vive temporadas con decisiones (fichajes, lealtad, lesiones,
  prensa). No es un manager de club.
- **Copero: Modo Carrera de Fútbol (Google Play, `com.copero.app`, NexaForge)**:
  app de simulador de vida de futbolista con Modo Simple y Modo Historia.

Esta app (Simulador de LaLiga) es un **manager de club**, así que se replica la
estructura y la sensación, no el contenido ni el flujo de decisiones de jugador.

## Fuentes consultadas

- <https://copero.net/en/blog/whats-new-copero-november-2026> — notas del rediseño de noviembre de 2026.
- <https://copero.games/> — portada, flujo de juego, textos de secciones y FAQ.
- <https://copero.games/es/how-to-play> — guía de cómo jugar.
- <https://copero.app/about> — descripción del juego en el navegador.
- <https://play.google.com/store/apps/details?hl=es&id=com.copero.app> — ficha de la app (texto, no capturas).
- <https://www.indiedb.com/games/copero> — descripción del autor.
- <https://www.clarin.com/deportes/copero-videojuego-viral-atrapados-futboleros-juega_0_KwHtwHmFIm.html> — artículo divulgativo.

## Qué he encontrado

Datos textuales de las fuentes:

- **Rediseño de noviembre de 2026** (blog oficial): fondo negro en todo el sitio,
  cabecera más corta y **la sección activa subrayada en verde**. Banderas de país
  reales. Cuando hay algo que hacer, **un número rojo aparece en el menú, en la
  pestaña «Hoy» y en el título del navegador**, y desaparece al mirarlo.
- **Reveal al terminar una carrera**: portada de sobre, bandera, escudo del club,
  posición y carta de jugador. El marco de la carta tiene **8 niveles, de bronce
  a leyenda**, y sus 6 atributos son los elegidos en esa carrera.
- **Pestaña «Hoy» y «Mi club»**: check-in diario de lunes a domingo, tres tareas
  al día (fácil, media, difícil), objetivos semanales de club y álbum de cromos
  por páginas (16 páginas de 12).
- **Portada**: héroe con titular corto y gancho emocional, botón de inicio
  instantáneo grande, «Customise instead», «Continue your career» si hay
  partida, tarjeta de reto diario (todos juegan la misma semilla) y secciones
  explicativas con pasos numerados (01–04).
- **Tarjetas y cifras**: tarjetas de jugador con marco de color por nivel,
  números grandes y atributos en columnas; «verdict» final con tarjeta
  compartible y enlace.
- **Flujo**: crear → elegir → decidir cada temporada → ver resultados →
  veredicto compartible. Todo en el navegador, móvil primero, sin descarga.
- **Contenido visual de apoyo**: fotos de clubes procedentes de Wikimedia Commons
  con créditos por foto y licencia (sección «Photo credits»).

## Qué he inferido (no he podido ver la app por dentro)

No he podido abrir la app como usuario ni leer sus capturas de Google Play
(el texto de la ficha no describe las imágenes). Por tanto son **inferencias**
mías, no hechos comprobados:

- La tipografía es condensada y en negrita para titulares y cifras grandes
  (estilo camiseta/estadio), con texto de apoyo más pequeño y en mayúsculas
  para etiquetas cortas; lo deduzco del tono «estadio» y de que las fuentes
  citadas hablan de una cabecera corta y de tarjetas con muchos números.
- Los colores de estado (verde para lo hecho, rojo para lo pendiente, amarillo
  para lo que requiere atención) siguen los colores citados en el blog: verde
  para la sección activa y rojo para el contador de pendientes.
- Las tarjetas tienen bordes muy redondeados, sombra corta y un fondo algo más
  claro que la página; el fondo general es negro casi puro con degradados muy
  suaves.
- La navegación en móvil usa barra inferior con icono y etiqueta; en escritorio
  la barra pasa a la cabecera.
- El menú inferior se corresponde con pestañas tipo «Hoy / Carrera / Club / ...»
  pero no he verificado sus nombres exactos en la app.

## Qué replico en esta app

- Fondo oscuro (tema noche de estadio del proyecto, no el negro puro de Copero)
  con degradados sutiles y tarjetas grandes redondeadas.
- Cabecera fija y corta con escudo, nombre del club, temporada/jornada y
  presupuesto; en móvil se mantiene la barra inferior de navegación con iconos
  y etiquetas (ya existía) y objetivos táctiles de 44 px o más.
- Sección activa del menú con indicador inferior de color de acento (ya existía
  y se refuerza).
- **Píldoras de estado** de colores (éxito, aviso, peligro, info) para ofertas,
  prensa, decisiones, lesiones y noticias, con contador visible.
- **Home tipo manager**: resumen del club con escudo, puesto, puntos y
  presupuesto; **próximo partido destacado** con rival, localía y hora;
  **accesos rápidos en cuadrícula grande** (Plantilla, Táctica, Mercado,
  Calendario, Clasificación, Finanzas, Club); noticias con insignia.
- **Escudos a cada lado del marcador** en la pantalla de partido y barra de
  progreso de eventos del partido.
- Tipografía condensada (Barlow Condensed, ya en el proyecto) para titulares y
  cifras; números destacados con `font-variant-numeric: tabular-nums`.
- Capturas de provecho: `docs/auditoria/bloque-g-home-*` y
  `bloque-g-partido-*`.

## Qué NO replico

- El contenido y la mecánica de jugador (draft de atributos, academia,
  decisiones de vestuario, veredicto de carrera). Esta app es de manager.
- El sistema de cromos/álbum, Premium, patronos, tareas diarias y check-in.
- Las cuentas, el ranking global y los enlaces compartibles con servidor.
- Ni logotipos, ni nombres de clubes de Copero, ni sus imágenes o textos.
- El fondo negro puro: se mantiene la paleta verde noche del proyecto con
  contraste AA en ambos temas.
