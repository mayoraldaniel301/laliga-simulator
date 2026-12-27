use crate::match_engine::{simulate_match_with_context, MatchEvent, MatchResult};
use crate::models::Team;
use crate::realism;
use serde::{Deserialize, Serialize};

/// Partido del calendario (sin resultado todavía).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Fixture {
    pub jornada: u32,
    pub local_id: String,
    pub visitante_id: String,
}

/// Partido ya jugado, con el resultado del motor de partidos.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MatchdayResult {
    pub jornada: u32,
    pub local_id: String,
    pub visitante_id: String,
    pub resultado: MatchResult,
}

/// Estado completo de una temporada. Viaja de TS a Rust y vuelta en cada llamada WASM.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Season {
    pub equipos: Vec<Team>,
    pub calendario: Vec<Fixture>,
    /// Próxima jornada por jugar (1..=38); 39 cuando la temporada termina.
    pub jornada_actual: u32,
    pub resultados: Vec<MatchdayResult>,
    pub semilla_base: u32,
    /// Equipo del usuario; lo fija la interfaz al empezar la temporada.
    #[serde(default)]
    pub equipo_usuario_id: String,
    /// Ventanas en las que la IA ya ha hecho sus fichajes.
    #[serde(default)]
    pub ventanas_ia_aplicadas: Vec<u32>,
    /// Historial de temporadas terminadas del usuario.
    #[serde(default)]
    pub historial: Vec<crate::offseason::HistoryEntry>,
    /// Moral del vestuario (0-100).
    #[serde(default = "moral_inicial")]
    pub moral: i32,
    /// Confianza de la directiva (0-100).
    #[serde(default = "confianza_inicial")]
    pub confianza_directiva: i32,
    /// Decisión pendiente de resolver por el usuario.
    #[serde(default)]
    pub decision_pendiente: Option<crate::game::Decision>,
    /// Noticias y rumores de la temporada.
    #[serde(default)]
    pub noticias: Vec<crate::game::Noticia>,
    /// Claves ya usadas para no repetir plantillas narrativas.
    #[serde(default)]
    pub eventos_usados: Vec<String>,
    /// Capitán del equipo del usuario.
    #[serde(default)]
    pub capitan: String,
    /// Copa del Rey (se juega al terminar la liga).
    #[serde(default)]
    pub copa: Option<crate::game::Copa>,
    /// Competición europea del usuario, si se clasificó.
    #[serde(default)]
    pub continental: Option<crate::game::Continental>,
    /// Ids de jugadores descontentos que han pedido salir.
    #[serde(default)]
    pub descontentos: Vec<String>,
    /// Número de temporada del club (1 al empezar).
    #[serde(default = "temporada_inicial")]
    pub temporada_numero: u32,
    /// Logros desbloqueados.
    #[serde(default)]
    pub logros: Vec<String>,
    /// Títulos ganados (palmarés).
    #[serde(default)]
    pub palmares: Vec<String>,
    /// Jóvenes promesas de la cantera del equipo del usuario.
    #[serde(default)]
    pub cantera: Vec<crate::academia::CanteraJugador>,
    /// Jugadores cedidos hasta el final de la temporada.
    #[serde(default)]
    pub cesiones: Vec<crate::academia::Cesion>,
    /// Informes de ojeadores con candidatos encontrados.
    #[serde(default)]
    pub ojeos: Vec<crate::academia::InformeOjeo>,
    /// Idioma de la narrativa del motor: "es" o "en".
    #[serde(default = "idioma_defecto")]
    pub idioma: String,
    /// Ofertas de la IA por jugadores del usuario en la ventana actual.
    #[serde(default)]
    pub ofertas: Vec<crate::temporada::OfertaFichaje>,
    /// Ventana en la que se generaron las últimas ofertas.
    #[serde(default)]
    pub ofertas_clave: Option<u32>,
    /// Resultado de la Supercopa de España.
    #[serde(default)]
    pub supercopa: Option<crate::temporada::Supercopa>,
    /// Resultado de la Segunda División simulada.
    #[serde(default)]
    pub segunda: Option<crate::temporada::SegundaDivision>,
    /// Premios de la temporada (Balón de Oro, once ideal...).
    #[serde(default)]
    pub premios: Option<crate::temporada::PremiosTemporada>,
    /// Objetivos de la directiva para esta temporada (Bloque A).
    #[serde(default)]
    pub objetivos: Option<crate::carrera::ObjetivosTemporada>,
    /// Minutos estimados de jugadores sub-21 en la temporada.
    #[serde(default)]
    pub minutos_cantera: u32,
    /// Afición (0-100).
    #[serde(default = "aficion_inicial")]
    pub aficion: i32,
    /// Rueda de prensa pendiente de responder.
    #[serde(default)]
    pub prensa: Option<crate::carrera::RuedaPrensa>,
    /// Ruedas de prensa ya respondidas.
    #[serde(default)]
    pub prensa_usadas: Vec<String>,
    /// Despido de la directiva, si ha ocurrido.
    #[serde(default)]
    pub despido: Option<crate::carrera::Despido>,
    /// Ofertas de otros clubes tras un despido.
    #[serde(default)]
    pub ofertas_club: Vec<crate::carrera::OfertaClub>,
    /// Camisetas retiradas por el club.
    #[serde(default)]
    pub camisetas_retiradas: Vec<crate::carrera::CamisetaRetirada>,
    /// Plan de partido elegido para la jornada indicada (Bloque B).
    #[serde(default)]
    pub plan_partido: Option<String>,
    #[serde(default)]
    pub plan_jornada: Option<u32>,
    /// Pizarra avanzada del equipo del usuario (Bloque B, punto 6).
    #[serde(default)]
    pub pizarra: Option<crate::tactica::Pizarra>,
    /// Cuerpo técnico y médico (Bloque C).
    #[serde(default)]
    pub staff: crate::club::Staff,
    /// Lesiones activas del equipo del usuario con tipo y recaída.
    #[serde(default)]
    pub lesiones: Vec<crate::club::LesionDetalle>,
    /// Riesgo de recaída tras una lesión reciente.
    #[serde(default)]
    pub recaidas: Vec<crate::club::RiesgoRecaida>,
    /// Entrenamiento individual: id de jugador -> foco.
    #[serde(default)]
    pub entrenamientos: std::collections::BTreeMap<String, String>,
    /// Mentor asignado: id de joven -> id de mentor.
    #[serde(default)]
    pub mentores: std::collections::BTreeMap<String, String>,
    /// Sesiones de entrenamiento completadas por jugador.
    #[serde(default)]
    pub sesiones_entrenamiento: std::collections::BTreeMap<String, u32>,
    /// Agentes contratados esta temporada (Bloque D, punto D1).
    #[serde(default)]
    pub agentes_contratados: Vec<String>,
    /// Cláusulas de recompra activas sobre jugadores vendidos (Bloque D, D1).
    #[serde(default)]
    pub recompra: Vec<crate::bloque_d::ClausulaRecompra>,
    /// Porcentajes de reventa sobre jugadores vendidos (Bloque D, D1).
    #[serde(default)]
    pub reventas: Vec<crate::bloque_d::PorcentajeReventa>,
    /// Inversiones en estadio y ciudad deportiva (Bloque D, D2).
    #[serde(default)]
    pub inversiones: crate::bloque_d::Inversiones,
    /// Selección nacional: convocatorias y riesgo de lesión (Bloque D, D3).
    #[serde(default)]
    pub seleccion: crate::bloque_d::Seleccion,
    /// Entrenador elegido en el asistente (Bloque G, Punto 3).
    #[serde(default)]
    pub entrenador_nombre: String,
    #[serde(default)]
    pub entrenador_nacionalidad: String,
    /// Dificultad: facil, normal, dificil o leyenda (Bloque G, Punto 3).
    #[serde(default = "dificultad_defecto")]
    pub dificultad: String,
    /// Modo de juego (Bloque G, Punto 4): clasica, reto-segunda, etc.
    #[serde(default = "modo_defecto")]
    pub modo_juego: String,
    /// Código del objetivo del modo (p. ej. "ascenso"); vacío en clásica.
    #[serde(default)]
    pub modo_objetivo: String,
    /// Torneo rápido de 16 en curso (Bloque G, Punto 4).
    #[serde(default)]
    pub torneo: Option<crate::modos::TorneoRapido>,
    /// Ids de notificaciones ya leídas (Bloque G, Punto 5).
    #[serde(default)]
    pub notificaciones_leidas: Vec<String>,
}

fn dificultad_defecto() -> String {
    "normal".to_string()
}

fn modo_defecto() -> String {
    "clasica".to_string()
}

fn aficion_inicial() -> i32 {
    65
}

fn idioma_defecto() -> String {
    "es".to_string()
}

fn moral_inicial() -> i32 {
    70
}

fn confianza_inicial() -> i32 {
    60
}

fn temporada_inicial() -> u32 {
    1
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Zone {
    #[serde(rename = "champions")]
    Champions,
    #[serde(rename = "europaLeague")]
    EuropaLeague,
    #[serde(rename = "conferenceLeague")]
    ConferenceLeague,
    #[serde(rename = "descenso")]
    Descenso,
    #[serde(rename = "sinZona")]
    SinZona,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StandingRow {
    pub posicion: u32,
    pub equipo_id: String,
    pub nombre: String,
    pub nombre_corto: String,
    pub jugados: u32,
    pub ganados: u32,
    pub empatados: u32,
    pub perdidos: u32,
    pub goles_favor: u32,
    pub goles_contra: u32,
    pub diferencia_goles: i32,
    pub puntos: u32,
    pub zona: Zone,
}

/// Jornada inicial que se jugará al crear la temporada.
const PRIMERA_JORNADA: u32 = 1;
/// Separación entre seeds de jornadas al derivarlos de la semilla base.
const SALTO_SEED_POR_JORNADA: u32 = 1000;
/// Jornadas en las que se aplica la progresión de valoración.
const JORNADA_PROGRESION_MEDIA: u32 = 19;
const JORNADA_PROGRESION_FINAL: u32 = 38;
/// Puntos por victoria / empate.
const PUNTOS_VICTORIA: u32 = 3;
const PUNTOS_EMPATE: u32 = 1;
/// Límites de las zonas de la clasificación (puestos, empezando en 1).
const ULTIMO_PUESTO_CHAMPIONS: u32 = 4;
const PUESTO_EUROPA_LEAGUE: u32 = 5;
const PUESTO_CONFERENCE_LEAGUE: u32 = 6;
const PRIMER_PUESTO_DESCENSO: u32 = 18;

fn zona_de(posicion: u32) -> Zone {
    if posicion <= ULTIMO_PUESTO_CHAMPIONS {
        Zone::Champions
    } else if posicion == PUESTO_EUROPA_LEAGUE {
        Zone::EuropaLeague
    } else if posicion == PUESTO_CONFERENCE_LEAGUE {
        Zone::ConferenceLeague
    } else if posicion >= PRIMER_PUESTO_DESCENSO {
        Zone::Descenso
    } else {
        Zone::SinZona
    }
}

/// Calendario por el algoritmo del círculo.
///
/// Se fija el primer equipo y se rota el resto. En cada jornada se
/// empareja la posición i con la n-1-i. En las jornadas pares (desde 0)
/// es local el primer equipo del par y en las impares el segundo; con la
/// rotación esto alterna el campo y nunca encadena más de 2 partidos
/// seguidos en casa o fuera. La segunda vuelta repite la primera con el
/// campo invertido, en el mismo orden de jornadas.
pub(crate) fn generate_calendar(team_ids: &[String]) -> Vec<Fixture> {
    let n = team_ids.len();
    assert!(n >= 2 && n % 2 == 0, "se necesita un número par de equipos");

    let rotating: Vec<usize> = (1..n).collect();
    let mut ida = Vec::new();
    for round in 0..n - 1 {
        // Equipo fijo + el resto rotado según la jornada.
        let mut circle: Vec<usize> = Vec::with_capacity(n);
        circle.push(0);
        circle.extend((0..n - 1).map(|i| rotating[(i + round) % (n - 1)]));

        for i in 0..n / 2 {
            let a = circle[i];
            let b = circle[n - 1 - i];
            let (local, visitante) = if round % 2 == 0 { (a, b) } else { (b, a) };
            ida.push(Fixture {
                jornada: PRIMERA_JORNADA + round as u32,
                local_id: team_ids[local].clone(),
                visitante_id: team_ids[visitante].clone(),
            });
        }
    }

    let jornadas_ida = n as u32 - 1;
    let mut calendario = ida.clone();
    calendario.extend(ida.iter().map(|f| Fixture {
        jornada: f.jornada + jornadas_ida,
        local_id: f.visitante_id.clone(),
        visitante_id: f.local_id.clone(),
    }));
    calendario
}

/// Crea una temporada con su calendario completo, sin jugar nada.
pub fn create_season(equipos: Vec<Team>, semilla_base: u32) -> Season {
    let team_ids: Vec<String> = equipos.iter().map(|t| t.id.clone()).collect();
    Season {
        calendario: generate_calendar(&team_ids),
        equipo_usuario_id: team_ids.first().cloned().unwrap_or_default(),
        equipos,
        jornada_actual: PRIMERA_JORNADA,
        resultados: Vec::new(),
        semilla_base,
        ventanas_ia_aplicadas: Vec::new(),
        historial: Vec::new(),
        moral: moral_inicial(),
        confianza_directiva: confianza_inicial(),
        decision_pendiente: None,
        noticias: Vec::new(),
        eventos_usados: Vec::new(),
        capitan: String::new(),
        copa: None,
        continental: None,
        descontentos: Vec::new(),
        temporada_numero: temporada_inicial(),
        logros: Vec::new(),
        palmares: Vec::new(),
        cantera: Vec::new(),
        cesiones: Vec::new(),
        ojeos: Vec::new(),
        idioma: "es".to_string(),
        ofertas: Vec::new(),
        ofertas_clave: None,
        supercopa: None,
        segunda: None,
        premios: None,
        objetivos: None,
        minutos_cantera: 0,
        aficion: aficion_inicial(),
        prensa: None,
        prensa_usadas: Vec::new(),
        despido: None,
        ofertas_club: Vec::new(),
        camisetas_retiradas: Vec::new(),
        plan_partido: None,
        plan_jornada: None,
        pizarra: None,
        staff: crate::club::Staff::default(),
        lesiones: Vec::new(),
        recaidas: Vec::new(),
        entrenamientos: std::collections::BTreeMap::new(),
        mentores: std::collections::BTreeMap::new(),
        sesiones_entrenamiento: std::collections::BTreeMap::new(),
        agentes_contratados: Vec::new(),
        recompra: Vec::new(),
        reventas: Vec::new(),
        inversiones: crate::bloque_d::Inversiones::default(),
        seleccion: crate::bloque_d::Seleccion::default(),
        entrenador_nombre: String::new(),
        entrenador_nacionalidad: String::new(),
        dificultad: dificultad_defecto(),
        modo_juego: modo_defecto(),
        modo_objetivo: String::new(),
        torneo: None,
        notificaciones_leidas: Vec::new(),
    }
}

fn total_jornadas(season: &Season) -> u32 {
    season
        .calendario
        .iter()
        .map(|f| f.jornada)
        .max()
        .unwrap_or(0)
}

/// Semilla determinista de un encuentro concreto de una jornada.
pub fn semilla_del_encuentro(
    season: &Season,
    jornada: u32,
    local_id: &str,
    visitante_id: &str,
) -> Option<u32> {
    let indice = season
        .calendario
        .iter()
        .filter(|f| f.jornada == jornada)
        .position(|f| f.local_id == local_id && f.visitante_id == visitante_id)?;
    Some(seed_del_partido(season.semilla_base, jornada, indice as u32))
}

fn seed_del_partido(semilla_base: u32, jornada: u32, indice: u32) -> u32 {
    semilla_base.wrapping_add(jornada * SALTO_SEED_POR_JORNADA + indice)
}

/// Aplica tarjetas y expulsiones de la narración a los jugadores: 5
/// amarillas en la temporada suponen 1 jornada de sanción; una roja
/// directa supone 2 jornadas.
fn aplicar_tarjetas(resultado: &MatchResult, local: &mut Team, visitante: &mut Team) {
    for evento in &resultado.narracion {
        if evento.tipo != "tarjeta" && evento.tipo != "roja" {
            continue;
        }
        if evento.equipo == local.nombre {
            aplicar_evento_a_equipo(local, evento);
        } else if evento.equipo == visitante.nombre {
            aplicar_evento_a_equipo(visitante, evento);
        }
    }
}

fn aplicar_evento_a_equipo(equipo: &mut Team, evento: &MatchEvent) {
    if let Some(jugador) = equipo
        .jugadores
        .iter_mut()
        .find(|j| j.id == evento.jugador_id)
    {
        if evento.tipo == "roja" {
            jugador.sancion_jornadas = jugador.sancion_jornadas.max(2);
        } else {
            jugador.amarillas_temporada += 1;
            if jugador.amarillas_temporada >= 5 {
                jugador.amarillas_temporada = 0;
                jugador.sancion_jornadas = jugador.sancion_jornadas.max(1);
            }
        }
    }
}

/// Simula todos los partidos de la jornada actual y avanza a la siguiente.
/// Determinista: el seed de cada partido sale de la semilla base, la
/// jornada y el índice del partido dentro de la jornada.
pub fn play_matchday(season: &mut Season) {
    let jornada = season.jornada_actual;
    if jornada > total_jornadas(season) {
        return;
    }

    let partidos: Vec<Fixture> = season
        .calendario
        .iter()
        .filter(|f| f.jornada == jornada)
        .cloned()
        .collect();

    // Lesionados al empezar la jornada: hoy les bajará un día de baja.
    let lesionados_al_empezar: Vec<String> = season
        .equipos
        .iter()
        .flat_map(|t| t.jugadores.iter())
        .filter(|j| j.lesion_jornadas_restantes > 0)
        .map(|j| j.id.clone())
        .collect();
    // Sancionados al empezar la jornada: hoy cumplen una de sus jornadas.
    let sancionados_al_empezar: Vec<String> = season
        .equipos
        .iter()
        .flat_map(|t| t.jugadores.iter())
        .filter(|j| j.sancion_jornadas > 0)
        .map(|j| j.id.clone())
        .collect();

    for (indice, fixture) in partidos.iter().enumerate() {
        let indice_local = season
            .equipos
            .iter()
            .position(|t| t.id == fixture.local_id)
            .expect("el calendario referencia un equipo desconocido");
        let indice_visitante = season
            .equipos
            .iter()
            .position(|t| t.id == fixture.visitante_id)
            .expect("el calendario referencia un equipo desconocido");
        let seed = seed_del_partido(season.semilla_base, jornada, indice as u32);

        // Moral del vestuario: solo el equipo del usuario tiene moral
        // propia; los rivales juegan con la moral neutra (70).
        let moral_local = if fixture.local_id == season.equipo_usuario_id {
            season.moral
        } else {
            70
        };
        let moral_visitante = if fixture.visitante_id == season.equipo_usuario_id {
            season.moral
        } else {
            70
        };
        let mods = crate::tactica::mods_usuario(season, jornada);
        let (mods_local, mods_visitante) = if fixture.local_id == season.equipo_usuario_id {
            (mods, crate::match_engine::ModsEquipo::default())
        } else if fixture.visitante_id == season.equipo_usuario_id {
            (crate::match_engine::ModsEquipo::default(), mods)
        } else {
            (
                crate::match_engine::ModsEquipo::default(),
                crate::match_engine::ModsEquipo::default(),
            )
        };
        let mut resultado = crate::match_engine::simulate_match_with_mods(
            &season.equipos[indice_local],
            &season.equipos[indice_visitante],
            seed,
            moral_local,
            moral_visitante,
            &season.idioma,
            mods_local,
            mods_visitante,
        );
        let lesionados_local = realism::apply_match_updates(
            &mut season.equipos[indice_local],
            &resultado,
            true,
            seed,
        );
        let lesionados_visitante = realism::apply_match_updates(
            &mut season.equipos[indice_visitante],
            &resultado,
            false,
            seed,
        );
        resultado.lesiones.extend(lesionados_local.iter().cloned());
        resultado.lesiones.extend(lesionados_visitante.iter().cloned());
        // Presión alta de la pizarra: cansancio extra al terminar.
        let fatiga_extra = crate::tactica::fatiga_extra_pizarra(season);
        if fatiga_extra > 0 {
            let id_usuario = season.equipo_usuario_id.clone();
            if let Some(equipo_usuario) = season.equipos.iter_mut().find(|t| t.id == id_usuario) {
                for j in equipo_usuario.jugadores.iter_mut() {
                    j.cansancio = (j.cansancio + fatiga_extra).min(100);
                }
            }
        }
        // Lesiones del equipo del usuario: tipo, recaída y cuerpo médico.
        let nuevos_lesionados = resultado.lesiones.clone();
        crate::club::procesar_lesiones_jornada(season, jornada, &nuevos_lesionados);
        // Añadir las lesiones nuevas a la narración del partido.
        for (equipo_idx, ids) in [
            (indice_local, &lesionados_local),
            (indice_visitante, &lesionados_visitante),
        ] {
            for id in ids {
                if let Some(j) = season.equipos[equipo_idx]
                    .jugadores
                    .iter()
                    .find(|j| &j.id == id)
                {
                    resultado.narracion.push(MatchEvent {
                        minuto: 70,
                        tipo: "lesion".to_string(),
                        equipo: season.equipos[equipo_idx].nombre.clone(),
                        texto: if season.idioma == "en" {
                            format!("{} goes down injured and cannot continue. ", j.nombre)
                        } else {
                            format!("{} cae lesionado y no puede seguir. ", j.nombre)
                        },
                        jugador_id: j.id.clone(),
                    });
                }
            }
        }
        resultado.narracion.sort_by_key(|e| e.minuto);

        if indice_local < indice_visitante {
            let (izquierda, derecha) = season.equipos.split_at_mut(indice_visitante);
            aplicar_tarjetas(&resultado, &mut izquierda[indice_local], &mut derecha[0]);
        } else {
            let (izquierda, derecha) = season.equipos.split_at_mut(indice_local);
            aplicar_tarjetas(&resultado, &mut derecha[0], &mut izquierda[indice_visitante]);
        }

        season.resultados.push(MatchdayResult {
            jornada,
            local_id: fixture.local_id.clone(),
            visitante_id: fixture.visitante_id.clone(),
            resultado,
        });
    }

    for equipo in season.equipos.iter_mut() {
        for jugador in equipo.jugadores.iter_mut() {
            if lesionados_al_empezar.contains(&jugador.id) {
                jugador.lesion_jornadas_restantes =
                    jugador.lesion_jornadas_restantes.saturating_sub(1);
            }
            if sancionados_al_empezar.contains(&jugador.id) {
                jugador.sancion_jornadas = jugador.sancion_jornadas.saturating_sub(1);
            }
        }
    }
    // Recuperaciones, riesgo de recaída y cuerpo médico (Bloque C).
    crate::club::procesar_recuperacion(season, jornada);
    // Historial de valor de mercado tras la jornada (Bloque G P5).
    for equipo in season.equipos.iter_mut() {
        for jugador in equipo.jugadores.iter_mut() {
            jugador.valor_historial.push(jugador.valor_mercado);
            if jugador.valor_historial.len() > 40 {
                let exceso = jugador.valor_historial.len() - 40;
                jugador.valor_historial.drain(0..exceso);
            }
        }
    }
    // Cuerpo técnico: entrenador de porteros y preparador físico (Bloque C).
    crate::club::aplicar_staff_partido(season);
    // Selección nacional: convocatorias y riesgo de lesión (Bloque D, D3).
    crate::bloque_d::procesar_seleccion(season, jornada);

    season.jornada_actual += 1;
    // Al abrirse la ventana de invierno se generan las ofertas de la IA.
    crate::temporada::generar_ofertas(season);

    if jornada == JORNADA_PROGRESION_MEDIA || jornada == JORNADA_PROGRESION_FINAL {
        realism::aplicar_progresion(
            &mut season.equipos,
            season.semilla_base,
            jornada,
        );
    }
    // Entrenamiento individual de jóvenes con foco y mentor (Bloque C).
    crate::club::aplicar_entrenamientos(season, jornada);

    // Capitán: el mejor jugador del equipo del usuario si aún no hay uno.
    if season.capitan.is_empty() {
        if let Some(equipo) = season
            .equipos
            .iter()
            .find(|t| t.id == season.equipo_usuario_id)
        {
            if let Some(mejor) = equipo
                .jugadores
                .iter()
                .max_by_key(|j| j.valoracion_general)
            {
                season.capitan = mejor.id.clone();
            }
        }
    }
    // Capa narrativa y de gestión.
    crate::game::quizas_generar_decision(season, jornada);
    crate::game::generar_noticia(season, jornada);
    crate::game::actualizar_descontentos(season);
    crate::game::aplicar_moral_a_forma(season);
    crate::carrera::actualizar_tras_jornada(season, jornada);
    if jornada == JORNADA_PROGRESION_FINAL {
        crate::game::cerrar_competiciones(season);
    }
}

/// Simula todas las jornadas pendientes hasta terminar la temporada.
pub fn play_to_end(season: &mut Season) {
    while season.jornada_actual <= total_jornadas(season) {
        play_matchday(season);
    }
}

/// Puntos y diferencia de goles de `equipo` en sus enfrentamientos con `rival`.
fn enfrentamiento_directo(season: &Season, equipo: &str, rival: &str) -> (u32, i32) {
    let mut puntos = 0;
    let mut diferencia = 0;
    for resultado in &season.resultados {
        let (goles_equipo, goles_rival) = if resultado.local_id == equipo
            && resultado.visitante_id == rival
        {
            (
                resultado.resultado.goles_local,
                resultado.resultado.goles_visitante,
            )
        } else if resultado.local_id == rival && resultado.visitante_id == equipo {
            (
                resultado.resultado.goles_visitante,
                resultado.resultado.goles_local,
            )
        } else {
            continue;
        };
        diferencia += goles_equipo as i32 - goles_rival as i32;
        if goles_equipo > goles_rival {
            puntos += PUNTOS_VICTORIA;
        } else if goles_equipo == goles_rival {
            puntos += PUNTOS_EMPATE;
        }
    }
    (puntos, diferencia)
}

/// Clasificación a partir de los resultados jugados.
///
/// Criterio de desempate, en orden: puntos, diferencia de goles, goles a
/// favor; si exactamente dos equipos empatan en todo eso, puntos y
/// diferencia en sus enfrentamientos entre sí; por último, nombre en
/// orden alfabético.
pub fn calculate_standings(season: &Season) -> Vec<StandingRow> {
    let mut rows: Vec<StandingRow> = season
        .equipos
        .iter()
        .map(|t| StandingRow {
            posicion: 0,
            equipo_id: t.id.clone(),
            nombre: t.nombre.clone(),
            nombre_corto: t.nombre_corto.clone(),
            jugados: 0,
            ganados: 0,
            empatados: 0,
            perdidos: 0,
            goles_favor: 0,
            goles_contra: 0,
            diferencia_goles: 0,
            puntos: 0,
            zona: Zone::SinZona,
        })
        .collect();

    for jugado in &season.resultados {
        let gl = jugado.resultado.goles_local;
        let gv = jugado.resultado.goles_visitante;
        let indice_local = rows
            .iter()
            .position(|r| r.equipo_id == jugado.local_id)
            .expect("resultado con equipo local desconocido");
        let indice_visitante = rows
            .iter()
            .position(|r| r.equipo_id == jugado.visitante_id)
            .expect("resultado con equipo visitante desconocido");

        rows[indice_local].jugados += 1;
        rows[indice_visitante].jugados += 1;
        rows[indice_local].goles_favor += gl;
        rows[indice_local].goles_contra += gv;
        rows[indice_visitante].goles_favor += gv;
        rows[indice_visitante].goles_contra += gl;

        if gl > gv {
            rows[indice_local].ganados += 1;
            rows[indice_visitante].perdidos += 1;
            rows[indice_local].puntos += PUNTOS_VICTORIA;
        } else if gl < gv {
            rows[indice_visitante].ganados += 1;
            rows[indice_local].perdidos += 1;
            rows[indice_visitante].puntos += PUNTOS_VICTORIA;
        } else {
            rows[indice_local].empatados += 1;
            rows[indice_visitante].empatados += 1;
            rows[indice_local].puntos += PUNTOS_EMPATE;
            rows[indice_visitante].puntos += PUNTOS_EMPATE;
        }
    }

    for row in &mut rows {
        row.diferencia_goles = row.goles_favor as i32 - row.goles_contra as i32;
    }

    rows.sort_by(|a, b| {
        b.puntos
            .cmp(&a.puntos)
            .then_with(|| b.diferencia_goles.cmp(&a.diferencia_goles))
            .then_with(|| b.goles_favor.cmp(&a.goles_favor))
            .then_with(|| a.nombre.cmp(&b.nombre))
    });

    // Desempate directo solo cuando empatan exactamente dos equipos.
    let mut i = 0;
    while i < rows.len() {
        let mut j = i + 1;
        while j < rows.len()
            && rows[j].puntos == rows[i].puntos
            && rows[j].diferencia_goles == rows[i].diferencia_goles
            && rows[j].goles_favor == rows[i].goles_favor
        {
            j += 1;
        }
        if j - i == 2 {
            let directo_i = enfrentamiento_directo(season, &rows[i].equipo_id, &rows[i + 1].equipo_id);
            let directo_j = enfrentamiento_directo(season, &rows[i + 1].equipo_id, &rows[i].equipo_id);
            if directo_j > directo_i {
                rows.swap(i, i + 1);
            }
        }
        i = j;
    }

    for (indice, row) in rows.iter_mut().enumerate() {
        row.posicion = indice as u32 + 1;
        row.zona = zona_de(row.posicion);
    }
    rows
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::BTreeMap;

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada_completa(seed: u32) -> Season {
        let mut season = create_season(equipos_reales(), seed);
        play_to_end(&mut season);
        season
    }

    #[test]
    fn calendario_de_380_partidos_sin_enfrentamientos_a_si_mismo() {
        let season = create_season(equipos_reales(), 1);
        assert_eq!(season.calendario.len(), 380);
        for jornada in PRIMERA_JORNADA..=38 {
            assert_eq!(
                season.calendario.iter().filter(|f| f.jornada == jornada).count(),
                10,
                "jornada {jornada}"
            );
        }
        assert!(season.calendario.iter().all(|f| f.local_id != f.visitante_id));
    }

    #[test]
    fn cada_pareja_se_enfrenta_dos_veces_una_en_cada_campo() {
        let season = create_season(equipos_reales(), 1);
        let mut dirigidos: BTreeMap<(&str, &str), usize> = BTreeMap::new();
        for f in &season.calendario {
            *dirigidos
                .entry((f.local_id.as_str(), f.visitante_id.as_str()))
                .or_default() += 1;
        }
        // 380 enfrentamientos dirigidos distintos = cada pareja, una vez en cada campo.
        assert_eq!(dirigidos.len(), 380);
        assert!(dirigidos.values().all(|n| *n == 1));
    }

    #[test]
    fn cada_equipo_es_local_19_veces_y_juega_una_vez_por_jornada() {
        let season = create_season(equipos_reales(), 1);
        for equipo in &season.equipos {
            let en_casa = season.calendario.iter().filter(|f| f.local_id == equipo.id).count();
            let fuera = season
                .calendario
                .iter()
                .filter(|f| f.visitante_id == equipo.id)
                .count();
            assert_eq!((en_casa, fuera), (19, 19), "{}", equipo.id);

            for jornada in PRIMERA_JORNADA..=38 {
                let veces = season
                    .calendario
                    .iter()
                    .filter(|f| {
                        f.jornada == jornada
                            && (f.local_id == equipo.id || f.visitante_id == equipo.id)
                    })
                    .count();
                assert_eq!(veces, 1, "{} en la jornada {jornada}", equipo.id);
            }
        }
    }

    #[test]
    fn sin_rachas_de_mas_de_dos_partidos_seguidos_en_el_mismo_campo() {
        let season = create_season(equipos_reales(), 1);
        for equipo in &season.equipos {
            let mut racha = 0;
            let mut campo_anterior = None;
            let mut maximo = 0;
            for f in &season.calendario {
                let campo = if f.local_id == equipo.id {
                    Some('H')
                } else if f.visitante_id == equipo.id {
                    Some('A')
                } else {
                    None
                };
                if let Some(campo) = campo {
                    racha = if campo_anterior == Some(campo) { racha + 1 } else { 1 };
                    campo_anterior = Some(campo);
                    maximo = maximo.max(racha);
                }
            }
            assert!(maximo <= 2, "{}: racha máxima {maximo}", equipo.id);
        }
    }

    #[test]
    fn mismo_seed_misma_temporada_completa() {
        let primera = temporada_completa(123);
        let segunda = temporada_completa(123);
        assert_eq!(primera, segunda);
        assert_eq!(calculate_standings(&primera), calculate_standings(&segunda));
        assert_eq!(primera.jornada_actual, 39);
        assert_eq!(primera.resultados.len(), 380);
    }

    #[test]
    fn puntos_y_goles_de_la_tabla_coinciden_con_los_resultados() {
        let season = temporada_completa(7);
        let tabla = calculate_standings(&season);

        let puntos_segun_resultados: u32 = season
            .resultados
            .iter()
            .map(|r| {
                let (gl, gv) = (r.resultado.goles_local, r.resultado.goles_visitante);
                if gl == gv { 2 * PUNTOS_EMPATE } else { PUNTOS_VICTORIA }
            })
            .sum();
        assert_eq!(tabla.iter().map(|r| r.puntos).sum::<u32>(), puntos_segun_resultados);

        let goles_favor: u32 = tabla.iter().map(|r| r.goles_favor).sum();
        let goles_contra: u32 = tabla.iter().map(|r| r.goles_contra).sum();
        assert_eq!(goles_favor, goles_contra);
        let goles_en_resultados: u32 = season
            .resultados
            .iter()
            .map(|r| r.resultado.goles_local + r.resultado.goles_visitante)
            .sum();
        assert_eq!(goles_favor, goles_en_resultados);

        assert_eq!(tabla[0].zona, Zone::Champions);
        assert_eq!(tabla[4].zona, Zone::EuropaLeague);
        assert_eq!(tabla[5].zona, Zone::ConferenceLeague);
        assert_eq!(tabla[17].zona, Zone::Descenso);
        assert_eq!(tabla[10].zona, Zone::SinZona);
    }

    #[test]
    fn sanciones_por_tarjetas_y_rojas() {
        let mut equipo = equipos_reales().remove(0);
        let jugador = equipo.jugadores[0].clone();
        let nombre_local = equipo.nombre.clone();
        let otro = equipos_reales().remove(1);
        let evento = |tipo: &str| MatchEvent {
            minuto: 30,
            tipo: tipo.to_string(),
            equipo: nombre_local.clone(),
            texto: String::new(),
            jugador_id: jugador.id.clone(),
        };
        let base = MatchResult {
            goles_local: 0,
            goles_visitante: 0,
            goles_esperados_local: 1.0,
            goles_esperados_visitante: 1.0,
            eventos: Vec::new(),
            jugadores: Vec::new(),
            lesiones: Vec::new(),
            narracion: vec![evento("tarjeta")],
            tarjetas_local: 1,
            tarjetas_visitante: 0,
            rojas_local: 0,
            rojas_visitante: 0,
            penaltis_local: 0,
            penaltis_visitante: 0,
            corners_local: 0,
            corners_visitante: 0,
            posesion_local: 50,
        };

        let mut visitante = otro.clone();
        aplicar_tarjetas(&base, &mut equipo, &mut visitante);
        assert_eq!(equipo.jugadores[0].amarillas_temporada, 1);
        assert_eq!(equipo.jugadores[0].sancion_jornadas, 0);

        // Con 4 amarillas previas, la quinta es sanción de 1 jornada.
        equipo.jugadores[0].amarillas_temporada = 4;
        aplicar_tarjetas(&base, &mut equipo, &mut visitante);
        assert_eq!(equipo.jugadores[0].amarillas_temporada, 0);
        assert_eq!(equipo.jugadores[0].sancion_jornadas, 1);

        // Roja directa: 2 jornadas.
        let roja = MatchResult {
            narracion: vec![evento("roja")],
            ..base
        };
        aplicar_tarjetas(&roja, &mut equipo, &mut visitante);
        assert_eq!(equipo.jugadores[0].sancion_jornadas, 2);
    }

    #[test]
    fn el_fuerte_queda_arriba_y_el_debil_abajo_en_200_temporadas() {
        let equipos = equipos_reales();
        let id_fuerte = equipos
            .iter()
            .max_by_key(|t| t.nivel_general)
            .expect("hay equipos")
            .id
            .clone();
        let id_debil = equipos
            .iter()
            .min_by_key(|t| t.nivel_general)
            .expect("hay equipos")
            .id
            .clone();

        let (mut suma_fuerte, mut suma_debil, mut suma_campeon) = (0u32, 0u32, 0u32);
        let (mut suma_descenso, mut goles, mut partidos) = (0u32, 0u64, 0u64);
        for seed in 0..100 {
            let mut season = create_season(equipos.clone(), seed);
            play_to_end(&mut season);
            let tabla = calculate_standings(&season);
            suma_fuerte += tabla
                .iter()
                .find(|r| r.equipo_id == id_fuerte)
                .expect("el fuerte está en la tabla")
                .posicion;
            suma_debil += tabla
                .iter()
                .find(|r| r.equipo_id == id_debil)
                .expect("el débil está en la tabla")
                .posicion;
            suma_campeon += tabla[0].puntos;
            suma_descenso += tabla[17].puntos;
            for r in &season.resultados {
                goles += (r.resultado.goles_local + r.resultado.goles_visitante) as u64;
                partidos += 1;
            }
        }

        let media_fuerte = suma_fuerte as f64 / 100.0;
        let media_debil = suma_debil as f64 / 100.0;
        let media_campeon = suma_campeon as f64 / 100.0;
        let media_descenso = suma_descenso as f64 / 100.0;
        let media_goles = goles as f64 / partidos as f64;
        assert!(media_fuerte <= 5.0, "posición media del fuerte: {media_fuerte}");
        assert!(media_debil > 10.0, "posición media del débil: {media_debil}");
        assert!(
            (80.0..=95.0).contains(&media_campeon),
            "puntos medios del campeón: {media_campeon}"
        );
        assert!(
            (30.0..=40.0).contains(&media_descenso),
            "puntos medios del 18.º: {media_descenso}"
        );
        assert!(
            (2.6..=2.9).contains(&media_goles),
            "goles medios por partido: {media_goles}"
        );
    }
}
