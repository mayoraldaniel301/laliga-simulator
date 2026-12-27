// Sistema de traducciones: español por defecto e inglés.
// El idioma se guarda en localStorage y dentro de la partida guardada.
// Todas las pantallas se traducen en el DOM con un diccionario exacto y
// reglas para los textos con números (jornadas, salarios, etc.).
export type Idioma = "es" | "en";

const CLAVE_IDIOMA = "laliga-simulator-idioma";

function idiomaInicial(): Idioma {
  try {
    return window.localStorage.getItem(CLAVE_IDIOMA) === "en" ? "en" : "es";
  } catch {
    return "es";
  }
}

let idiomaActivo: Idioma = idiomaInicial();

export function idiomaActual(): Idioma {
  return idiomaActivo;
}

export function cambiarIdioma(idioma: Idioma): void {
  idiomaActivo = idioma;
  try {
    window.localStorage.setItem(CLAVE_IDIOMA, idioma);
  } catch {
    // Sin almacenamiento: el idioma queda solo para esta sesión.
  }
  document.documentElement.lang = idioma;
}

/** Claves usadas por la navegación y la vista Más. */
const TEXTOS: Record<string, { es: string; en: string }> = {
  "nav.panel": { es: "Panel", en: "Home" },
  "nav.plantilla": { es: "Plantilla", en: "Squad" },
  "nav.mercado": { es: "Mercado", en: "Market" },
  "nav.tabla": { es: "Tabla", en: "Table" },
  "nav.calendario": { es: "Calendario", en: "Fixtures" },
  "nav.historial": { es: "Historial", en: "History" },
  "nav.mas": { es: "Más", en: "More" },
  "accion.simular": { es: "Simular jornada", en: "Play matchday" },
  "mas.titulo": { es: "Más", en: "More" },
  "mas.competiciones": { es: "Competiciones", en: "Competitions" },
  "mas.palmares": { es: "Palmarés y logros", en: "Honours and achievements" },
  "mas.comparador": { es: "Comparador de jugadores", en: "Player comparison" },
  "mas.reto": { es: "Reto diario", en: "Daily challenge" },
  "mas.ajustes": { es: "Ajustes", en: "Settings" },
  "mas.noticias": { es: "Noticias y rumores", en: "News and rumours" },
  // Bloque G: asistente de nueva carrera, retos y personalización.
  "g.nuevaCarrera": { es: "Nueva carrera", en: "New career" },
  "g.continuar": { es: "Continuar", en: "Continue" },
  "g.retos": { es: "Retos", en: "Challenges" },
  "g.ajustes": { es: "Ajustes", en: "Settings" },
  "g.tusPartidas": { es: "Tus partidas", en: "Your saves" },
  "g.sinPartidas": { es: "Aún no hay partidas guardadas.", en: "No saved games yet." },
  "g.duplicar": { es: "Duplicar", en: "Duplicate" },
  "g.borrar": { es: "Borrar", en: "Delete" },
  "g.paso1": { es: "Paso 1 · Tu entrenador", en: "Step 1 · Your manager" },
  "g.nombreEntrenador": { es: "Nombre del entrenador", en: "Manager name" },
  "g.nacionalidad": { es: "Nacionalidad", en: "Nationality" },
  "g.paso2": { es: "Paso 2 · Elige club", en: "Step 2 · Choose a club" },
  "g.liga": { es: "Liga", en: "League" },
  "g.ligaPrimera": { es: "LaLiga EA Sports", en: "LaLiga EA Sports" },
  "g.ligaSegunda": { es: "Segunda División (datos estimados)", en: "Segunda División (estimated data)" },
  "g.buscarClub": { es: "Buscar club", en: "Search club" },
  "g.estrella": { es: "Jugador destacado", en: "Star player" },
  "g.presupuesto": { es: "Presupuesto", en: "Budget" },
  "g.estadio": { es: "Estadio", en: "Stadium" },
  "g.objetivoDirectiva": { es: "Objetivo de la directiva", en: "Board objective" },
  "g.paso3": { es: "Paso 3 · Dificultad", en: "Step 3 · Difficulty" },
  "g.difFacil": { es: "Fácil", en: "Easy" },
  "g.difFacilTxt": { es: "Más presupuesto y la IA perdona más.", en: "More budget and a more forgiving AI." },
  "g.difNormal": { es: "Normal", en: "Normal" },
  "g.difNormalTxt": { es: "La experiencia prevista del juego.", en: "The intended experience." },
  "g.difDificil": { es: "Difícil", en: "Hard" },
  "g.difDificilTxt": { es: "Menos margen y una IA más fina.", en: "Less margin and a sharper AI." },
  "g.difLeyenda": { es: "Leyenda", en: "Legend" },
  "g.difLeyendaTxt": { es: "Dificultad máxima, sin guardado manual.", en: "Maximum difficulty, no manual saving." },
  "g.paso4": { es: "Paso 4 · Modo de juego", en: "Step 4 · Game mode" },
  "g.modoClasica": { es: "Carrera clásica", en: "Classic career" },
  "g.modoClasicaTxt": { es: "La temporada completa, sin atajos.", en: "The full season, no shortcuts." },
  "g.modoSegunda": { es: "Reto desde Segunda", en: "Segunda climb" },
  "g.modoSegundaTxt": { es: "Empiezas en Segunda. Sube entre los dos primeros.", en: "You start in Segunda. Go up in the top two." },
  "g.modoSalvar": { es: "Salvar al equipo", en: "Save the team" },
  "g.modoSalvarTxt": { es: "Diez jornadas jugadas y tu equipo en descenso. Sálvalo.", en: "Ten matchdays played and your team in the drop zone. Save them." },
  "g.modoCantera": { es: "Solo cantera", en: "Youth only" },
  "g.modoCanteraTxt": { es: "Sin fichajes. Juveniles, cesiones y lo que ya tienes.", en: "No signings. Youth players, loans and what you have." },
  "g.modoCero": { es: "Presupuesto cero", en: "Zero budget" },
  "g.modoCeroTxt": { es: "Sin dinero para fichar: libres y trueques.", en: "No money to spend: free agents and swaps." },
  "g.modoLeyenda": { es: "Modo leyenda", en: "Legend mode" },
  "g.modoLeyendaTxt": { es: "Dificultad máxima y guardado solo automático.", en: "Maximum difficulty and automatic saving only." },
  "g.modoReto": { es: "Reto diario", en: "Daily challenge" },
  "g.modoRetoTxt": { es: "La semilla de hoy, igual para todo el mundo.", en: "Today's seed, the same for everyone." },
  "g.modoTorneo": { es: "Torneo rápido", en: "Quick tournament" },
  "g.modoTorneoTxt": { es: "Copa de 16 equipos en cuatro partidos.", en: "A 16-team cup in four matches." },
  "g.paso5": { es: "Paso 5 · Resumen", en: "Step 5 · Summary" },
  "g.equipo": { es: "Equipo", en: "Team" },
  "g.dificultad": { es: "Dificultad", en: "Difficulty" },
  "g.modo": { es: "Modo", en: "Mode" },
  "g.entrenador": { es: "Entrenador", en: "Manager" },
  "g.siguiente": { es: "Siguiente paso", en: "Next step" },
  "g.tutorialTitulo": { es: "Guía rápida en cinco pasos", en: "Quick guide in five steps" },
  "g.tutorial1": { es: "Elige club, dificultad y modo, y pulsa «Empezar temporada».", en: "Choose a club, difficulty and mode, then press \"Start season\"." },
  "g.tutorial2": { es: "Desde el panel, simula la jornada o juega el partido en directo.", en: "From the home screen, play the matchday or watch it live." },
  "g.tutorial3": { es: "Ajusta táctica y plantilla antes de cada partido.", en: "Adjust tactics and your squad before each match." },
  "g.tutorial4": { es: "Ficha, vende, renueva y cuida la cantera en Mercado y Plantilla.", en: "Sign, sell, renew and look after your academy in Market and Squad." },
  "g.tutorial5": { es: "Llega al final de la temporada: la directiva juzga tu trabajo.", en: "Reach the end of the season: the board judges your work." },
  "g.omitir": { es: "Omitir guía", en: "Skip guide" },
  "g.entendido": { es: "Entendido", en: "Got it" },
  "g.directivaTitulo": { es: "Mensaje de la directiva", en: "Board message" },
  "g.directivaTxt": { es: "Bienvenido, {nombre}. La directiva espera que dejes al equipo en una buena posición esta temporada. El vestuario ya habla de ti: para bien o para mal, el primer partido lo cambia todo.", en: "Welcome, {nombre}. The board expects you to leave the team in a good position this season. The dressing room is already talking about you: for better or worse, the first match changes everything." },
  "g.cerrar": { es: "Cerrar", en: "Close" },
  "g.idioma": { es: "Idioma", en: "Language" },
  "g.tema": { es: "Tema", en: "Theme" },
  "g.cambiarTema": { es: "Cambiar tema claro u oscuro", en: "Switch light or dark theme" },
  "g.retoDiarioBtn": { es: "Jugar reto diario", en: "Play daily challenge" },
  "g.retoSemanalBtn": { es: "Jugar reto semanal", en: "Play weekly challenge" },
  "g.retoTxt": { es: "Cada día y cada semana hay una semilla nueva. Termina la temporada y entra en el ranking local.", en: "Every day and every week there is a new seed. Finish the season to enter the local ranking." },
  "g.objCumplido": { es: "Objetivo cumplido", en: "Objective complete" },
  "g.objNoCumplido": { es: "Objetivo no cumplido", en: "Objective missed" },
  "g.objEnCurso": { es: "Objetivo en curso", en: "Objective in progress" },
  "g.copiarEnlace": { es: "Copiar enlace del reto", en: "Copy challenge link" },
  "g.enlaceCopiado": { es: "Enlace copiado", en: "Link copied" },
  "g.mercadoSoloCantera": { es: "Modo solo cantera: no puedes fichar. Sube juveniles de la cantera o cede jugadores.", en: "Youth-only mode: you cannot sign players. Promote academy players or loan players out." },
  "g.mercadoCero": { es: "Presupuesto cero: solo puedes fichar gratis o mediante trueques sin gastar.", en: "Zero budget: you can only sign free agents or swaps without spending." },
  "g.recordsTitulo": { es: "Tus récords por modo", en: "Your records by mode" },
  "g.sinRecords": { es: "Aún no hay récords: termina una temporada en cualquier modo.", en: "No records yet: finish a season in any mode." },
  "g.resultadoModo": { es: "Resultado del modo", en: "Mode result" },
  "g.leyendaNota": { es: "Modo leyenda: el guardado es automático; no hay guardado manual ni exportación.", en: "Legend mode: saving is automatic; there is no manual saving or exporting." },
  "g.filtroCompeticion": { es: "Competición", en: "Competition" },
  "g.filtroTodas": { es: "Todas", en: "All" },
  "g.filtroLiga": { es: "Liga", en: "League" },
  "g.filtroCopa": { es: "Copa del Rey", en: "Copa del Rey" },
  "g.filtroEuropa": { es: "Europa", en: "Europe" },
  "g.filtroTorneo": { es: "Torneo rápido", en: "Quick tournament" },
  "g.rankings": { es: "Rankings de la liga", en: "League rankings" },
  "g.goleadores": { es: "Goleadores", en: "Top scorers" },
  "g.asistentes": { es: "Asistentes", en: "Top assists" },
  "g.porteros": { es: "Porteros (porterías a cero)", en: "Goalkeepers (clean sheets)" },
  "g.comparadorEquipos": { es: "Comparador de equipos", en: "Team comparison" },
  "g.notificaciones": { es: "Notificaciones", en: "Notifications" },
  "g.notifTodas": { es: "Todas", en: "All" },
  "g.notifNoticias": { es: "Noticias", en: "News" },
  "g.notifOfertas": { es: "Ofertas", en: "Offers" },
  "g.notifAvisos": { es: "Avisos", en: "Alerts" },
  "g.marcarLeida": { es: "Marcar leída", en: "Mark as read" },
  "g.marcarTodas": { es: "Marcar todas como leídas", en: "Mark all as read" },
  "g.sinNotificaciones": { es: "No hay notificaciones en este filtro.", en: "No notifications in this filter." },
  "g.resumenJornada": { es: "Resumen de la jornada", en: "Matchday summary" },
  "g.mvpJornada": { es: "Jugador de la jornada", en: "Player of the matchday" },
  "g.simHastaProximo": { es: "Simular hasta el próximo partido", en: "Simulate to next match" },
  "g.simConPausa": { es: "Simular temporada con pausa", en: "Simulate season with pauses" },
  "g.pausar": { es: "Pausar simulación", en: "Pause simulation" },
  "g.fichaTemporada": { es: "Esta temporada", en: "This season" },
  "g.fichaGoles": { es: "Goles", en: "Goals" },
  "g.fichaAsistencias": { es: "Asistencias", en: "Assists" },
  "g.fichaValor": { es: "Evolución del valor de mercado", en: "Market value over time" },
  "g.dificultadAjuste": { es: "Dificultad de la partida", en: "Game difficulty" },
};

/** Diccionario exacto español → inglés de todos los textos de pantalla. */
const ES_EN: Record<string, string> = {
  // index.html y navegación
  "Saltar al contenido": "Skip to content",
  "Ofertas recibidas": "Offers received",
  "Oferta de fichaje recibida": "Transfer offer received",
  "Aceptar oferta": "Accept offer",
  Rechazar: "Reject",
  "Oferta rechazada.": "Offer rejected.",
  "Ver ofertas en el mercado": "View offers in the market",
  "Cláusula de rescisión": "Release clause",
  "Pagar cláusula": "Pay release clause",
  Clausula: "Release clause",
  "Premios de la temporada": "Season awards",
  "Balón de Oro": "Ballon d'Or",
  "Mejor portero": "Best goalkeeper",
  "Mejor joven": "Best young player",
  "Once ideal (4-3-3)": "Team of the season (4-3-3)",
  "Supercopa de España": "Supercopa de España",
  "Segunda División": "Segunda División",
  "Consecuencia de tu decisión": "Consequence of your decision",
  Principal: "Main",
  "Historial de temporadas": "Season history",
  "Simular jornada": "Play matchday",
  "Cargando motor WASM…": "Loading WASM engine…",
  "Temporada 2026/27": "2026/27 season",
  Inicio: "Home",
  "Inicio › Panel": "Home › Home",
  "Inicio › Plantilla": "Home › Squad",
  "Inicio › Mercado": "Home › Market",
  "Inicio › Tabla": "Home › Table",
  "Inicio › Calendario": "Home › Fixtures",
  "Inicio › Historial": "Home › History",
  "Inicio › Fin de temporada": "Home › End of season",
  "Inicio › Panel › Partido": "Home › Home › Match",
  "Inicio › Más": "Home › More",
  "Temporada terminada": "Season finished",
  "La Copa del Rey se juega al terminar la liga (jornada 38).": "The Copa del Rey is played after the league ends (matchday 38).",
  "Sin competición europea esta temporada.": "No European competition this season.",
  "El torneo rápido se elige al crear la carrera.": "The quick tournament is chosen when creating your career.",
  "Eliminado del torneo rápido.": "Knocked out of the quick tournament.",
  "Simular hasta el próximo partido": "Simulate to next match",
  "Simular temporada con pausa": "Simulate season with pauses",
  "Pausar simulación": "Pause simulation",
  "Pausando…": "Pausing…",
  "Jugar partido de torneo": "Play tournament match",
  // Inicio
  "Elige tu equipo": "Choose your team",
  "Simulador de LaLiga · Temporada 2026/27": "LaLiga simulator · 2026/27 season",
  "Cambiar a tema claro": "Switch to light theme",
  "Cambiar a tema oscuro": "Switch to dark theme",
  "Paso 1 · Elige tu club": "Step 1 · Choose your club",
  "Serás el presidente y el entrenador. Elige un club para empezar.":
    "You are the chairman and the manager. Choose a club to start.",
  "Tienes una partida guardada": "You have a saved game",
  "Continuar partida": "Continue game",
  "Nueva partida": "New game",
  "Sí, borrar la guardada y empezar de cero":
    "Yes, delete the save and start over",
  Cancelar: "Cancel",
  Nivel: "Level",
  Semilla: "Seed",
  "Empezar temporada": "Start season",
  // Cabecera
  "Nivel general": "Overall level",
  Presupuesto: "Budget",
  "Masa salarial": "Wage bill",
  "Tope salarial": "Wage cap",
  Jugadores: "Players",
  Puntos: "Points",
  // Panel
  "Directiva y finanzas": "Board and finances",
  "Próximo partido": "Next match",
  "En casa": "Home",
  "Fuera de casa": "Away",
  "Últimos resultados": "Latest results",
  "Todavía no has jugado ningún partido.": "You have not played any match yet.",
  "Simulando…": "Simulating…",
  "Simular temporada al instante": "Simulate season instantly",
  "Simulando en segundo plano…": "Simulating in the background…",
  "Parte médico": "Medical report",
  "Sin lesionados. Plantilla disponible al completo.":
    "No injuries. Full squad available.",
  jornada: "matchday",
  jornadas: "matchdays",
  "Noticias y rumores": "News and rumours",
  "Sin noticias por ahora. Juega jornadas para ver titulares.":
    "No news yet. Play matchdays to see headlines.",
  "Ver resumen de temporada": "View season summary",
  Partida: "Game",
  "Guardar ahora": "Save now",
  Exportar: "Export",
  "Importar partida": "Import game",
  "Importar partida desde un archivo JSON": "Import game from a JSON file",
  "¿Seguro? Sí, empezar de cero": "Are you sure? Yes, start over",
  Clasificación: "Table",
  // Partido
  "Resultado de la jornada": "Matchday result",
  "Sin goles": "No goals",
  "Lesiones nuevas en tu equipo": "New injuries in your team",
  "Resto de resultados": "Other results",
  "Descargar ficha (PNG)": "Download card (PNG)",
  "Último fichaje": "Latest signing",
  "Descargar ficha del fichaje (PNG)": "Download signing card (PNG)",
  "Ver panel": "View home",
  "Partido en directo · minuto a minuto": "Live match · minute by minute",
  "Velocidad:": "Speed:",
  "Narración del partido": "Match commentary",
  "Saltar al final": "Skip to the end",
  // Fin de temporada
  "Fin de temporada": "End of season",
  "Tu posición": "Your position",
  "Goles a favor": "Goals for",
  "Goles en contra": "Goals against",
  Diferencia: "Goal difference",
  "Presupuesto final": "Final budget",
  Premio: "Prize money",
  Objetivo: "Target",
  "Objetivo cumplido": "Target met",
  Sí: "Yes",
  No: "No",
  "Confianza directiva": "Board confidence",
  Taquilla: "Gate receipts",
  Patrocinio: "Sponsorship",
  "Derechos de TV": "TV rights",
  Salarios: "Wages",
  "Crónica de la temporada": "Season report",
  "Generar crónica": "Generate report",
  "Redactando…": "Writing…",
  "Crónica generada con IA": "Report generated with AI",
  "Crónica local (añade tu clave IA en Más → Ajustes)":
    "Local report (add your AI key in More → Settings)",
  "Máximo goleador": "Top scorer",
  "Empezar nueva temporada": "Start new season",
  "Descargar resumen (PNG)": "Download summary (PNG)",
  "Ver historial": "View history",
  // Plantilla
  "Volver a la plantilla": "Back to squad",
  Táctica: "Tactics",
  Formación: "Formation",
  "Ataque por bandas": "Wing attack",
  "Dos puntas": "Two strikers",
  "Dominio del medio": "Midfield control",
  "Doble pivote": "Double pivot",
  "Estilo de juego": "Playing style",
  Equilibrado: "Balanced",
  "Presión alta": "High pressing",
  Posesión: "Possession",
  Contraataque: "Counter-attack",
  "Sin cambios tácticos": "No tactical changes",
  "Más goles a favor y en contra": "More goals for and against",
  "Menos ocasiones del rival": "Fewer chances for the rival",
  "Mejor fuera de casa": "Better away from home",
  "Campo con los once titulares": "Pitch with the starting eleven",
  Banquillo: "Bench",
  Suplente: "Substitute",
  Titular: "Starter",
  Cantera: "Academy",
  "No quedan canteranos por subir esta temporada.":
    "No academy players left to promote this season.",
  "Subir al primer equipo": "Promote to first team",
  Cedidos: "Loaned out",
  "vuelve al final de temporada": "returns at the end of the season",
  Ojeadores: "Scouts",
  Posición: "Position",
  Delantero: "Forward",
  Medio: "Midfielder",
  Defensa: "Defender",
  Portero: "Goalkeeper",
  "Edad máxima": "Maximum age",
  "Potencial mínimo": "Minimum potential",
  "Enviar ojeador (2 M€)": "Send scout (€2M)",
  "Sin informes. Un ojeador cuesta 2 M€ y tiene un porcentaje de acierto: si falla, el jugador llega peor de lo anunciado.":
    "No reports. A scout costs €2M and has an accuracy rate: if he is wrong, the player arrives worse than advertised.",
  Jugador: "Player",
  Edad: "Age",
  Val: "Ovr",
  Forma: "Form",
  "Cansanc.": "Fatigue",
  Valor: "Value",
  Porteros: "Goalkeepers",
  Defensas: "Defenders",
  Medios: "Midfielders",
  Delanteros: "Forwards",
  "Quiere salir": "Wants to leave",
  Capitán: "Captain",
  Vender: "Sell",
  "Sí, vender": "Yes, sell",
  "Renovar contrato": "Renew contract",
  "Salario anual (M€)": "Annual wage (€M)",
  "Duración (años)": "Length (years)",
  "Ofrecer renovación": "Offer renewal",
  Estado: "Condition",
  Cansancio: "Fatigue",
  "Ceder hasta final de temporada": "Loan out until the end of the season",
  Ritmo: "Pace",
  Tiro: "Shooting",
  Pase: "Passing",
  Regate: "Dribbling",
  Físico: "Physical",
  Valoración: "Rating",
  // Mercado
  "Volver al mercado": "Back to market",
  "Ese jugador ya no está en el mercado.": "That player is no longer on the market.",
  "Comparación con tu equipo": "Comparison with your team",
  "No tienes ningún jugador en esa posición.": "You have no player in that position.",
  Mercado: "Market",
  "Tu situación": "Your situation",
  "Ventana de fichajes abierta": "Transfer window open",
  "Ventana de fichajes cerrada": "Transfer window closed",
  "Buscar por nombre…": "Search by name…",
  "Buscar por nombre": "Search by name",
  "Filtrar por posición": "Filter by position",
  Todas: "All",
  "Valoración mín.": "Min. rating",
  "Valoración máx.": "Max. rating",
  "Edad máx.": "Max. age",
  "Precio máx. (M€)": "Max. price (€M)",
  Buscar: "Search",
  Anterior: "Previous",
  Siguiente: "Next",
  "Ningún jugador cumple esos filtros.": "No player matches those filters.",
  Fichar: "Sign",
  año: "year",
  años: "years",
  // Tabla
  "Tras 0 jornadas": "After 0 matchdays",
  Champions: "Champions",
  "Europa League": "Europa League",
  "Conference League": "Conference League",
  Descenso: "Relegation",
  Equipo: "Team",
  "Partidos jugados": "Matches played",
  "Partidos ganados": "Matches won",
  "Partidos empatados": "Matches drawn",
  "Partidos perdidos": "Matches lost",
  "Diferencia de goles": "Goal difference",
  Pts: "Pts",
  // Calendario
  Calendario: "Fixtures",
  Actual: "Current",
  // Historial
  Historial: "History",
  "Todavía no has terminado ninguna temporada. Tu historial aparecerá aquí.":
    "You have not finished a season yet. Your history will appear here.",
  // Más
  "La Copa del Rey y las competiciones europeas se juegan al terminar la liga (jornada 38).":
    "The Copa del Rey and European competitions are played after the league ends (matchday 38).",
  "Premio europeo:": "European prize:",
  "Sala de trofeos": "Trophy room",
  "Aún no has ganado títulos. La primera copa está por llegar.":
    "You have not won any titles yet. The first trophy is on its way.",
  Logros: "Achievements",
  "Récords históricos": "All-time records",
  "Jugador A": "Player A",
  "Jugador B": "Player B",
  Atributo: "Attribute",
  "Equipo para el reto diario": "Team for the daily challenge",
  "Empezar reto diario": "Start daily challenge",
  "Ranking local": "Local ranking",
  "Aún no hay resultados del reto de hoy.": "No results for today's challenge yet.",
  Idioma: "Language",
  "Asistente IA (opcional)": "AI assistant (optional)",
  "Sin clave se usan crónicas locales con plantillas. Si pegas tu propia clave de API, se guarda solo en este navegador y se usa para generar crónicas. Nunca se incluye en el código ni se envía a nuestros servidores.":
    "Without a key, local template reports are used. If you paste your own API key, it is stored only in this browser and used to generate reports. It is never included in the code or sent to our servers.",
  "Clave de API (solo en tu navegador)": "API key (browser only)",
  Modelo: "Model",
  "Guardar ajustes de IA": "Save AI settings",
  "Clave borrada. Se usarán las crónicas locales.":
    "Key deleted. Local reports will be used.",
  "Clave guardada solo en este navegador.": "Key saved in this browser only.",
  "Sin noticias todavía.": "No news yet.",
  // Logros
  "Campeón de LaLiga": "LaLiga champion",
  "Clasificado para la Champions": "Qualified for the Champions League",
  "Temporada de 90 o más puntos": "90 points or more in a season",
  "Tres temporadas al frente del club": "Three seasons at the club",
  "Campeón de la Copa del Rey": "Copa del Rey winner",
  "Campeón de Europa": "European champion",
  // Objetivos del motor (texto corto)
  "Ganar LaLiga": "Win LaLiga",
  "Clasificarse para la Champions": "Qualify for the Champions League",
  "Entrar en Europa": "Reach Europe",
  "Terminar en la mitad alta": "Finish in the top half",
  "Pelear por el título": "Challenge for the title",
  "Salvar la categoría con margen": "Stay up comfortably",
  "Evitar el descenso": "Avoid relegation",
  "Ronda previa": "Preliminary round",
  "Octavos de final": "Round of 16",
  "Cuartos de final": "Quarter-finals",
  Semifinal: "Semi-final",
  Final: "Final",
  // Bloque A: carrera y directiva
  "Carrera y directiva": "Career and board",
  "Abrir carrera y directiva": "Open career and board",
  "Objetivos de la directiva, confianza, vestuario, rueda de prensa y salón de la fama.":
    "Board objectives, confidence, dressing room, press conference and hall of fame.",
  "Inicio › Carrera y directiva": "Home › Career and board",
  "Migas de pan": "Breadcrumb",
  "Arrastra para ordenar": "Drag to reorder",
  "Objetivos de la directiva": "Board objectives",
  Vestuario: "Dressing room",
  "Rueda de prensa y redes": "Press conference and social media",
  "Historial y salón de la fama": "History and hall of fame",
  Objetivos: "Objectives",
  "Rueda de prensa": "Press conference",
  "Salón de la fama": "Hall of fame",
  "Secciones de carrera": "Career sections",
  "Puesto en la liga": "League position",
  "Balance económico": "Financial balance",
  "Minutos a la cantera": "Academy minutes",
  "Confianza de la directiva": "Board confidence",
  Moral: "Morale",
  Afición: "Fans",
  "Objetivos cumplidos": "Objectives met",
  "Objetivo de la directiva cumplido: los tres frentes están en verde.":
    "Board objective met: all three fronts are green.",
  "La directiva vigila el puesto, el balance y los minutos de la cantera.":
    "The board is watching the position, the balance and the academy minutes.",
  "La directiva te ha destituido": "The board has dismissed you",
  "Ofertas de otros clubes": "Offers from other clubs",
  "Toca un grupo para ver sus jugadores.": "Tap a group to see its players.",
  Conflictos: "Conflicts",
  "Sin conflictos: el vestuario está tranquilo.":
    "No conflicts: the dressing room is calm.",
  "Gravedad alta": "High severity",
  "Gravedad media": "Medium severity",
  "No hay rueda de prensa pendiente. Se convoca después de cada jornada.":
    "No press conference pending. It is called after each matchday.",
  "Sin asignar": "Unassigned",
  "Respuesta dada. Mira la consecuencia en las noticias y en la confianza.":
    "Answer given. Check the consequence in the news and in the confidence.",
  "Has aceptado la oferta: ya entrenas a tu nuevo club.":
    "You accepted the offer: you now manage your new club.",
  "Vitrina de trofeos": "Trophy cabinet",
  "Aún no hay títulos en la vitrina.": "No titles in the cabinet yet.",
  "Camisetas retiradas": "Retired shirts",
  "Ninguna camiseta retirada. Se retira la del máximo goleador veterano (32 años o más, 12 goles o más) al cerrar la temporada.":
    "No retired shirts. The shirt of the veteran top scorer (32 or older, 12 goals or more) is retired at the end of the season.",
  "Línea de tiempo del club": "Club timeline",
  "Todavía no has terminado ninguna temporada. La línea de tiempo empezará con la primera.":
    "You have not finished a season yet. The timeline will start with the first one.",
  Leyendas: "Legends",
  "Las leyendas llegan con temporadas memorables.":
    "Legends come from memorable seasons.",
  "Sin máximo goleador registrado.": "No top scorer recorded.",
  "Rueda de prensa pendiente": "Press conference pending",
  "Tienes ofertas de otros clubes. Revísalas en Carrera y directiva.":
    "You have offers from other clubs. Check them in Career and board.",
  "Ver ofertas de clubes": "View club offers",
  "Atender rueda de prensa": "Attend press conference",
  "No se pudo cargar la carrera. Vuelve al panel e inténtalo de nuevo.":
    "The career could not be loaded. Go back to the home screen and try again.",
  // Bloque B: partido y táctica
  "Informe del rival": "Rival report",
  "Líneas de fuerza": "Strength by line",
  "Tú frente al rival. Cuanto más larga la barra, mejor valoración.":
    "You against the rival. The longer the bar, the better the rating.",
  "Forma reciente": "Recent form",
  Tú: "You",
  Rival: "Rival",
  "Puntos débiles": "Weak points",
  "Alineación probable": "Probable line-up",
  "Plan del partido": "Match plan",
  "Plan del partido guardado.": "Match plan saved.",
  "El plan modifica las ocasiones esperadas solo en este partido.":
    "The plan changes expected chances for this match only.",
  "No hay próximo partido. El informe del rival aparece cuando hay jornada pendiente.":
    "There is no next match. The rival report appears when a matchday is pending.",
  // Bloque B: pizarra avanzada
  "Pizarra avanzada": "Tactical board",
  "Ajusta el plan del equipo. 50 es neutro; los cambios se guardan y se aplican en los próximos partidos.":
    "Adjust the team plan. 50 is neutral; changes are saved and used in the next matches.",
  Presión: "Pressing",
  Anchura: "Width",
  "Línea defensiva": "Defensive line",
  "Balón parado": "Set pieces",
  "Presionar arriba suma ataque y riesgo atrás; también cansa más al equipo.":
    "Pressing high adds attack and risk at the back; it also tires the squad more.",
  "Abrir el campo da más ataque y algo menos de riesgo.":
    "Opening up the pitch gives more attack and slightly less risk.",
  "Adelantar la línea da más ataque y más riesgo.":
    "Pushing the line up gives more attack and more risk.",
  "Más trabajo de balón parado mejora el ataque y baja algo el riesgo.":
    "More set-piece work improves the attack and slightly lowers the risk.",
  "Volver a valores neutros": "Back to neutral values",
  "Órdenes individuales": "Individual orders",
  "Atacar suma ataque y riesgo; defender resta ambos. Equilibrado no cambia nada.":
    "Attack adds attack and risk; defend reduces both. Balanced changes nothing.",
  Atacar: "Attack",
  Defender: "Defend",
  " de 100": " of 100",
  // Bloque B: cambios y ajustes en directo
  "Cambios y ajustes": "Substitutions and adjustments",
  "Abrir cambios y ajustes": "Open substitutions and adjustments",
  "El cambio se aplica desde el minuto actual y cambia el resto del partido. Los goles y eventos ya jugados se mantienen.":
    "The change applies from the current minute and changes the rest of the match. Goals and events already played stay.",
  "El partido ha terminado: no se pueden hacer más cambios.":
    "The match is over: no more changes can be made.",
  "No hay datos del partido para hacer cambios.":
    "There is no match data to make changes.",
  "Energía y estado de la plantilla": "Squad energy and condition",
  "En el campo": "On the pitch",
  Sale: "Out",
  Entra: "In",
  "Sin cambio": "No change",
  Ofensivo: "Attacking",
  Defensivo: "Defensive",
  "Ajuste táctico": "Tactical adjustment",
  "Sin cambios": "No changes",
  "Más ataque y más riesgo": "More attack and more risk",
  "Menos ataque y menos riesgo": "Less attack and less risk",
  "Aplicar cambio": "Apply change",
  Cerrar: "Close",
  "Elige jugadores distintos para salir y entrar.":
    "Pick different players to go out and come in.",
  "Elige un cambio o un ajuste táctico.": "Pick a substitution or a tactical adjustment.",
  "Un cambio necesita un jugador que sale y otro que entra.":
    "A substitution needs one player going out and another coming in.",
  // Bloque B: repetición 2D
  "Repetición 2D": "2D replay",
  "Elige un momento y reproduce la jugada: trayectoria del balón, jugadores y marcador.":
    "Pick a moment and play the move: ball path, players and score.",
  "Momentos de la repetición": "Replay moments",
  "No hay ocasiones clave para repetir en este partido.":
    "There are no key chances to replay in this match.",
  "Ver último partido": "View last match",
  // Bloque C: lesiones, entrenamiento y cuerpo técnico
  "Lesiones y parte médico": "Injuries and medical report",
  "Cuerpo técnico y médico": "Coaching and medical staff",
  "Contrata y mejora el cuerpo técnico con el presupuesto de fichajes. Se guarda para las próximas temporadas.":
    "Hire and upgrade the staff with the transfer budget. It is kept for the next seasons.",
  "Sin contratar": "Not hired",
  "Nivel máximo": "Max level",
  Contratar: "Hire",
  Mejorar: "Upgrade",
  "Presupuesto insuficiente.": "Not enough budget.",
  Recaída: "Relapse",
  "Cuerpo técnico actualizado.": "Staff updated.",
  "No se pudo mejorar: falta presupuesto o ya está al máximo.":
    "Could not upgrade: not enough budget or already at max.",
  "Una nueva lesión poco después de volver es una recaída: dura más jornadas. El cuerpo médico reduce la baja y el riesgo.":
    "A new injury shortly after returning is a relapse: it lasts more matchdays. The medical staff reduces the time out and the risk.",
  "Entrenamiento individual": "Individual training",
  "Elige un foco de entrenamiento y, si quieres, un mentor veterano (28 años o más) para cada joven (sub-24). Cada jornada puede sumar una sesión y mejorar sus atributos.":
    "Pick a training focus and, if you want, a veteran mentor (28 or older) for each young player (under 24). Each matchday may add a session and improve their attributes.",
  "No hay jugadores jóvenes (sub-23) en la plantilla.":
    "There are no young players (under 24) in the squad.",
  Foco: "Focus",
  Mentor: "Mentor",
  "Sin foco": "No focus",
  Ataque: "Attack",
  Portería: "Goalkeeping",
  "Sin mentor": "No mentor",
  "Campo de fútbol con la repetición del momento elegido":
    "Football pitch with the replay of the chosen moment",
  // Bloque D · D1: mercado con agentes, recompra, reventa y trueques
  "Agentes y trueques": "Agents and swaps",
  Agentes: "Agents",
  "Contrata a un agente por posición durante una temporada: sus jugadores cuestan un 10 % menos.":
    "Hire one agent per position for a season: their players cost 10% less.",
  Trueque: "Swap",
  "Ofrece un jugador propio y dinero por un jugador rival. El rival acepta si recibe al menos el 95 % del valor.":
    "Offer one of your players plus cash for a rival player. The rival accepts if it receives at least 95% of the value.",
  Entregas: "You give",
  Recibes: "You receive",
  "Más dinero (M€)": "Plus cash (M€)",
  "Proponer trueque": "Propose swap",
  "Cláusulas de recompra": "Buyback clauses",
  "Porcentajes de reventa": "Resale percentages",
  "Agente contratado por": "Agent hired for",
  "Recompra completada por": "Buyback completed for",
  "Trueque aceptado por el club rival.": "Swap accepted by the rival club.",
  // Bloque D · D2: estadio y ciudad deportiva
  "Estadio y ciudad deportiva": "Stadium and training ground",
  Inversiones: "Investments",
  "Obra iniciada por": "Work started for",
  // Bloque D · D3: selección nacional
  "Selección nacional": "National team",
  "No international windows left this season.": "No international windows left this season.",
  "Última convocatoria": "Latest call-ups",
  "Sin convocados todavía.": "No players called up yet.",
  "Historial de convocatorias": "Call-up history",
  // Bloque D · D4: otras ligas europeas (estimadas)
  "Otras ligas (datos estimados)": "Other leagues (estimated data)",
  "Rivales de las otras ligas europeas": "Rivals from the other European leagues",
  "Rivales de otras ligas (datos estimados)": "Rivals from other leagues (estimated data)",
  "Rivales de las competiciones europeas: Premier League, Serie A, Bundesliga y Ligue 1. Los clubes y sus niveles son estimados, sin fuente verificada.":
    "Rivals in European competitions: Premier League, Serie A, Bundesliga and Ligue 1. Clubs and levels are estimated, with no verified source.",
  "Datos estimados: las listas de clubes y sus niveles no tienen una fuente verificada.":
    "Estimated data: club lists and levels have no verified source.",
};

/** Reglas para textos con números o nombres insertados. */
const REGLAS: Array<[RegExp, string]> = [
  [/^Nivel (\d+)$/, "Level $1"],
  [/^Jornada (\d+) de 38$/, "Matchday $1 of 38"],
  [/^Jornada (\d+)$/, "Matchday $1"],
  [/^Elegir (.+)$/, "Choose $1"],
  [/^(.+) · (POR|DEF|MED|DEL) · Val (\d+) · (.+) · (.+)$/, "$1 · $2 · Ovr $3 · $4 · $5"],
  [/^Plantilla de (.+)$/, "Squad of $1"],
  [/^Temporada (\d+)$/, "Season $1"],
  [/^Campeón de (.+)$/, "$1 champion"],
  [/^Ver la ficha de (.+)$/, "View $1's profile"],
  [/^Fichar a (.+)$/, "Sign $1"],
  [/^Fichar por (.+)$/, "Sign for $1"],
  [/^Fichar \((.+)\)$/, "Sign ($1)"],
  [/^Subir a (.+) al primer equipo$/, "Promote $1 to the first team"],
  [/^Once titular · (.+)$/, "Starting eleven · $1"],
  [/^Lesionado (\d+)$/, "Injured $1"],
  [/^(\d+) jornada$/, "$1 matchday"],
  [/^(\d+) jornadas$/, "$1 matchdays"],
  [/^(\d+) año$/, "$1 year"],
  [/^(\d+) años$/, "$1 years"],
  [/^(\d+) [aA]ños$/, "$1 years"],
  [/^(\d+) año\(s\)$/, "$1 year(s)"],
  [/^(\d+)\.º$/, "$1"],
  [/^(\d+) años$/, "$1 years"],
  [/^(\d+) años ·?/, "$1 years ·"],
  [/^(\d+) años$/, "$1 years"],
  [/^Valoración mín\.$/, "Min. rating"],
  [/^(\d+) años$/, "$1 years"],
  [/^Página (\d+) de (\d+) · (\d+) jugadores$/, "Page $1 of $2 · $3 players"],
  [/^Tras (\d+) jornadas$/, "After $1 matchdays"],
  [/^(\d+)\.º · (\d+) pts · (.+)$/, "$1 · $2 pts · $3"],
  [/^T(\d+)$/, "S$1"],
  [/^Última simulación: (\d+) ms\.$/, "Last simulation: $1 ms."],
  [/^Simular jornada (\d+)$/, "Play matchday $1"],
  [/^Jornada (\d+) · En casa$/, "Matchday $1 · Home"],
  [/^Jornada (\d+) · Fuera de casa$/, "Matchday $1 · Away"],
  [/^Efecto: (.+)$/, "Effect: $1"],
  [/^ · (\d+) % de éxito$/, " · $1% success"],
  [/^(\d+) % de éxito$/, "$1% success"],
  [/^Temporada (\d+) · Objetivo: (.+) \(cumplido\)$/, "Season $1 · Target: $2 (met)"],
  [/^Temporada (\d+) · Objetivo: (.+) \(en juego\)$/, "Season $1 · Target: $2 (in progress)"],
  [/^Objetivo: (.+) · Confianza de la directiva: (\d+)\/100 · Moral: (\d+)\/100$/, "Target: $1 · Board confidence: $2/100 · Morale: $3/100"],
  [/^Confianza: (\d+)\/100 · Moral: (\d+)\/100$/, "Confidence: $1/100 · Morale: $2/100"],
  [/^Ingresos estimados: taquilla (.+) · patrocinio (.+) · TV (.+) · salarios (.+)$/, "Estimated income: gate $1 · sponsorship $2 · TV $3 · wages $4"],
  [/^Muy cansados: (.+)$/, "Very tired: $1"],
  [/^Quieren salir por la baja moral: (.+)$/, "Want to leave due to low morale: $1"],
  [/^Lesionado: le quedan (\d+) jornada$/, "Injured: $1 matchday left"],
  [/^Lesionado: le quedan (\d+) jornadas$/, "Injured: $1 matchdays left"],
  [/^Valor de mercado: (.+) · Salario: (.+)\/año · Contrato: (\d+) años$/, "Market value: $1 · Wage: $2/year · Contract: $3 years"],
  [/^Contrato: (\d+) años$/, "Contract: $1 years"],
  [/^Contrato: (\d+) año$/, "Contract: $1 year"],
  [/^Precio: (.+) · Salario: (.+)\/año · Contrato: (\d+) años$/, "Price: $1 · Wage: $2/year · Contract: $3 years"],
  [/^(.+)\/año$/, "$1/season"],
  [/^(.+) · (\d+) años$/, "$1 · $2 years"],
  [/^(.+) · (POR|DEF|MED|DEL) · (\d+) años · Valoración (\d+)$/, "$1 · $2 · $3 years · Rating $4"],
  [/^(.+) · (POR|DEF|MED|DEL) · (\d+) años · Val (\d+) · Potencial (\d+)$/, "$1 · $2 · $3 years · Ovr $4 · Potential $5"],
  [/^(.+) · (POR|DEF|MED|DEL) · (\d+) años · Val (\d+) · Potencial (\d+) · (.+)$/, "$1 · $2 · $3 years · Ovr $4 · Potential $5 · $6"],
  [/^(.+) \(([^)]+), (\d+) años\) → (.+) · vuelve al final de temporada · (.+)$/, "$1 ($2, $3 years) → $4 · returns at the end of the season · $5"],
  [/^Último informe: (POR|DEF|MED|DEL) · hasta (\d+) años · Acierto del ojeador: (\d+) %\.$/, "Latest report: $1 · up to $2 years · Scout accuracy: $3%."],
  [/^Presupuesto: (.+) · Masa salarial: (.+) \/ tope (.+) · Plantilla: (\d+) jugadores$/, "Budget: $1 · Wage bill: $2 / cap $3 · Squad: $4 players"],
  [/^Valoración: (\d+) vs (\d+) \(([+-]?\d+)\)$/, "Rating: $1 vs $2 ($3)"],
  [/^(.+): (\d+) vs (\d+) \(([+-]?\d+)\)$/, "$1: $2 vs $3 ($4)"],
  [/^Comparación con (.+)$/, "Comparison with $1"],
  [/^¿Seguro que quieres vender a (.+)\?$/, "Are you sure you want to sell $1?"],
  [/^Reto de hoy \((.+)\): todos juegan con la semilla fija (\d+)\. Elige tu equipo y compárate con otros jugadores en este navegador\.$/, "Today's challenge ($1): everyone plays with fixed seed $2. Pick your team and compare with other players in this browser."],
  [/^(\d+)\. (.+) · (\d+)\.º · (\d+) pts$/, "$1. $2 · $3 · $4 pts"],
  [/^Temporadas completadas: (\d+) · Mejor posición: (\d+)\.º · Máximo de puntos: (\d+)\.$/, "Seasons completed: $1 · Best position: $2 · Most points: $3."],
  [/^(\d+)\.º · (\d+) pts · (\d+)-(\d+)$/, "$1 · $2 pts · $3-$4"],
  [/^Campeón: (.+) · Máx\. goleador: (.+) \((\d+)\)$/, "Champion: $1 · Top scorer: $2 ($3)"],
  [/^Evolución de tu posición: (.+)$/, "Your position over time: $1"],
  [/^(.+) contra (.+), jornada (\d+)$/, "$1 vs $2, matchday $3"],
  [/^(\d+): (.+)$/, "$1: $2"],
  [/^Final de temporada$/, "End of season"],
  [/^Temporada (\d+)$/, "Season $1"],
  [/^Temporada (\d+) · Meta (\d+)\.º · Confianza (\d+)\/100$/, "Season $1 · Target $2 · Confidence $3/100"],
  [/^(\d+)\.º de 20 · meta (\d+)\.º$/, "$1 of 20 · target $2"],
  [/^([\d.,]+ M€) de ([\d.,]+ M€)$/, "$1 of $2"],
  [/^(\d+) de (\d+) min$/, "$1 of $2 min"],
  [/^Capitán: (.+) · Segundo: (.+) · Efecto de los conflictos en la moral: ([+-]?\d+)$/, "Captain: $1 · Vice-captain: $2 · Effect of conflicts on morale: $3"],
  [/^Moral (\d+)$/, "Morale $1"],
  [/^Líder: (.+)$/, "Leader: $1"],
  [/^(\d+)\.º · (\d+) pts · Campeón: (.+)$/, "$1 · $2 pts · Champion: $3"],
  [/^Máximo goleador: (.+) \((\d+)\)$/, "Top scorer: $1 ($2)"],
  [/^Sala de prensa · jornada (\d+)$/, "Press room · matchday $1"],
  [/^Aceptar oferta de (.+)$/, "Accept offer from $1"],
  [/^(.+) te ofrece su banquillo para la próxima temporada\. Nivel (\d+)\.$/, "$1 offer you their bench for next season. Level $2."],
];

/** Traduce un texto exacto o por regla; si no hay traducción lo deja igual. */
export function tr(texto: string, idioma: Idioma = idiomaActivo): string {
  if (idioma !== "en") {
    return texto;
  }
  const directo = ES_EN[texto];
  if (directo !== undefined) {
    return directo;
  }
  for (const [patron, reemplazo] of REGLAS) {
    if (patron.test(texto)) {
      return texto.replace(patron, reemplazo);
    }
  }
  return texto;
}

/** Devuelve el texto traducido; `clave` es la clave del diccionario. */
export function t(clave: string, textoEspanol?: string): string {
  const entrada = TEXTOS[clave];
  if (entrada) {
    return idiomaActivo === "en" ? entrada.en : entrada.es;
  }
  return tr(textoEspanol ?? clave);
}

const ATRIBUTOS_TRADUCIR = ["aria-label", "title", "placeholder", "alt"];

function traducirNodoTexto(nodo: Text): void {
  const valor = nodo.nodeValue;
  if (!valor) return;
  const recortado = valor.trim();
  if (recortado === "") return;
  const traducido = tr(recortado);
  if (traducido !== recortado) {
    nodo.nodeValue = valor.replace(recortado, traducido);
  }
}

/** Traduce todos los textos y atributos visibles dentro de un nodo. */
export function traducirDOM(raiz: Node): void {
  if (idiomaActivo !== "en") {
    return;
  }
  const recorrer = (nodo: Node): void => {
    if (nodo.nodeType === Node.TEXT_NODE) {
      traducirNodoTexto(nodo as Text);
      return;
    }
    if (nodo.nodeType !== Node.ELEMENT_NODE) {
      return;
    }
    const elemento = nodo as Element;
    const etiqueta = elemento.tagName;
    if (etiqueta === "SCRIPT" || etiqueta === "STYLE") {
      return;
    }
    for (const atributo of ATRIBUTOS_TRADUCIR) {
      const valor = elemento.getAttribute(atributo);
      if (valor) {
        const traducido = tr(valor);
        if (traducido !== valor) {
          elemento.setAttribute(atributo, traducido);
        }
      }
    }
    for (const hijo of Array.from(elemento.childNodes)) {
      recorrer(hijo);
    }
  };
  recorrer(raiz);
}

let observador: MutationObserver | null = null;

/** Observa cambios del DOM para traducir textos nuevos (directo, avisos…). */
export function observarTraduccion(): void {
  if (observador || typeof MutationObserver === "undefined") {
    return;
  }
  observador = new MutationObserver((cambios) => {
    if (idiomaActivo !== "en") {
      return;
    }
    for (const cambio of cambios) {
      if (cambio.type === "characterData" && cambio.target.nodeType === Node.TEXT_NODE) {
        traducirNodoTexto(cambio.target as Text);
      } else {
        for (const nodo of Array.from(cambio.addedNodes)) {
          traducirDOM(nodo);
        }
      }
    }
  });
  observador.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
  });
}

export const IDIOMAS: Array<{ id: Idioma; etiqueta: string }> = [
  { id: "es", etiqueta: "Español" },
  { id: "en", etiqueta: "English" },
];
