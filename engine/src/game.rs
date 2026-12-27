// Capa de juego: competiciones (Copa del Rey y torneos europeos),
// finanzas y directiva, moral del vestuario, noticias y decisiones.
use crate::match_engine::{simulate_match_styled, team_strength};
use crate::models::{formacion_titulares, Team};
use crate::season::{calculate_standings, Season};
use serde::{Deserialize, Serialize};

/// RNG determinista compartido (mismo estilo que el resto del motor).
pub fn hash_u64(seed: u32, clave: &str) -> u64 {
    let mut z = (seed as u64)
        ^ clave
            .bytes()
            .fold(0xcbf2_9ce4_8422_2325u64, |hash, b| {
                (hash ^ b as u64).wrapping_mul(0x0000_0100_0000_01b3)
            });
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
}

pub fn fraccion(seed: u32, clave: &str) -> f64 {
    (hash_u64(seed, clave) >> 11) as f64 / (1u64 << 53) as f64
}

pub fn redondear_1(valor: f64) -> f64 {
    (valor * 10.0).round() / 10.0
}

// ===== Competiciones =====

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Eliminatoria {
    pub local_id: String,
    pub local_nombre: String,
    pub visitante_id: String,
    pub visitante_nombre: String,
    pub goles_local: u32,
    pub goles_visitante: u32,
    pub penaltis: bool,
    pub ganador_id: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RondaCopa {
    pub nombre: String,
    pub eliminatorias: Vec<Eliminatoria>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Copa {
    pub rondas: Vec<RondaCopa>,
    pub campeon_id: String,
    pub campeon_nombre: String,
    pub subcampeon_id: String,
    pub subcampeon_nombre: String,
    pub premio_usuario: f64,
    pub campeon_usuario: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RivalEuropeo {
    pub liga: String,
    pub pais: String,
    pub nombre: String,
    pub nivel: u32,
    pub ronda: String,
    pub estimado: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Continental {
    pub competicion: String,
    pub rondas: Vec<String>,
    pub campeon: bool,
    pub premio: f64,
    pub eliminado_en: String,
    /// Rivales de otras ligas (Bloque D, D4); datos estimados.
    #[serde(default)]
    pub rivales: Vec<RivalEuropeo>,
    #[serde(default)]
    pub estimado: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Noticia {
    pub id: String,
    pub jornada: u32,
    pub titulo: String,
    pub texto: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecisionOpcion {
    pub id: String,
    pub etiqueta: String,
    pub descripcion: String,
    pub efecto: String,
    /// Moral, confianza y presupuesto si sale bien.
    pub moral: i32,
    pub confianza: i32,
    pub presupuesto: f64,
    /// Si sale mal (solo cuando hay porcentaje de riesgo).
    pub moral_fallo: i32,
    pub confianza_fallo: i32,
    pub presupuesto_fallo: f64,
    pub exito_pct: u32,
    pub efecto_fallo: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Decision {
    pub id: String,
    pub titulo: String,
    pub texto: String,
    pub opciones: Vec<DecisionOpcion>,
}

fn fuerza_total_equipo(equipo: &Team) -> f64 {
    let f = team_strength(equipo);
    f.ataque + f.medio + f.defensa
}

/// Fuerza total del equipo para resolver eliminatorias y penaltis.
pub fn fuerza_para_sortear(equipo: &Team) -> f64 {
    fuerza_total_equipo(equipo)
}

fn ganador_eliminatoria(
    season: &Season,
    local: &Team,
    visitante: &Team,
    seed: u32,
) -> (u32, u32, bool, String) {
    let r = simulate_match_styled(local, visitante, seed, &local.estilo, &visitante.estilo);
    if r.goles_local != r.goles_visitante {
        let ganador = if r.goles_local > r.goles_visitante {
            local.id.clone()
        } else {
            visitante.id.clone()
        };
        return (r.goles_local, r.goles_visitante, false, ganador);
    }
    // Empate: prórroga y penaltis decididos por fuerza y semilla.
    let fuerza_local = fuerza_total_equipo(local) + 2.0;
    let fuerza_visitante = fuerza_total_equipo(visitante);
    let tirada = fraccion(seed, &format!("penaltis:{}:{}", local.id, visitante.id));
    let gana_local = tirada < fuerza_local / (fuerza_local + fuerza_visitante);
    let (gl, gv) = (r.goles_local + 1, r.goles_visitante + 1);
    let _ = season;
    if gana_local {
        (gl, gv, true, local.id.clone())
    } else {
        (gl, gv, true, visitante.id.clone())
    }
}

fn jugar_eliminatoria(
    season: &Season,
    local: &Team,
    visitante: &Team,
    seed: u32,
) -> Eliminatoria {
    let (gl, gv, penaltis, ganador_id) = ganador_eliminatoria(season, local, visitante, seed);
    Eliminatoria {
        local_id: local.id.clone(),
        local_nombre: local.nombre.clone(),
        visitante_id: visitante.id.clone(),
        visitante_nombre: visitante.nombre.clone(),
        goles_local: gl,
        goles_visitante: gv,
        penaltis,
        ganador_id,
    }
}

fn equipo_por_id<'a>(season: &'a Season, id: &str) -> Option<&'a Team> {
    season.equipos.iter().find(|t| t.id == id)
}

/// Copa del Rey: ronda previa (8 equipos), octavos, cuartos, semifinal y final.
/// Emparejamientos por ranking de nivel y una sola eliminatoria por ronda.
pub fn jugar_copa(season: &Season) -> Copa {
    let mut ordenados: Vec<&Team> = season.equipos.iter().collect();
    ordenados.sort_by(|a, b| {
        b.nivel_general
            .cmp(&a.nivel_general)
            .then_with(|| a.nombre.cmp(&b.nombre))
    });
    if ordenados.len() < 16 {
        return Copa {
            rondas: Vec::new(),
            campeon_id: String::new(),
            campeon_nombre: String::new(),
            subcampeon_id: String::new(),
            subcampeon_nombre: String::new(),
            premio_usuario: 0.0,
            campeon_usuario: false,
        };
    }
    let mut rondas: Vec<RondaCopa> = Vec::new();
    let seed_base = season.semilla_base.wrapping_add(77_000);

    // Ronda previa: equipos 13º a 20º por nivel (8 equipos -> 4 ganadores).
    let mut clasificados: Vec<String> = ordenados[..12].iter().map(|t| t.id.clone()).collect();
    let mut ronda_previa: Vec<Eliminatoria> = Vec::new();
    for i in 0..4 {
        let local = ordenados[12 + i];
        let visitante = ordenados[19 - i];
        let e = jugar_eliminatoria(
            season,
            local,
            visitante,
            seed_base + i as u32,
        );
        clasificados.push(e.ganador_id.clone());
        ronda_previa.push(e);
    }
    rondas.push(RondaCopa {
        nombre: "Ronda previa".to_string(),
        eliminatorias: ronda_previa,
    });

    let nombres_rondas = ["Octavos de final", "Cuartos de final", "Semifinal", "Final"];
    let mut ronda_idx = 0u32;
    while clasificados.len() > 1 {
        // Reordenar por nivel para emparejar fuerte con débil.
        clasificados.sort_by(|a, b| {
            let fa = equipo_por_id(season, a).map(|t| t.nivel_general).unwrap_or(0);
            let fb = equipo_por_id(season, b).map(|t| t.nivel_general).unwrap_or(0);
            fb.cmp(&fa).then_with(|| a.cmp(b))
        });
        let mut siguientes: Vec<String> = Vec::new();
        let mut eliminatorias: Vec<Eliminatoria> = Vec::new();
        let n = clasificados.len();
        for i in 0..n / 2 {
            let local_id = &clasificados[i];
            let visitante_id = &clasificados[n - 1 - i];
            if let (Some(local), Some(visitante)) = (
                equipo_por_id(season, local_id),
                equipo_por_id(season, visitante_id),
            ) {
                let e = jugar_eliminatoria(
                    season,
                    local,
                    visitante,
                    seed_base + 100 + ronda_idx * 50 + i as u32,
                );
                siguientes.push(e.ganador_id.clone());
                eliminatorias.push(e);
            }
        }
        rondas.push(RondaCopa {
            nombre: nombres_rondas[ronda_idx.min(3) as usize].to_string(),
            eliminatorias,
        });
        clasificados = siguientes;
        ronda_idx += 1;
    }

    let campeon_id = clasificados.first().cloned().unwrap_or_default();
    let final_ronda = rondas.last();
    let subcampeon_id = final_ronda
        .and_then(|r| r.eliminatorias.first())
        .map(|e| {
            if e.ganador_id == campeon_id {
                if e.local_id == campeon_id { e.visitante_id.clone() } else { e.local_id.clone() }
            } else if e.local_id == campeon_id {
                e.visitante_id.clone()
            } else {
                e.local_id.clone()
            }
        })
        .unwrap_or_default();
    let nombre_de = |id: &str| {
        equipo_por_id(season, id)
            .map(|t| t.nombre.clone())
            .unwrap_or_else(|| id.to_string())
    };
    let es_usuario_campeon = campeon_id == season.equipo_usuario_id;
    let es_usuario_subcampeon = subcampeon_id == season.equipo_usuario_id;
    let premio_usuario = if es_usuario_campeon {
        25.0
    } else if es_usuario_subcampeon {
        10.0
    } else {
        0.0
    };
    Copa {
        rondas,
        campeon_nombre: nombre_de(&campeon_id),
        subcampeon_id: subcampeon_id.clone(),
        subcampeon_nombre: nombre_de(&subcampeon_id),
        campeon_id,
        premio_usuario,
        campeon_usuario: es_usuario_campeon,
    }
}

/// Equipo extranjero sintético para las competiciones europeas.
fn equipo_europeo(nombre: &str, nivel: u32) -> Team {
    let mut jugadores = Vec::new();
    let reparto = formacion_titulares("4-3-3");
    let mut n = 0;
    for (posicion, cantidad) in reparto {
        for _ in 0..cantidad.max(2) {
            n += 1;
            jugadores.push(crate::models::Player {
                id: format!("eu-{nombre}-{n}"),
                nombre: format!("Jugador {n} ({nombre})"),
                posicion,
                edad: 26,
                valoracion_general: nivel,
                ritmo: nivel,
                tiro: nivel,
                pase: nivel,
                regate: nivel,
                defensa: nivel,
                fisico: nivel,
                valor_mercado: 20.0,
                salario_anual: 2.0,
                anos_contrato_restantes: 2,
                forma: 70,
                cansancio: 0,
                lesion_jornadas_restantes: 0,
                nacionalidad: String::new(),
                dorsal: 0,
                ficticio: false,
                clausula_rescision: 0.0,
                sancion_jornadas: 0,
                amarillas_temporada: 0,
            valor_historial: Vec::new(),
            });
        }
    }
    Team {
        id: format!("eu-{}", nombre.to_lowercase().replace(' ', "-")),
        nombre: nombre.to_string(),
        nombre_corto: nombre.chars().take(3).collect::<String>().to_uppercase(),
        color_principal: "#1f2937".to_string(),
        ciudad: String::new(),
        color_secundario: String::new(),
        camiseta_local_principal: String::new(),
        camiseta_local_secundaria: String::new(),
        camiseta_local_patron: String::new(),
        camiseta_visitante_principal: String::new(),
        camiseta_visitante_secundaria: String::new(),
        camiseta_visitante_patron: String::new(),
        escudo_forma: String::new(),
            escudo_archivo: String::new(),
        estadio: String::new(),
        aforo: 0,
        patrocinador: String::new(),
        presupuesto_fichajes: 50.0,
        tope_salarial: 200.0,
        nivel_general: nivel,
        jugadores,
        formacion: "4-3-3".to_string(),
        estilo: "equilibrado".to_string(),
    }
}

const RIVALES_EUROPEOS: [&str; 16] = [
    "FC Riviera", "Sporting Lisboa", "Ajax Norte", "Olympique Sena", "AC Bruma",
    "Baviera FC", "Inter Puerto", "Manchester Norte", "Borussia Ruhr", "Eintracht Meno",
    "Lazio Monte", "Porto Atlántico", "Celtic Glens", "Galatasaray Bósforo", "PSV Brabante",
    "Anderlecht Bruselas",
];

/// Competición europea: fase de liga de 6 partidos contra rivales
/// sintéticos y eliminatorias a ida y vuelta (octavos, cuartos y
/// semifinal) más la final a partido único.
pub fn jugar_continental(season: &Season) -> Option<Continental> {
    let tabla = calculate_standings(season);
    let fila = tabla.iter().find(|f| f.equipo_id == season.equipo_usuario_id)?;
    let (competicion, premio_campeon, premio_sub, nivel_base) = match fila.posicion {
        1..=4 => ("Champions League", 60.0, 28.0, 80u32),
        5 => ("Europa League", 30.0, 14.0, 74u32),
        6 => ("Conference League", 18.0, 8.0, 69u32),
        _ => return None,
    };
    let usuario = equipo_por_id(season, &season.equipo_usuario_id)?.clone();
    let mut rondas: Vec<String> = Vec::new();
    let mut eliminado_en = String::new();
    let mut premio = 0.0;
    let mut campeon = false;
    // Rivales de Premier League, Serie A, Bundesliga y Ligue 1 (estimados).
    let mut rivales: Vec<RivalEuropeo> = Vec::new();

    // Fase de liga: 6 rivales distintos, 3 en casa y 3 fuera.
    let mut puntos = 0u32;
    let (mut victorias, mut empates, mut derrotas) = (0u32, 0u32, 0u32);
    for i in 0..6u32 {
        let semilla = season.semilla_base.wrapping_add(80_000 + i * 17);
        let (nombre_rival, nivel_rival, liga_rival, pais_rival, estimado_rival) =
            crate::bloque_d::elegir_rival_europeo(semilla, "rival-liga", nivel_base as i32);
        let rival = equipo_europeo(&nombre_rival, nivel_rival);
        rivales.push(RivalEuropeo {
            liga: liga_rival,
            pais: pais_rival,
            nombre: nombre_rival,
            nivel: nivel_rival,
            ronda: "Fase de liga".to_string(),
            estimado: estimado_rival,
        });
        let (local, visitante) = if i % 2 == 0 {
            (usuario.clone(), rival.clone())
        } else {
            (rival.clone(), usuario.clone())
        };
        let r = simulate_match_styled(&local, &visitante, semilla, &local.estilo, &visitante.estilo);
        let gf = if local.id == usuario.id { r.goles_local } else { r.goles_visitante };
        let gc = if local.id == usuario.id { r.goles_visitante } else { r.goles_local };
        if gf > gc {
            victorias += 1;
            puntos += 3;
        } else if gf == gc {
            empates += 1;
            puntos += 1;
        } else {
            derrotas += 1;
        }
    }
    rondas.push(format!(
        "Fase de liga (6 partidos): {victorias}V {empates}E {derrotas}D · {puntos} puntos"
    ));
    if puntos < 7 {
        eliminado_en = "Fase de liga".to_string();
        return Some(Continental {
            competicion: competicion.to_string(),
            rondas,
            campeon: false,
            premio: redondear_1(premio_sub * 0.25),
            eliminado_en,
            rivales,
            estimado: true,
        });
    }

    // Eliminatorias a ida y vuelta (octavos, cuartos y semifinal).
    let rondas_nombres = ["Octavos", "Cuartos", "Semifinal"];
    let fuerzas_rival = [nivel_base + 2, nivel_base + 4, nivel_base + 6];
    for (i, nombre_ronda) in rondas_nombres.iter().enumerate() {
        let semilla = season.semilla_base.wrapping_add(90_000 + i as u32 * 13);
        let (nombre_rival, nivel_rival, liga_rival, pais_rival, estimado_rival) =
            crate::bloque_d::elegir_rival_europeo(semilla, "rival", fuerzas_rival[i] as i32);
        let rival = equipo_europeo(&nombre_rival, nivel_rival);
        rivales.push(RivalEuropeo {
            liga: liga_rival,
            pais: pais_rival,
            nombre: nombre_rival,
            nivel: nivel_rival,
            ronda: nombre_ronda.to_string(),
            estimado: estimado_rival,
        });
        // Ida: usuario en casa. Vuelta: rival en casa.
        let ida = simulate_match_styled(
            &usuario,
            &rival,
            semilla,
            &usuario.estilo,
            &rival.estilo,
        );
        let vuelta = simulate_match_styled(
            &rival,
            &usuario,
            semilla + 7,
            &rival.estilo,
            &usuario.estilo,
        );
        let goles_usuario = ida.goles_local + vuelta.goles_visitante;
        let goles_rival = ida.goles_visitante + vuelta.goles_local;
        let gana_usuario = if goles_usuario != goles_rival {
            goles_usuario > goles_rival
        } else {
            let fuerza_usuario = fuerza_total_equipo(&usuario);
            let fuerza_rival = fuerza_total_equipo(&rival);
            fraccion(semilla, "prorroga") < fuerza_usuario / (fuerza_usuario + fuerza_rival)
        };
        if gana_usuario {
            rondas.push(format!(
                "{} (ida {} {}-{} y vuelta {} {}-{}): global {}-{} (pasa)",
                nombre_ronda, usuario.nombre, ida.goles_local, ida.goles_visitante,
                rival.nombre, vuelta.goles_local, vuelta.goles_visitante,
                goles_usuario, goles_rival
            ));
        } else {
            rondas.push(format!(
                "{} (ida {} {}-{} y vuelta {} {}-{}): global {}-{} (eliminado)",
                nombre_ronda, usuario.nombre, ida.goles_local, ida.goles_visitante,
                rival.nombre, vuelta.goles_local, vuelta.goles_visitante,
                goles_usuario, goles_rival
            ));
            eliminado_en = nombre_ronda.to_string();
            premio = if i == 0 {
                premio_sub * 0.35
            } else if i == 1 {
                premio_sub * 0.6
            } else {
                premio_sub * 0.75
            };
            break;
        }
    }
    // Final a partido único si sigue vivo.
    if eliminado_en.is_empty() {
        let semilla = season.semilla_base.wrapping_add(95_000);
        let (nombre_rival, nivel_rival, liga_rival, pais_rival, estimado_rival) =
            crate::bloque_d::elegir_rival_europeo(semilla, "rival-final", (nivel_base + 9) as i32);
        let rival = equipo_europeo(&nombre_rival, nivel_rival);
        rivales.push(RivalEuropeo {
            liga: liga_rival,
            pais: pais_rival,
            nombre: nombre_rival,
            nivel: nivel_rival,
            ronda: "Final".to_string(),
            estimado: estimado_rival,
        });
        let r = simulate_match_styled(
            &usuario,
            &rival,
            semilla,
            &usuario.estilo,
            &rival.estilo,
        );
        let gana_usuario = if r.goles_local != r.goles_visitante {
            r.goles_local > r.goles_visitante
        } else {
            let fuerza_usuario = fuerza_total_equipo(&usuario);
            let fuerza_rival = fuerza_total_equipo(&rival);
            fraccion(semilla, "prorroga-final") < fuerza_usuario / (fuerza_usuario + fuerza_rival)
        };
        if gana_usuario {
            campeon = true;
            premio = premio_campeon;
            rondas.push(format!(
                "Final: {} {}-{} {} (campeón)",
                usuario.nombre, r.goles_local, r.goles_visitante, rival.nombre
            ));
        } else {
            eliminado_en = "Final".to_string();
            premio = premio_sub;
            rondas.push(format!(
                "Final: {} {}-{} {} (subcampeón)",
                usuario.nombre, r.goles_local, r.goles_visitante, rival.nombre
            ));
        }
    }
    Some(Continental {
        competicion: competicion.to_string(),
        rondas,
        campeon,
        premio: redondear_1(premio),
        eliminado_en,
        rivales,
        estimado: true,
    })
}

// ===== Finanzas y directiva =====

/// Objetivo de la directiva según la posición del club en nivel.
pub fn objetivo_directiva(season: &Season) -> String {
    let mut ordenados: Vec<&Team> = season.equipos.iter().collect();
    ordenados.sort_by(|a, b| b.nivel_general.cmp(&a.nivel_general));
    let posicion = ordenados
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
        .map(|i| i + 1)
        .unwrap_or(10);
    match posicion {
        1..=2 => "Ganar LaLiga".to_string(),
        3..=4 => "Clasificarse para la Champions".to_string(),
        5..=6 => "Entrar en Europa".to_string(),
        7..=14 => "Terminar en la mitad alta".to_string(),
        _ => "Evitar el descenso".to_string(),
    }
}

pub fn objetivo_cumplido(posicion: u32, objetivo: &str) -> bool {
    match objetivo {
        "Ganar LaLiga" => posicion <= 2,
        "Clasificarse para la Champions" => posicion <= 4,
        "Entrar en Europa" => posicion <= 6,
        "Terminar en la mitad alta" => posicion <= 10,
        _ => posicion <= 17,
    }
}

/// Precio medio de la entrada (€) según el nivel deportivo del club.
pub fn precio_entrada(equipo: &Team) -> f64 {
    (25.0 + (equipo.nivel_general as f64 - 70.0) * 0.9).clamp(20.0, 80.0)
}

/// Ocupación media del estadio (0 a 1) según el nivel del equipo.
pub fn ocupacion_media(equipo: &Team) -> f64 {
    (0.72 + (equipo.nivel_general as f64 - 70.0) * 0.006).clamp(0.65, 0.98)
}

/// Ingresos estimados de la temporada para el equipo del usuario:
/// taquilla (19 partidos en casa según aforo, ocupación y precio de la
/// entrada), patrocinio (con prima si el club tiene patrocinador), derechos
/// de TV y salarios.
pub fn ingresos_temporada(equipo: &Team) -> (f64, f64, f64, f64) {
    let nivel = equipo.nivel_general as f64;
    let taquilla = if equipo.aforo > 0 {
        redondear_1(
            equipo.aforo as f64 * 19.0 * ocupacion_media(equipo) * precio_entrada(equipo)
                / 1_000_000.0,
        )
    } else {
        redondear_1(12.0 + (nivel - 70.0).max(0.0) * 0.55)
    };
    let prima_patrocinador = if equipo.patrocinador.is_empty() { 1.0 } else { 1.15 };
    let patrocinio = redondear_1((8.0 + (nivel - 70.0).max(0.0) * 0.45) * prima_patrocinador);
    let tv = redondear_1(30.0 + (nivel - 70.0).max(0.0) * 1.20);
    let salarios = redondear_1(equipo.jugadores.iter().map(|j| j.salario_anual).sum());
    (taquilla, patrocinio, tv, salarios)
}

// ===== Noticias y decisiones =====

const PLANTILLAS_NOTICIA: [(&str, &str); 8] = [
    ("La prensa destaca al equipo", "Los medios nacionales elogian el estado de forma de {equipo} y señalan a {jugador} como pieza clave del proyecto."),
    ("Rumores de mercado", "Varios clubes europeos habrían preguntado por {jugador}. La directiva de {equipo} insiste en que solo saldrá por una oferta importante."),
    ("El vestuario, unido", "Según fuentes cercanas a {equipo}, el grupo está muy comprometido con el cuerpo técnico después de la última sesión."),
    ("Un ojeador en la grada", "Ojeadores de {equipo} estuvieron el fin de semana siguiendo a varios jóvenes promesas del campeonato."),
    ("Aviso de la directiva", "La junta directiva pide calma en las redes sociales y apoya el trabajo diario del entrenador."),
    ("Cantera en ascenso", "El filial de {equipo} encadena buenos resultados y varios jugadores empiezan a entrenar con el primer equipo."),
    ("Rueda de prensa tensa", "El entrenador respondió con firmeza a las preguntas sobre el futuro de {jugador}: «Es nuestro jugador y está muy bien aquí»."),
    ("Ambiente de gala", "La afición de {equipo} agotó las entradas para el próximo partido en casa en menos de dos horas."),
];

const PLANTILLAS_RUMOR: [(&str, &str); 4] = [
    ("Interés por un delantero", "Un club de la Premier habría puesto el nombre de {jugador} en su lista de refuerzos para el próximo mercado."),
    ("Posible renovación", "La dirección deportiva de {equipo} negocia la ampliación del contrato de {jugador} con una subida salarial."),
    ("Cesión a la vista", "Un equipo de la liga ha pedido la cesión de {jugador} hasta final de temporada para darle minutos."),
    ("Subasta por un joven", "Dos clubes siguen de cerca la evolución de {jugador} y podrían presentar ofertas en verano."),
];

const PLANTILLAS_NOTICIA_EN: [(&str, &str); 8] = [
    ("Media praise for the team", "National outlets praise {equipo}'s form and single out {jugador} as a key part of the project."),
    ("Transfer rumours", "Several European clubs have asked about {jugador}. The {equipo} board insists he will only leave for a big offer."),
    ("The dressing room is united", "Sources close to {equipo} say the squad is fully committed to the coaching staff after the latest session."),
    ("A scout in the stands", "Scouts from {equipo} spent the weekend watching several young prospects in the league."),
    ("A warning from the board", "The board asks for calm on social media and backs the manager's daily work."),
    ("Academy on the rise", "The {equipo} youth side is on a good run and several players are starting to train with the first team."),
    ("Tense press conference", "The manager answered firmly when asked about {jugador}'s future: \"He is our player and he is happy here\"."),
    ("A full house", "{equipo} fans sold out the next home match in less than two hours."),
];

const PLANTILLAS_RUMOR_EN: [(&str, &str); 4] = [
    ("Interest in a striker", "A Premier League club has put {jugador} on its shortlist for the next window."),
    ("Possible renewal", "The {equipo} sporting director is in talks over a new deal for {jugador} with a pay rise."),
    ("A loan in sight", "A league club has asked to take {jugador} on loan until the end of the season."),
    ("Bidding war for a youngster", "Two clubs are tracking {jugador} and could make offers in the summer."),
];

fn elegir_jugador_clave(season: &Season, semilla: u32, clave: &str) -> (String, String) {
    let equipo = equipo_por_id(season, &season.equipo_usuario_id);
    let Some(equipo) = equipo else {
        return ("tu equipo".to_string(), "tu jugador franquicia".to_string());
    };
    let idx = (hash_u64(semilla, clave) as usize) % equipo.jugadores.len().max(1);
    let jugador = equipo
        .jugadores
        .get(idx)
        .map(|j| j.nombre.clone())
        .unwrap_or_else(|| "un canterano".to_string());
    (equipo.nombre.clone(), jugador)
}

fn noticia_existe(season: &Season, id: &str) -> bool {
    season.noticias.iter().any(|n| n.id == id)
}

/// Añade una noticia nueva por jornada sin repetir plantilla en la temporada.
pub fn generar_noticia(season: &mut Season, jornada: u32) {
    let base = season.semilla_base ^ (jornada.wrapping_mul(7919));
    let es_rumor = fraccion(base, "rumor") < 0.4;
    let en = season.idioma == "en";
    let total = if es_rumor {
        if en { PLANTILLAS_RUMOR_EN.len() } else { PLANTILLAS_RUMOR.len() }
    } else if en {
        PLANTILLAS_NOTICIA_EN.len()
    } else {
        PLANTILLAS_NOTICIA.len()
    };
    for intento in 0..total {
        let idx = (hash_u64(base, &format!("noticia:{intento}")) as usize + intento) % total;
        let id = format!("{}-{}-{jornada}", if es_rumor { "rumor" } else { "noticia" }, idx);
        let clave_id = format!("{}-{}", if es_rumor { "rumor" } else { "noticia" }, idx);
        if noticia_existe(season, &clave_id) {
            continue;
        }
        let (titulo, plantilla) = if es_rumor {
            if en { PLANTILLAS_RUMOR_EN[idx] } else { PLANTILLAS_RUMOR[idx] }
        } else if en {
            PLANTILLAS_NOTICIA_EN[idx]
        } else {
            PLANTILLAS_NOTICIA[idx]
        };
        let (equipo, jugador) = elegir_jugador_clave(season, base, &id);
        let texto = plantilla
            .replace("{equipo}", &equipo)
            .replace("{jugador}", &jugador);
        season.noticias.insert(0, Noticia { id: clave_id, jornada, titulo: titulo.to_string(), texto });
        season.eventos_usados.push(id);
        return;
    }
}

fn decision_plantilla(indice: usize) -> Decision {
    match indice % 5 {
        0 => Decision {
            id: "rueda-prensa-entrenador".to_string(),
            titulo: "Rueda de prensa caliente".to_string(),
            texto: "Un periodista pregunta si el entrenador se juega el puesto tras los últimos resultados. La directiva espera tu reacción.".to_string(),
            opciones: vec![
                DecisionOpcion {
                    id: "defender".to_string(),
                    etiqueta: "Defender al entrenador".to_string(),
                    descripcion: "Respaldarlo en público con calma.".to_string(),
                    efecto: "+8 confianza, +4 moral".to_string(),
                    moral: 4, confianza: 8, presupuesto: 0.0, moral_fallo: 4, confianza_fallo: 8, presupuesto_fallo: 0.0, exito_pct: 100, efecto_fallo: String::new(),
                },
                DecisionOpcion {
                    id: "exigir".to_string(),
                    etiqueta: "Exigir resultados".to_string(),
                    descripcion: "Poner presión al cuerpo técnico.".to_string(),
                    efecto: "Éxito 55 %: +4 confianza, +6 moral · fallo: -8 moral".to_string(),
                    moral: 6, confianza: 4, presupuesto: 0.0, moral_fallo: -8, confianza_fallo: -4, presupuesto_fallo: 0.0, exito_pct: 55, efecto_fallo: "-8 moral, -4 confianza".to_string(),
                },
            ],
        },
        1 => Decision {
            id: "patrocinador".to_string(),
            titulo: "Oferta de patrocinador".to_string(),
            texto: "Una marca local propone un acuerdo anual con un pago inmediato y actos promocionales en el descanso.".to_string(),
            opciones: vec![
                DecisionOpcion {
                    id: "firmar".to_string(),
                    etiqueta: "Firmar el acuerdo".to_string(),
                    descripcion: "Ingresa 6 M€ ahora, pero los actos molestan al vestuario.".to_string(),
                    efecto: "+6 M€, -3 moral".to_string(),
                    moral: -3, confianza: 2, presupuesto: 6.0, moral_fallo: -3, confianza_fallo: 2, presupuesto_fallo: 6.0, exito_pct: 100, efecto_fallo: String::new(),
                },
                DecisionOpcion {
                    id: "rechazar".to_string(),
                    etiqueta: "Rechazar y centrarse en el juego".to_string(),
                    descripcion: "Proteges la rutina del equipo.".to_string(),
                    efecto: "+3 moral, -2 confianza".to_string(),
                    moral: 3, confianza: -2, presupuesto: 0.0, moral_fallo: 3, confianza_fallo: -2, presupuesto_fallo: 0.0, exito_pct: 100, efecto_fallo: String::new(),
                },
            ],
        },
        2 => Decision {
            id: "vestuario-charla".to_string(),
            titulo: "Tensión en el vestuario".to_string(),
            texto: "Un veterano se ha quejado de los minutos de los jóvenes. El grupo espera que tomes partido.".to_string(),
            opciones: vec![
                DecisionOpcion {
                    id: "jovenes".to_string(),
                    etiqueta: "Dar minutos a los jóvenes".to_string(),
                    descripcion: "Apuesta por la cantera y el futuro.".to_string(),
                    efecto: "Éxito 60 %: +6 moral, +4 confianza · fallo: -5 confianza".to_string(),
                    moral: 6, confianza: 4, presupuesto: 0.0, moral_fallo: -3, confianza_fallo: -5, presupuesto_fallo: 0.0, exito_pct: 60, efecto_fallo: "-3 moral, -5 confianza".to_string(),
                },
                DecisionOpcion {
                    id: "veteranos".to_string(),
                    etiqueta: "Mantener a los veteranos".to_string(),
                    descripcion: "Premia la experiencia y el orden.".to_string(),
                    efecto: "+3 moral, +1 confianza".to_string(),
                    moral: 3, confianza: 1, presupuesto: 0.0, moral_fallo: 3, confianza_fallo: 1, presupuesto_fallo: 0.0, exito_pct: 100, efecto_fallo: String::new(),
                },
            ],
        },
        3 => Decision {
            id: "agente-representante".to_string(),
            titulo: "Un agente llama a la puerta".to_string(),
            texto: "El representante de tu mejor jugador pide una mejora salarial y una prima de renovación para parar los rumores.".to_string(),
            opciones: vec![
                DecisionOpcion {
                    id: "pagar".to_string(),
                    etiqueta: "Pagar la prima (4 M€)".to_string(),
                    descripcion: "Aseguras la paz en el vestuario.".to_string(),
                    efecto: "-4 M€, +6 moral, +3 confianza".to_string(),
                    moral: 6, confianza: 3, presupuesto: -4.0, moral_fallo: 6, confianza_fallo: 3, presupuesto_fallo: -4.0, exito_pct: 100, efecto_fallo: String::new(),
                },
                DecisionOpcion {
                    id: "negociar".to_string(),
                    etiqueta: "Negociar a la baja".to_string(),
                    descripcion: "Ofrecer una mejora menor.".to_string(),
                    efecto: "Éxito 50 %: -1 M€, +2 moral · fallo: -6 moral".to_string(),
                    moral: 2, confianza: 1, presupuesto: -1.0, moral_fallo: -6, confianza_fallo: -2, presupuesto_fallo: 0.0, exito_pct: 50, efecto_fallo: "-6 moral, -2 confianza".to_string(),
                },
            ],
        },
        _ => Decision {
            id: "directiva-presupuesto".to_string(),
            titulo: "La directiva revisa el presupuesto".to_string(),
            texto: "Los números del club aprietan. Puedes pedir un esfuerzo extra o ajustar gastos desde ya.".to_string(),
            opciones: vec![
                DecisionOpcion {
                    id: "invertir".to_string(),
                    etiqueta: "Pedir más presupuesto".to_string(),
                    descripcion: "Buscar ingresos extraordinarios.".to_string(),
                    efecto: "Éxito 50 %: +5 M€ · fallo: -4 confianza".to_string(),
                    moral: 0, confianza: 2, presupuesto: 5.0, moral_fallo: -2, confianza_fallo: -4, presupuesto_fallo: 0.0, exito_pct: 50, efecto_fallo: "-2 moral, -4 confianza".to_string(),
                },
                DecisionOpcion {
                    id: "ajustar".to_string(),
                    etiqueta: "Ajustar gastos".to_string(),
                    descripcion: "Austeridad para no hipotecar el club.".to_string(),
                    efecto: "+4 confianza, -2 moral".to_string(),
                    moral: -2, confianza: 4, presupuesto: 0.0, moral_fallo: -2, confianza_fallo: 4, presupuesto_fallo: 0.0, exito_pct: 100, efecto_fallo: String::new(),
                },
            ],
        },
    }
}

/// Traduce al inglés una decisión generada (títulos, textos y opciones).
fn traducir_decision(d: &mut Decision) {
    let (titulo, texto) = match d.id.as_str() {
        "rueda-prensa-entrenador" => (
            "Heated press conference",
            "A journalist asks whether the manager is fighting for his job after recent results. The board waits for your reaction.",
        ),
        "patrocinador" => (
            "Sponsor offer",
            "A local brand proposes a one-year deal with an upfront payment and promotional events at half-time.",
        ),
        "vestuario-charla" => (
            "Tension in the dressing room",
            "A veteran has complained about the minutes given to young players. The squad expects you to take a side.",
        ),
        "agente-representante" => (
            "An agent calls",
            "Your best player's agent asks for a pay rise and a renewal bonus to stop the rumours.",
        ),
        _ => (
            "The board reviews the budget",
            "The club's finances are tight. You can ask for extra effort or cut spending now.",
        ),
    };
    d.titulo = titulo.to_string();
    d.texto = texto.to_string();
    for opcion in d.opciones.iter_mut() {
        let (etiqueta, descripcion, efecto, efecto_fallo) = match opcion.id.as_str() {
            "defender" => ("Back the manager", "Support him in public calmly.", "+8 trust, +4 morale", ""),
            "exigir" => ("Demand results", "Put pressure on the coaching staff.", "55% success: +4 trust, +6 morale · fail: -8 morale", "-8 morale, -4 trust"),
            "firmar" => ("Sign the deal", "Get 6 M€ now, but the events upset the dressing room.", "+6 M€, -3 morale", ""),
            "rechazar" => ("Decline and focus on football", "Protect the team's routine.", "+3 morale, -2 trust", ""),
            "jovenes" => ("Give minutes to youngsters", "Bet on the academy and the future.", "60% success: +6 morale, +4 trust · fail: -5 trust", "-3 morale, -5 trust"),
            "veteranos" => ("Keep the veterans", "Reward experience and order.", "+3 morale, +1 trust", ""),
            "pagar" => ("Pay the bonus (4 M€)", "Secure peace in the dressing room.", "-4 M€, +6 morale, +3 trust", ""),
            "negociar" => ("Negotiate down", "Offer a smaller raise.", "50% success: -1 M€, +2 morale · fail: -6 morale", "-6 morale, -2 trust"),
            "invertir" => ("Ask for more budget", "Look for extra income.", "50% success: +5 M€ · fail: -4 trust", "-2 morale, -4 trust"),
            "ajustar" => ("Cut spending", "Austerity to protect the club.", "+4 trust, -2 morale", ""),
            _ => (opcion.etiqueta.as_str(), opcion.descripcion.as_str(), opcion.efecto.as_str(), opcion.efecto_fallo.as_str()),
        };
        opcion.etiqueta = etiqueta.to_string();
        opcion.descripcion = descripcion.to_string();
        opcion.efecto = efecto.to_string();
        opcion.efecto_fallo = efecto_fallo.to_string();
    }
}

/// Una decisión nueva por temporada en las jornadas marcadas.
pub fn quizas_generar_decision(season: &mut Season, jornada: u32) {
    if season.decision_pendiente.is_some() {
        return;
    }
    if ![6, 13, 20, 27, 34].contains(&jornada) {
        return;
    }
    let indice = (season.temporada_numero as usize)
        .wrapping_add((jornada as usize) / 7)
        + (season.eventos_usados.len() % 5);
    let mut decision = decision_plantilla(indice);
    // Evitar repetir la misma decisión en la misma partida.
    let mut intentos = 0;
    while season.eventos_usados.contains(&format!("decision:{}", decision.id)) && intentos < 5 {
        intentos += 1;
        decision = decision_plantilla(indice + intentos);
    }
    if season.idioma == "en" {
        traducir_decision(&mut decision);
    }
    season.eventos_usados.push(format!("decision:{}", decision.id));
    season.decision_pendiente = Some(decision);
}

/// Aplica la opción elegida y devuelve el texto de la consecuencia.
pub fn resolver_decision(season: &mut Season, opcion_id: &str) -> Option<String> {
    let decision = season.decision_pendiente.clone()?;
    let opcion = decision.opciones.iter().find(|o| o.id == opcion_id)?;
    let tirada = fraccion(
        season.semilla_base ^ (season.jornada_actual.wrapping_mul(104_729)),
        &format!("decision:{}:{}", decision.id, opcion.id),
    );
    let exito = tirada * 100.0 < opcion.exito_pct as f64;
    let (moral, confianza, presupuesto, consecuencia) = if exito {
        (opcion.moral, opcion.confianza, opcion.presupuesto, opcion.efecto.clone())
    } else {
        (
            opcion.moral_fallo,
            opcion.confianza_fallo,
            opcion.presupuesto_fallo,
            opcion.efecto_fallo.clone(),
        )
    };
    season.moral = (season.moral + moral).clamp(0, 100);
    season.confianza_directiva = (season.confianza_directiva + confianza).clamp(0, 100);
    if let Some(equipo) = season
        .equipos
        .iter_mut()
        .find(|t| t.id == season.equipo_usuario_id)
    {
        equipo.presupuesto_fichajes = (equipo.presupuesto_fichajes + presupuesto).max(0.0);
    }
    season.decision_pendiente = None;
    let en = season.idioma == "en";
    let resultado = format!(
        "{}: {}{}",
        decision.titulo,
        if exito { "" } else if en { "It went wrong. " } else { "Salió mal. " },
        consecuencia
    );
    season.noticias.insert(
        0,
        Noticia {
            id: format!("decision-resultado-{}", decision.id),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: if season.idioma == "en" {
                "Consequence of your decision".to_string()
            } else {
                "Consecuencia de tu decisión".to_string()
            },
            texto: resultado.clone(),
        },
    );
    Some(consecuencia)
}

/// Moral baja: algunos jugadores piden salir; moral alta: se tranquilizan.
pub fn actualizar_descontentos(season: &mut Season) {
    let umbral_salir = 45;
    let equipo_id = season.equipo_usuario_id.clone();
    let moral = season.moral;
    let semilla = season.semilla_base ^ (season.jornada_actual.wrapping_mul(31));
    if let Some(equipo) = season.equipos.iter_mut().find(|t| t.id == equipo_id) {
        for (i, jugador) in equipo.jugadores.iter().enumerate() {
            let elegido = fraccion(semilla, &format!("salir:{}", jugador.id)) < (70.0 - moral as f64) / 100.0
                && i % 3 == 0;
            if moral < umbral_salir && elegido && !season.descontentos.contains(&jugador.id) {
                season.descontentos.push(jugador.id.clone());
            }
        }
    }
    if moral >= 60 {
        season.descontentos.clear();
    }
}

/// La moral del vestuario modula la forma de los jugadores del usuario.
pub fn aplicar_moral_a_forma(season: &mut Season) {
    let ajuste = (season.moral - 70) / 8;
    if ajuste == 0 {
        return;
    }
    let equipo_id = season.equipo_usuario_id.clone();
    if let Some(equipo) = season.equipos.iter_mut().find(|t| t.id == equipo_id) {
        for jugador in equipo.jugadores.iter_mut() {
            jugador.forma = (jugador.forma as i32 + ajuste).clamp(0, 100) as u32;
        }
    }
}

// ===== Cierre de competiciones al final de la liga =====

pub fn cerrar_competiciones(season: &mut Season) {
    let en = season.idioma == "en";
    let copa = jugar_copa(season);
    if copa.premio_usuario > 0.0 {
        if let Some(equipo) = season
            .equipos
            .iter_mut()
            .find(|t| t.id == season.equipo_usuario_id)
        {
            equipo.presupuesto_fichajes += copa.premio_usuario;
        }
    }
    let continental = jugar_continental(season);
    if let Some(ref c) = continental {
        if c.premio > 0.0 {
            if let Some(equipo) = season
                .equipos
                .iter_mut()
                .find(|t| t.id == season.equipo_usuario_id)
            {
                equipo.presupuesto_fichajes += c.premio;
            }
        }
    }
    let texto_copa = if copa.campeon_usuario {
        if en {
            format!("{} win the Copa del Rey! Prize: {} M€.", copa.campeon_nombre, copa.premio_usuario)
        } else {
            format!("¡{} campeón de la Copa del Rey! Premio: {} M€.", copa.campeon_nombre, copa.premio_usuario)
        }
    } else if en {
        format!("{} win the Copa del Rey in the final against {}.", copa.campeon_nombre, copa.subcampeon_nombre)
    } else {
        format!("{} gana la Copa del Rey en la final contra {}.", copa.campeon_nombre, copa.subcampeon_nombre)
    };
    season.noticias.insert(
        0,
        Noticia {
            id: "final-copa".to_string(),
            jornada: 38,
            titulo: if en { "Copa del Rey final".to_string() } else { "Final de la Copa del Rey".to_string() },
            texto: texto_copa,
        },
    );
    if let Some(ref c) = continental {
        let texto = if c.campeon {
            if en {
                format!("The team win the {}! Prize: {} M€.", c.competicion, c.premio)
            } else {
                format!("¡El equipo gana la {}! Premio: {} M€.", c.competicion, c.premio)
            }
        } else if en {
            format!("{}: knocked out in {}. Prize: {} M€.", c.competicion, c.eliminado_en, c.premio)
        } else {
            format!("{}: eliminado en {}. Premio: {} M€.", c.competicion, c.eliminado_en, c.premio)
        };
        season.noticias.insert(
            0,
            Noticia {
                id: "continental".to_string(),
                jornada: 38,
                titulo: c.competicion.clone(),
                texto,
            },
        );
    }

    // Supercopa de España: campeón de Liga, campeón de Copa, 2.º y subcampeón.
    let tabla = calculate_standings(season);
    let mut supercopa = crate::temporada::jugar_supercopa(
        season,
        &copa.campeon_id,
        &copa.subcampeon_id,
        &tabla,
    );
    if supercopa.premio_usuario > 0.0 {
        if let Some(equipo) = season
            .equipos
            .iter_mut()
            .find(|t| t.id == season.equipo_usuario_id)
        {
            equipo.presupuesto_fichajes += supercopa.premio_usuario;
        }
    }
    if !supercopa.campeon_nombre.is_empty() {
        let texto = if supercopa.campeon_usuario {
            if en {
                format!("{} win the Supercopa de España! Prize: {} M€.", supercopa.campeon_nombre, supercopa.premio_usuario)
            } else {
                format!("¡{} campeón de la Supercopa de España! Premio: {} M€.", supercopa.campeon_nombre, supercopa.premio_usuario)
            }
        } else if en {
            format!("{} win the Supercopa de España.", supercopa.campeon_nombre)
        } else {
            format!("{} gana la Supercopa de España.", supercopa.campeon_nombre)
        };
        season.noticias.insert(
            0,
            Noticia {
                id: "final-supercopa".to_string(),
                jornada: 38,
                titulo: if en { "Supercopa de España".to_string() } else { "Supercopa de España".to_string() },
                texto,
            },
        );
    }

    // Segunda División simulada: campeón y tres ascensos.
    let descendidos: Vec<(String, String)> = tabla
        .iter()
        .filter(|f| f.posicion >= 18)
        .map(|f| (f.equipo_id.clone(), f.nombre.clone()))
        .collect();
    let segunda = crate::temporada::jugar_segunda(season, &descendidos);
    let texto_segunda = if en {
        format!(
            "{} win Segunda División. Promoted to LaLiga: {}.",
            segunda.campeon_nombre,
            segunda.ascendidos_nombres.join(", ")
        )
    } else {
        format!(
            "{} campeón de Segunda División. Ascienden a LaLiga: {}.",
            segunda.campeon_nombre,
            segunda.ascendidos_nombres.join(", ")
        )
    };
    season.noticias.insert(
        0,
        Noticia {
            id: "final-segunda".to_string(),
            jornada: 38,
            titulo: if en { "Segunda División final table".to_string() } else { "Final de Segunda División".to_string() },
            texto: texto_segunda,
        },
    );

    // Premios de temporada: Balón de Oro, once ideal, goleador, portero y joven.
    let premios = crate::temporada::calcular_premios(season);
    if let Some(ref oro) = premios.balon_oro {
        let texto = if en {
            format!("{} ({}) wins the Ballon d'Or with {} goals.", oro.nombre, oro.equipo_nombre, oro.goles)
        } else {
            format!("{} ({}) gana el Balón de Oro con {} goles.", oro.nombre, oro.equipo_nombre, oro.goles)
        };
        season.noticias.insert(
            0,
            Noticia {
                id: "balon-oro".to_string(),
                jornada: 38,
                titulo: if en { "Ballon d'Or".to_string() } else { "Balón de Oro".to_string() },
                texto,
            },
        );
    }

    season.copa = Some(copa);
    season.continental = continental;
    season.supercopa = Some(supercopa);
    season.segunda = Some(segunda);
    season.premios = Some(premios);
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::{create_season, play_to_end};

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    #[test]
    fn copa_tiene_cinco_rondas_y_un_campeon() {
        let mut season = create_season(equipos_reales(), 1);
        play_to_end(&mut season);
        let copa = season.copa.clone().expect("la copa se juega al terminar la liga");
        assert_eq!(copa.rondas.len(), 5);
        assert_eq!(copa.rondas[1].eliminatorias.len(), 8);
        assert_eq!(copa.rondas[2].eliminatorias.len(), 4);
        assert_eq!(copa.rondas[3].eliminatorias.len(), 2);
        assert_eq!(copa.rondas[4].eliminatorias.len(), 1);
        assert!(!copa.campeon_id.is_empty());
        assert_eq!(copa.rondas[4].eliminatorias[0].ganador_id, copa.campeon_id);
        // Determinista: misma semilla, mismo campeón.
        let mut season2 = create_season(equipos_reales(), 1);
        play_to_end(&mut season2);
        assert_eq!(season2.copa.unwrap().campeon_id, copa.campeon_id);
    }

    #[test]
    fn clasificados_para_europa_juegan_su_competicion() {
        let mut season = create_season(equipos_reales(), 3);
        // Forzar al equipo del usuario a terminar entre los seis primeros.
        season.equipo_usuario_id = "rma".to_string();
        play_to_end(&mut season);
        let tabla = calculate_standings(&season);
        let pos = tabla.iter().find(|f| f.equipo_id == "rma").unwrap().posicion;
        let continental = season.continental.clone();
        assert!(pos <= 6);
        let c = continental.expect("debe jugar competición europea");
        assert!(c.competicion.contains("League"));
        assert!(!c.rondas.is_empty());
    }

    #[test]
    fn un_equipo_de_mitad_de_tabla_no_juega_europa() {
        let mut season = create_season(equipos_reales(), 3);
        season.equipo_usuario_id = "lev".to_string();
        play_to_end(&mut season);
        let tabla = calculate_standings(&season);
        let pos = tabla.iter().find(|f| f.equipo_id == "lev").unwrap().posicion;
        if pos > 6 {
            assert!(season.continental.is_none());
        }
    }

    #[test]
    fn resolver_decision_cambia_moral_y_confianza() {
        let mut season = create_season(equipos_reales(), 2);
        let moral_inicial = season.moral;
        let confianza_inicial = season.confianza_directiva;
        season.decision_pendiente = Some(decision_plantilla(1));
        let opcion = season.decision_pendiente.as_ref().unwrap().opciones[0].id.clone();
        let texto = resolver_decision(&mut season, &opcion);
        assert!(texto.is_some());
        assert!(season.decision_pendiente.is_none());
        assert_ne!(season.moral, moral_inicial);
        assert_ne!(season.confianza_directiva, confianza_inicial);
    }

    #[test]
    fn las_noticias_no_repiten_plantilla_en_la_temporada() {
        let mut season = create_season(equipos_reales(), 4);
        for jornada in 1..=10 {
            generar_noticia(&mut season, jornada);
        }
        let ids: std::collections::BTreeSet<&String> = season.noticias.iter().map(|n| &n.id).collect();
        assert_eq!(ids.len(), season.noticias.len());
        assert!(!season.noticias.is_empty());
    }

    #[test]
    fn finanzas_positivas_y_objetivo_coherente() {
        let season = create_season(equipos_reales(), 1);
        let equipo = season.equipos.iter().find(|t| t.id == "rma").unwrap();
        let (taquilla, patrocinio, tv, salarios) = ingresos_temporada(equipo);
        assert!(taquilla > 0.0 && patrocinio > 0.0 && tv > 0.0 && salarios > 0.0);
        assert!(objetivo_cumplido(1, "Ganar LaLiga"));
        assert!(!objetivo_cumplido(15, "Ganar LaLiga"));
    }
}
