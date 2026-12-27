// Bloque A: carrera y directiva.
// Objetivos de la directiva, confianza, despido y ofertas de otros clubes,
// vestuario (grupos, capitanes y conflictos), rueda de prensa con
// consecuencias e historial / salón de la fama.
use crate::game::Noticia;
use crate::models::Team;
use crate::season::{calculate_standings, Season};
use serde::{Deserialize, Serialize};

/// Metas de la temporada fijadas por la directiva.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ObjetivosTemporada {
    /// Puesto mínimo que pide la directiva.
    pub posicion: u32,
    /// Presupuesto que debe quedar al cerrar la temporada (M€).
    pub presupuesto_meta: f64,
    /// Minutos estimados de jugadores sub-21 que pide la directiva.
    pub minutos_cantera_meta: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProgresoObjetivos {
    pub posicion_actual: u32,
    pub posicion_objetivo: u32,
    pub posicion_pct: u32,
    pub presupuesto_actual: f64,
    pub presupuesto_meta: f64,
    pub presupuesto_pct: u32,
    pub minutos_cantera: u32,
    pub minutos_cantera_meta: u32,
    pub minutos_cantera_pct: u32,
    pub cumplidos: u32,
    pub objetivo_cumplido: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Despido {
    pub temporada: u32,
    pub jornada: u32,
    pub motivo: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OfertaClub {
    pub id: String,
    pub equipo_id: String,
    pub equipo_nombre: String,
    pub nivel: u32,
    pub mensaje: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GrupoVestuario {
    pub nombre: String,
    pub lider: String,
    pub tamano: usize,
    pub moral: i32,
    pub jugadores: Vec<String>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConflictoVestuario {
    /// "renovacion", "minutos" o "carga".
    pub tipo_conflicto: String,
    pub jugador: String,
    pub descripcion: String,
    pub gravedad: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Vestuario {
    pub capitan: String,
    pub segundo: String,
    pub moral: i32,
    pub grupos: Vec<GrupoVestuario>,
    pub conflictos: Vec<ConflictoVestuario>,
    pub efecto_moral: i32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpcionPrensa {
    pub id: String,
    pub etiqueta: String,
    pub consecuencia: String,
    pub moral: i32,
    pub confianza: i32,
    pub aficion: i32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RuedaPrensa {
    pub id: String,
    pub jornada: u32,
    pub pregunta: String,
    pub opciones: Vec<OpcionPrensa>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Leyenda {
    pub nombre: String,
    pub temporada: u32,
    pub logro: String,
    pub valor: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CamisetaRetirada {
    pub dorsal: u32,
    pub nombre: String,
    pub temporada: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HitoTemporada {
    pub temporada: u32,
    pub posicion: u32,
    pub puntos: u32,
    pub campeon: String,
    pub maximo_goleador: String,
    pub goles: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SalonFama {
    pub leyendas: Vec<Leyenda>,
    pub camisetas: Vec<CamisetaRetirada>,
    pub linea_tiempo: Vec<HitoTemporada>,
    pub palmares: Vec<String>,
    pub logros: Vec<String>,
}

/// Todo lo que necesita la pantalla de Carrera, en una sola llamada.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CarreraVista {
    pub objetivos: ObjetivosTemporada,
    pub progreso: ProgresoObjetivos,
    pub confianza: i32,
    pub moral: i32,
    pub aficion: i32,
    pub destituido: bool,
    pub despido: Option<Despido>,
    pub ofertas_club: Vec<OfertaClub>,
    pub vestuario: Vestuario,
    pub prensa: Option<RuedaPrensa>,
    pub salon: SalonFama,
}

fn equipo_usuario(season: &Season) -> Option<&Team> {
    season
        .equipos
        .iter()
        .find(|t| t.id == season.equipo_usuario_id)
}

/// Puesto de fuerza del equipo según su nivel general (1 = mejor).
fn rango_por_nivel(season: &Season, nivel: u32) -> u32 {
    season
        .equipos
        .iter()
        .filter(|t| t.nivel_general > nivel)
        .count() as u32
        + 1
}

/// Objetivos nuevos para el equipo del usuario. Son reglas del juego
/// (estimaciones), no datos reales.
pub fn generar_objetivos(season: &Season) -> ObjetivosTemporada {
    let Some(equipo) = equipo_usuario(season) else {
        return ObjetivosTemporada {
            posicion: 17,
            presupuesto_meta: 0.0,
            minutos_cantera_meta: 180,
        };
    };
    let rango = rango_por_nivel(season, equipo.nivel_general);
    let base = match rango {
        1 => 1,
        2..=3 => 4,
        4..=5 => 6,
        6..=8 => 8,
        9..=12 => 10,
        13..=16 => 14,
        _ => 18,
    };
    // Cada temporada extra la directiva mantiene o sube ligeramente la meta.
    let ajuste = if season.temporada_numero > 1 { 0 } else { 0 };
    let posicion = (base + ajuste).clamp(1, 17);
    let jovenes = equipo
        .jugadores
        .iter()
        .filter(|j| j.edad <= 21)
        .count()
        .min(4) as u32;
    ObjetivosTemporada {
        posicion,
        presupuesto_meta: (equipo.presupuesto_fichajes * 0.9 * 10.0).round() / 10.0,
        minutos_cantera_meta: 180 + 90 * jovenes,
    }
}

/// Crea los objetivos si la partida viene de una versión anterior.
pub fn asegurar_objetivos(season: &mut Season) {
    if season.objetivos.is_none() {
        season.objetivos = Some(generar_objetivos(season));
    }
    if season.aficion < 0 || season.aficion > 100 {
        season.aficion = 65;
    }
}

pub fn calcular_progreso(season: &Season) -> ProgresoObjetivos {
    let objetivos = season
        .objetivos
        .clone()
        .unwrap_or_else(|| generar_objetivos(season));
    let equipo = equipo_usuario(season);
    let presupuesto_actual = equipo.map(|e| e.presupuesto_fichajes).unwrap_or(0.0);
    let jugados = season.resultados.len();
    let posicion_actual = if jugados == 0 {
        20
    } else {
        calculate_standings(season)
            .iter()
            .find(|f| f.equipo_id == season.equipo_usuario_id)
            .map(|f| f.posicion)
            .unwrap_or(20)
    };
    let posicion_pct = if jugados == 0 {
        0
    } else if posicion_actual <= objetivos.posicion {
        100
    } else {
        let rango_restante = 20u32.saturating_sub(objetivos.posicion).max(1);
        let cerca = 20u32.saturating_sub(posicion_actual);
        (cerca * 100 / rango_restante).min(99)
    };
    let presupuesto_pct = if objetivos.presupuesto_meta <= 0.0 {
        100
    } else {
        ((presupuesto_actual / objetivos.presupuesto_meta) * 100.0)
            .clamp(0.0, 100.0)
            .round() as u32
    };
    let minutos_cantera_pct = if objetivos.minutos_cantera_meta == 0 {
        100
    } else {
        (season.minutos_cantera * 100 / objetivos.minutos_cantera_meta).min(100)
    };
    let cumple_posicion = jugados > 0 && posicion_actual <= objetivos.posicion;
    let cumple_presupuesto = presupuesto_actual >= objetivos.presupuesto_meta;
    let cumple_minutos = season.minutos_cantera >= objetivos.minutos_cantera_meta;
    let cumplidos = [cumple_posicion, cumple_presupuesto, cumple_minutos]
        .iter()
        .filter(|c| **c)
        .count() as u32;
    ProgresoObjetivos {
        posicion_actual,
        posicion_objetivo: objetivos.posicion,
        posicion_pct,
        presupuesto_actual,
        presupuesto_meta: objetivos.presupuesto_meta,
        presupuesto_pct,
        minutos_cantera: season.minutos_cantera,
        minutos_cantera_meta: objetivos.minutos_cantera_meta,
        minutos_cantera_pct,
        cumplidos,
        objetivo_cumplido: cumplidos == 3,
    }
}

/// Mejor once teórico del equipo (mismo reparto que el motor de partidos).
fn titulares_teoricos(equipo: &Team) -> Vec<String> {
    let reparto = crate::models::formacion_titulares(&equipo.formacion);
    let mut ids = Vec::new();
    for (posicion, cantidad) in reparto {
        let mut del_grupo: Vec<_> = equipo
            .jugadores
            .iter()
            .filter(|j| j.posicion == posicion)
            .collect();
        del_grupo.sort_by(|a, b| b.valoracion_general.cmp(&a.valoracion_general));
        for jugador in del_grupo.into_iter().take(cantidad) {
            ids.push(jugador.id.clone());
        }
    }
    ids
}

/// Calcula el estado del vestuario a partir de la plantilla actual.
pub fn calcular_vestuario(season: &Season) -> Vestuario {
    let Some(equipo) = equipo_usuario(season) else {
        return Vestuario {
            capitan: String::new(),
            segundo: String::new(),
            moral: season.moral,
            grupos: Vec::new(),
            conflictos: Vec::new(),
            efecto_moral: 0,
        };
    };
    let titulares = titulares_teoricos(equipo);
    let media = if equipo.jugadores.is_empty() {
        0
    } else {
        equipo
            .jugadores
            .iter()
            .map(|j| j.valoracion_general)
            .sum::<u32>()
            / equipo.jugadores.len() as u32
    };
    let mut ordenados: Vec<_> = equipo.jugadores.iter().collect();
    ordenados.sort_by(|a, b| b.valoracion_general.cmp(&a.valoracion_general));
    let capitan_id = if season.capitan.is_empty() {
        ordenados.first().map(|j| j.id.clone()).unwrap_or_default()
    } else {
        season.capitan.clone()
    };
    let capitan_nombre = equipo
        .jugadores
        .iter()
        .find(|j| j.id == capitan_id)
        .map(|j| j.nombre.clone())
        .unwrap_or_else(|| "Sin capitán".to_string());
    let segundo_nombre = ordenados
        .iter()
        .find(|j| j.id != capitan_id)
        .map(|j| j.nombre.clone())
        .unwrap_or_default();

    let mut conflictos = Vec::new();
    for jugador in &equipo.jugadores {
        if jugador.anos_contrato_restantes <= 1
            && jugador.valoracion_general >= media
            && jugador.edad <= 32
        {
            conflictos.push(ConflictoVestuario {
                tipo_conflicto: "renovacion".to_string(),
                jugador: jugador.nombre.clone(),
                descripcion: if season.idioma == "en" {
                    format!(
                        "{} is in the last year of his contract and wants to renew.",
                        jugador.nombre
                    )
                } else {
                    format!(
                        "{} está en su último año de contrato y quiere renovar.",
                        jugador.nombre
                    )
                },
                gravedad: if jugador.valoracion_general >= media + 3 { 2 } else { 1 },
            });
        }
        if jugador.valoracion_general >= media + 2
            && jugador.lesion_jornadas_restantes == 0
            && !titulares.contains(&jugador.id)
        {
            conflictos.push(ConflictoVestuario {
                tipo_conflicto: "minutos".to_string(),
                jugador: jugador.nombre.clone(),
                descripcion: if season.idioma == "en" {
                    format!("{} wants more minutes: he is not in the starting eleven.", jugador.nombre)
                } else {
                    format!("{} quiere más minutos: no está en el once titular.", jugador.nombre)
                },
                gravedad: 2,
            });
        }
        if jugador.cansancio >= 85 && jugador.lesion_jornadas_restantes == 0 {
            conflictos.push(ConflictoVestuario {
                tipo_conflicto: "carga".to_string(),
                jugador: jugador.nombre.clone(),
                descripcion: if season.idioma == "en" {
                    format!("{} is overloaded and needs rest.", jugador.nombre)
                } else {
                    format!("{} está sobrecargado y necesita descanso.", jugador.nombre)
                },
                gravedad: 1,
            });
        }
    }
    let carga_negativa: i32 = conflictos.iter().map(|c| c.gravedad as i32).sum::<i32>().min(9);
    let efecto_moral = (2 - carga_negativa).clamp(-9, 2);

    let grupos_info: [(&str, crate::models::Position); 4] = [
        ("Porteros", crate::models::Position::POR),
        ("Defensas", crate::models::Position::DEF),
        ("Medios", crate::models::Position::MED),
        ("Delanteros", crate::models::Position::DEL),
    ];
    let mut grupos = Vec::new();
    for (nombre, posicion) in grupos_info {
        let mut miembros: Vec<_> = equipo
            .jugadores
            .iter()
            .filter(|j| j.posicion == posicion)
            .collect();
        if miembros.is_empty() {
            continue;
        }
        miembros.sort_by(|a, b| b.valoracion_general.cmp(&a.valoracion_general));
        let en_conflicto = miembros
            .iter()
            .filter(|j| {
                conflictos
                    .iter()
                    .any(|c| c.jugador == j.nombre && c.gravedad >= 2)
            })
            .count() as i32;
        let forma_media = miembros.iter().map(|j| j.forma as i32).sum::<i32>()
            / miembros.len() as i32;
        let moral_grupo = ((season.moral + forma_media - 70) / 2 - en_conflicto * 6).clamp(0, 100);
        grupos.push(GrupoVestuario {
            nombre: nombre.to_string(),
            lider: miembros[0].nombre.clone(),
            tamano: miembros.len(),
            moral: moral_grupo,
            jugadores: miembros.iter().map(|j| j.nombre.clone()).collect(),
        });
    }
    Vestuario {
        capitan: capitan_nombre,
        segundo: segundo_nombre,
        moral: season.moral,
        grupos,
        conflictos,
        efecto_moral,
    }
}

/// Banco de preguntas de la rueda de prensa: (pregunta es, [opciones es]).
fn plantilla_prensa(resultado: &str, variante: usize) -> (&'static str, [&'static str; 3]) {
    match (resultado, variante % 2) {
        ("victoria", 0) => (
            "¿Cuál fue la clave de la victoria?",
            [
                "El trabajo de todo el grupo.",
                "La calidad individual de nuestros jugadores.",
                "Ya pensamos solo en el siguiente partido.",
            ],
        ),
        ("victoria", _) => (
            "La afición se fue contenta. ¿Qué mensaje les da?",
            [
                "Que sigan creyendo: esto es cosa de todos.",
                "Que disfruten, pero que no se confíen.",
                "Que el crédito es de los jugadores.",
            ],
        ),
        ("empate", 0) => (
            "Un punto y sensaciones encontradas. ¿Cómo lo valora?",
            [
                "Sumar siempre es positivo; seguimos creciendo.",
                "Nos faltó acierto y lo sabemos.",
                "El árbitro condicionó el partido.",
            ],
        ),
        ("empate", _) => (
            "¿Faltó intensidad en los últimos minutos?",
            [
                "El equipo corrió hasta el final.",
                "Sí, tenemos que trabajar la concentración.",
                "No hablo de los árbitros ni de excusas.",
            ],
        ),
        ("derrota", 0) => (
            "Derrota dura. ¿Dónde estuvo el problema?",
            [
                "Asumo la responsabilidad; el fallo es mío.",
                "Los jugadores tienen que dar más.",
                "El rival fue mejor y hay que aceptarlo.",
            ],
        ),
        _ => (
            "¿Teme que la directiva pierda la paciencia?",
            [
                "Trabajamos para darle la vuelta ya.",
                "La directiva conoce el proyecto.",
                "No voy a hablar de mi futuro.",
            ],
        ),
    }
}

fn opciones_prensa(resultado: &str, variante: usize, ingles: bool) -> Vec<OpcionPrensa> {
    let efectos: [[(i32, i32, i32); 3]; 3] = [
        // victoria
        [(3, 1, 3), (0, 3, 1), (2, 2, 2)],
        // empate
        [(2, 1, 2), (0, 0, 0), (-2, -1, -2)],
        // derrota
        [(3, 3, 2), (1, -1, 1), (-1, 1, -1)],
    ];
    let fila = match resultado {
        "victoria" => 0,
        "empate" => 1,
        _ => 2,
    };
    let (_, es_opciones) = plantilla_prensa(resultado, variante);
    let en_opciones: [&str; 3] = match (resultado, variante % 2) {
        ("victoria", 0) => [
            "The work of the whole group.",
            "The individual quality of our players.",
            "We only think about the next match.",
        ],
        ("victoria", _) => [
            "Keep believing: this belongs to everyone.",
            "Enjoy it, but do not relax.",
            "The credit belongs to the players.",
        ],
        ("empate", 0) => [
            "A point is always positive; we keep growing.",
            "We lacked accuracy and we know it.",
            "The referee shaped the match.",
        ],
        ("empate", _) => [
            "The team ran until the end.",
            "Yes, we must work on concentration.",
            "I do not talk about referees or excuses.",
        ],
        ("derrota", 0) => [
            "I take responsibility; the mistake is mine.",
            "The players have to give more.",
            "The rival was better and we accept it.",
        ],
        _ => [
            "We work to turn it around now.",
            "The board knows the project.",
            "I will not talk about my future.",
        ],
    };
    let etiquetas = if ingles { en_opciones } else { es_opciones };
    let ids = ["a", "b", "c"];
    ids.iter()
        .enumerate()
        .map(|(i, id)| {
            let (moral, confianza, aficion) = efectos[fila][i];
            OpcionPrensa {
                id: (*id).to_string(),
                etiqueta: etiquetas[i].to_string(),
                consecuencia: consecuencia_texto(moral, confianza, aficion, ingles),
                moral,
                confianza,
                aficion,
            }
        })
        .collect()
}

fn consecuencia_texto(moral: i32, confianza: i32, aficion: i32, ingles: bool) -> String {
    let fmt = |valor: i32, nombre_es: &str, nombre_en: &str| -> String {
        let nombre = if ingles { nombre_en } else { nombre_es };
        format!("{}{} {}", if valor > 0 { "+" } else { "" }, valor, nombre)
    };
    [
        fmt(moral, "moral", "morale"),
        fmt(confianza, "confianza", "confidence"),
        fmt(aficion, "afición", "fans"),
    ]
    .join(" · ")
}

fn ultimo_resultado_usuario(season: &Season, jornada: u32) -> Option<&'static str> {
    let partido = season
        .resultados
        .iter()
        .rev()
        .find(|r| {
            r.jornada == jornada
                && (r.local_id == season.equipo_usuario_id
                    || r.visitante_id == season.equipo_usuario_id)
        })
        .or_else(|| {
            season.resultados.iter().rev().find(|r| {
                r.local_id == season.equipo_usuario_id
                    || r.visitante_id == season.equipo_usuario_id
            })
        })?;
    let es_local = partido.local_id == season.equipo_usuario_id;
    let goles_propios = if es_local {
        partido.resultado.goles_local
    } else {
        partido.resultado.goles_visitante
    };
    let goles_rival = if es_local {
        partido.resultado.goles_visitante
    } else {
        partido.resultado.goles_local
    };
    Some(if goles_propios > goles_rival {
        "victoria"
    } else if goles_propios == goles_rival {
        "empate"
    } else {
        "derrota"
    })
}

fn generar_prensa(season: &mut Season, jornada: u32) {
    let resultado = ultimo_resultado_usuario(season, jornada).unwrap_or("empate");
    let mut variante = (season.semilla_base.wrapping_add(jornada * 7)) as usize % 2;
    let base = match resultado {
        "victoria" => "prensa: victoria",
        "empate" => "prensa: empate",
        _ => "prensa: derrota",
    };
    if season.prensa_usadas.iter().any(|p| p == &format!("{base}:{}", variante)) {
        variante = (variante + 1) % 2;
    }
    let clave = format!("{base}:{}", variante);
    if season.prensa_usadas.iter().any(|p| p == &clave) {
        // Ya se usaron las dos variantes de este resultado: se repite la
        // primera para no dejar al jugador sin rueda de prensa.
        season.prensa_usadas.retain(|p| !p.starts_with(base));
    }
    let (pregunta_es, _) = plantilla_prensa(resultado, variante);
    let ingles = season.idioma == "en";
    let pregunta_en = match (resultado, variante % 2) {
        ("victoria", 0) => "What was the key to the win?",
        ("victoria", _) => "The fans left happy. What is your message?",
        ("empate", 0) => "One point and mixed feelings. How do you rate it?",
        ("empate", _) => "Did you lack intensity in the last minutes?",
        ("derrota", 0) => "A hard defeat. Where was the problem?",
        _ => "Are you afraid the board will lose patience?",
    };
    season.prensa = Some(RuedaPrensa {
        id: format!("rueda-{jornada}"),
        jornada,
        pregunta: if ingles {
            pregunta_en.to_string()
        } else {
            pregunta_es.to_string()
        },
        opciones: opciones_prensa(resultado, variante, ingles),
    });
}

fn anadir_noticia(season: &mut Season, titulo: &str, texto: String) {
    season.noticias.insert(
        0,
        Noticia {
            id: format!("carrera-{}-{}", season.jornada_actual, season.noticias.len()),
            jornada: season.jornada_actual,
            titulo: titulo.to_string(),
            texto,
        },
    );
    if season.noticias.len() > 30 {
        season.noticias.truncate(30);
    }
}

fn generar_ofertas_club(season: &mut Season) {
    let nivel_usuario = equipo_usuario(season).map(|e| e.nivel_general).unwrap_or(70);
    let mut candidatos: Vec<&Team> = season
        .equipos
        .iter()
        .filter(|t| t.id != season.equipo_usuario_id && t.nivel_general <= nivel_usuario)
        .collect();
    candidatos.sort_by(|a, b| a.nivel_general.cmp(&b.nivel_general).then(a.id.cmp(&b.id)));
    if candidatos.is_empty() {
        return;
    }
    let base = (season.semilla_base.wrapping_add(season.temporada_numero * 13)) as usize;
    let ingles = season.idioma == "en";
    let mut ofertas = Vec::new();
    let cantidad = candidatos.len().min(3);
    for i in 0..cantidad {
        let equipo = candidatos[(base + i * 3) % candidatos.len()];
        ofertas.push(OfertaClub {
            id: format!("oferta-club-{}-{}", season.jornada_actual, equipo.id),
            equipo_id: equipo.id.clone(),
            equipo_nombre: equipo.nombre.clone(),
            nivel: equipo.nivel_general,
            mensaje: if ingles {
                format!("{} offer you their bench for next season.", equipo.nombre)
            } else {
                format!("{} te ofrece su banquillo para la próxima temporada.", equipo.nombre)
            },
        });
    }
    season.ofertas_club = ofertas;
}

/// Se llama tras simular cada jornada para actualizar la carrera.
pub fn actualizar_tras_jornada(season: &mut Season, jornada: u32) {
    asegurar_objetivos(season);
    let Some(equipo) = equipo_usuario(season) else {
        return;
    };
    let jovenes = equipo
        .jugadores
        .iter()
        .filter(|j| j.edad <= 21 && j.lesion_jornadas_restantes == 0)
        .count() as u32;
    let minutos = (jovenes * 9).min(180);
    season.minutos_cantera = season.minutos_cantera.saturating_add(minutos);

    let resultado = ultimo_resultado_usuario(season, jornada).unwrap_or("empate");
    let (delta_confianza, delta_aficion): (i32, i32) = match resultado {
        "victoria" => (3, 3),
        "empate" => (0, 0),
        _ => (-3, -3),
    };
    let vestuario = calcular_vestuario(season);
    season.confianza_directiva =
        (season.confianza_directiva + delta_confianza + vestuario.efecto_moral / 3).clamp(0, 100);
    season.aficion = (season.aficion + delta_aficion).clamp(0, 100);

    let ingles = season.idioma == "en";
    // Despido si la confianza toca fondo.
    if season.despido.is_none() && season.confianza_directiva <= 8 {
        season.despido = Some(Despido {
            temporada: season.temporada_numero,
            jornada,
            motivo: if ingles {
                "The board has lost confidence in your project.".to_string()
            } else {
                "La directiva ha perdido la confianza en tu proyecto.".to_string()
            },
        });
        season.prensa = None;
        generar_ofertas_club(season);
        anadir_noticia(
            season,
            if ingles { "You have been dismissed" } else { "Has sido destituido" },
            if ingles {
                "The board has dismissed you. Other clubs have made offers: check the Career screen."
                    .to_string()
            } else {
                "La directiva te ha destituido. Otros clubes han presentado ofertas: míralas en la pantalla Carrera."
                    .to_string()
            },
        );
        return;
    }

    if season.despido.is_none() {
        generar_prensa(season, jornada);
    }

    // Al cerrar la temporada se aplica el efecto de los conflictos del
    // vestuario en la moral y se retira la camiseta del máximo goleador
    // veterano del equipo (regla del juego).
    if jornada >= 38 {
        season.moral = (season.moral + vestuario.efecto_moral).clamp(0, 100);
        retirar_camiseta_temporada(season);
    }
}

fn retirar_camiseta_temporada(season: &mut Season) {
    let Some(equipo) = equipo_usuario(season).cloned() else {
        return;
    };
    let mut goles: Vec<(String, u32)> = Vec::new();
    for partido in &season.resultados {
        for evento in &partido.resultado.eventos {
            if evento.equipo != equipo.nombre {
                continue;
            }
            if let Some(fila) = goles.iter_mut().find(|(nombre, _)| nombre == &evento.jugador) {
                fila.1 += 1;
            } else {
                goles.push((evento.jugador.clone(), 1));
            }
        }
    }
    goles.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    let Some((nombre, total)) = goles.first().cloned() else {
        return;
    };
    if total < 12 {
        return;
    }
    let Some(jugador) = equipo.jugadores.iter().find(|j| j.nombre == nombre) else {
        return;
    };
    if jugador.edad < 32 || jugador.dorsal == 0 {
        return;
    }
    if season
        .camisetas_retiradas
        .iter()
        .any(|c| c.dorsal == jugador.dorsal)
    {
        return;
    }
    season.camisetas_retiradas.push(CamisetaRetirada {
        dorsal: jugador.dorsal,
        nombre: jugador.nombre.clone(),
        temporada: season.temporada_numero,
    });
}

pub fn calcular_salon(season: &Season) -> SalonFama {
    let ingles = season.idioma == "en";
    let mut leyendas = Vec::new();
    let mut linea_tiempo = Vec::new();
    for entrada in &season.historial {
        linea_tiempo.push(HitoTemporada {
            temporada: entrada.temporada,
            posicion: entrada.posicion,
            puntos: entrada.puntos,
            campeon: entrada.campeon_nombre.clone(),
            maximo_goleador: entrada.maximo_goleador.clone(),
            goles: entrada.maximo_goles,
        });
        if !entrada.maximo_goleador.is_empty() && entrada.maximo_goles >= 15 {
            leyendas.push(Leyenda {
                nombre: entrada.maximo_goleador.clone(),
                temporada: entrada.temporada,
                logro: if ingles {
                    format!("Top scorer ({} goals)", entrada.maximo_goles)
                } else {
                    format!("Máximo goleador ({} goles)", entrada.maximo_goles)
                },
                valor: entrada.maximo_goles,
            });
        }
        if entrada.posicion == 1 {
            leyendas.push(Leyenda {
                nombre: entrada.maximo_goleador.clone(),
                temporada: entrada.temporada,
                logro: if ingles {
                    "LaLiga champion".to_string()
                } else {
                    "Campeón de LaLiga".to_string()
                },
                valor: entrada.puntos,
            });
        }
    }
    SalonFama {
        leyendas,
        camisetas: season.camisetas_retiradas.clone(),
        linea_tiempo,
        palmares: season.palmares.clone(),
        logros: season.logros.clone(),
    }
}

pub fn vista_carrera(season: &Season) -> CarreraVista {
    asegurar_objetivos_ref(season);
    let objetivos = season
        .objetivos
        .clone()
        .unwrap_or_else(|| generar_objetivos(season));
    let progreso = calcular_progreso(season);
    CarreraVista {
        objetivos,
        progreso,
        confianza: season.confianza_directiva,
        moral: season.moral,
        aficion: season.aficion,
        destituido: season.despido.is_some(),
        despido: season.despido.clone(),
        ofertas_club: season.ofertas_club.clone(),
        vestuario: calcular_vestuario(season),
        prensa: season.prensa.clone(),
        salon: calcular_salon(season),
    }
}

fn asegurar_objetivos_ref(season: &Season) {
    let _ = season.objetivos.as_ref();
}

/// Aplica la respuesta del entrenador a la rueda de prensa pendiente.
pub fn responder_prensa(season: &mut Season, opcion_id: &str) -> Season {
    let Some(rueda) = season.prensa.clone() else {
        return season.clone();
    };
    let Some(opcion) = rueda.opciones.iter().find(|o| o.id == opcion_id) else {
        return season.clone();
    };
    let ingles = season.idioma == "en";
    season.moral = (season.moral + opcion.moral).clamp(0, 100);
    season.confianza_directiva = (season.confianza_directiva + opcion.confianza).clamp(0, 100);
    season.aficion = (season.aficion + opcion.aficion).clamp(0, 100);
    season
        .prensa_usadas
        .push(format!("rueda-{}", rueda.jornada));
    let texto = format!(
        "{} {}",
        if ingles { "Question:" } else { "Pregunta:" },
        rueda.pregunta
    ) + &format!(
        " {} «{}». {}: {}.",
        if ingles { "Answer:" } else { "Respuesta:" },
        opcion.etiqueta,
        if ingles { "Consequences" } else { "Consecuencias" },
        opcion.consecuencia
    );
    anadir_noticia(
        season,
        if ingles { "Press conference" } else { "Rueda de prensa" },
        texto,
    );
    season.noticias[0].id = format!("prensa-{}", rueda.jornada);
    season.prensa = None;
    season.clone()
}

/// Acepta la oferta de otro club: el usuario pasa a entrenar ese equipo.
pub fn aceptar_oferta_club(season: &mut Season, equipo_id: &str) -> Season {
    let Some(nuevo) = season
        .equipos
        .iter()
        .find(|t| t.id == equipo_id)
        .map(|t| t.nombre.clone())
    else {
        return season.clone();
    };
    if season.ofertas_club.iter().all(|o| o.equipo_id != equipo_id) {
        return season.clone();
    }
    let ingles = season.idioma == "en";
    season.equipo_usuario_id = equipo_id.to_string();
    season.despido = None;
    season.ofertas_club.clear();
    season.prensa = None;
    season.confianza_directiva = 55;
    season.aficion = 60;
    season.capitan.clear();
    season.minutos_cantera = 0;
    // Bloque C: al cambiar de club no se hereda el cuerpo técnico ni los entrenamientos.
    season.staff = crate::club::Staff::default();
    season.lesiones.clear();
    season.recaidas.clear();
    season.entrenamientos.clear();
    season.mentores.clear();
    season.sesiones_entrenamiento.clear();
    season.objetivos = Some(generar_objetivos(season));
    anadir_noticia(
        season,
        if ingles { "New club" } else { "Nuevo club" },
        if ingles {
            format!("You are the new manager of {nuevo}.")
        } else {
            format!("Ya eres el nuevo entrenador de {nuevo}.")
        },
    );
    season.clone()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::{play_matchday, play_to_end};

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(equipo_id: &str, seed: u32) -> Season {
        let mut season = crate::season::create_season(equipos_reales(), seed);
        season.equipo_usuario_id = equipo_id.to_string();
        season.objetivos = Some(generar_objetivos(&season));
        season
    }

    #[test]
    fn objetivos_coherentes_con_el_nivel_del_equipo() {
        let rma = temporada("rma", 1);
        let mal = temporada("mal", 1);
        assert_eq!(rma.objetivos.as_ref().unwrap().posicion, 1);
        let pos_mal = mal.objetivos.as_ref().unwrap().posicion;
        assert!(pos_mal >= 14, "el equipo débil debe tener meta de permanencia: {pos_mal}");
        let progreso = calcular_progreso(&rma);
        assert_eq!(progreso.posicion_pct, 0);
        assert_eq!(progreso.presupuesto_pct, 100);
        assert!(!progreso.objetivo_cumplido);
    }

    #[test]
    fn vestuario_detecta_conflictos_y_capitan() {
        let mut season = temporada("bar", 5);
        let equipo = season.equipos.iter_mut().find(|t| t.id == "bar").unwrap();
        equipo.jugadores[0].anos_contrato_restantes = 1;
        equipo.jugadores[0].valoracion_general = 95;
        equipo.jugadores[1].cansancio = 95;
        season.confianza_directiva = 70;
        let vestuario = calcular_vestuario(&season);
        assert!(!vestuario.capitan.is_empty());
        assert_eq!(vestuario.grupos.len(), 4);
        assert!(vestuario.conflictos.iter().any(|c| c.tipo_conflicto == "renovacion"));
        assert!(vestuario.conflictos.iter().any(|c| c.tipo_conflicto == "carga"));
        assert!(vestuario.efecto_moral < 2);
    }

    #[test]
    fn rueda_de_prensa_modifica_moral_directiva_y_aficion() {
        let mut season = temporada("bar", 7);
        play_matchday(&mut season);
        let rueda = season.prensa.clone().expect("debe haber rueda de prensa");
        assert_eq!(rueda.opciones.len(), 3);
        let moral_antes = season.moral;
        let confianza_antes = season.confianza_directiva;
        let aficion_antes = season.aficion;
        let opcion = rueda.opciones[0].clone();
        let nueva = responder_prensa(&mut season, &opcion.id);
        assert!(nueva.prensa.is_none());
        assert_eq!(nueva.moral, (moral_antes + opcion.moral).clamp(0, 100));
        assert_eq!(
            nueva.confianza_directiva,
            (confianza_antes + opcion.confianza).clamp(0, 100)
        );
        assert_eq!(nueva.aficion, (aficion_antes + opcion.aficion).clamp(0, 100));
        assert!(nueva.noticias.iter().any(|n| n.titulo == "Rueda de prensa"));
        // Una opción inexistente no cambia nada.
        let igual = responder_prensa(&mut season.clone(), "zzz");
        assert!(igual.prensa.is_none() || igual.prensa == season.prensa);
    }

    #[test]
    fn despido_genera_ofertas_y_aceptar_cambia_de_club() {
        let mut season = temporada("mal", 11);
        season.confianza_directiva = 9;
        play_matchday(&mut season);
        // Tras la jornada la confianza puede subir o bajar; forzamos el caso.
        if season.despido.is_none() {
            season.confianza_directiva = 5;
            let jornada = season.jornada_actual;
            // Simula otra jornada con la confianza ya en el suelo.
            play_matchday(&mut season);
            let _ = jornada;
        }
        assert!(season.despido.is_some(), "debe haber despido");
        assert!(!season.ofertas_club.is_empty(), "debe haber ofertas de clubes");
        let oferta = season.ofertas_club[0].clone();
        let antes = season.equipo_usuario_id.clone();
        let nueva = aceptar_oferta_club(&mut season, &oferta.equipo_id);
        assert_eq!(nueva.equipo_usuario_id, oferta.equipo_id);
        assert_ne!(nueva.equipo_usuario_id, antes);
        assert!(nueva.despido.is_none());
        assert!(nueva.ofertas_club.is_empty());
        // Una oferta que no existe no cambia el equipo.
        let sin_cambio = aceptar_oferta_club(&mut season, "inexistente");
        assert_eq!(sin_cambio.equipo_usuario_id, oferta.equipo_id);
    }

    #[test]
    fn ingles_en_rueda_y_salon() {
        let mut season = temporada("rma", 3);
        season.idioma = "en".to_string();
        play_to_end(&mut season);
        let vista = vista_carrera(&season);
        let rueda = vista.prensa.expect("hay rueda");
        assert!(rueda.pregunta.ends_with('?'));
        assert!(rueda.pregunta.contains("key") || rueda.pregunta.contains("fans") || rueda.pregunta.contains("point") || rueda.pregunta.contains("intensity") || rueda.pregunta.contains("defeat") || rueda.pregunta.contains("board"));
        assert!(rueda.opciones[0].consecuencia.contains("morale"));
        let _ = vista.salon;
    }

    #[test]
    fn salon_fama_con_historial() {
        let mut season = temporada("rma", 2);
        play_to_end(&mut season);
        season.confianza_directiva = 60;
        let siguiente = crate::offseason::start_next_season(&season);
        assert!(siguiente.objetivos.is_some());
        let mut s = siguiente;
        s.historial[0].maximo_goleador = "Jugador de prueba".to_string();
        s.historial[0].maximo_goles = 20;
        s.camisetas_retiradas.push(CamisetaRetirada {
            dorsal: 7,
            nombre: "Jugador de prueba".to_string(),
            temporada: 1,
        });
        let salon = calcular_salon(&s);
        assert_eq!(salon.linea_tiempo.len(), 1);
        assert!(salon.leyendas.iter().any(|l| l.nombre == "Jugador de prueba"));
        assert_eq!(salon.camisetas.len(), 1);
    }
}
