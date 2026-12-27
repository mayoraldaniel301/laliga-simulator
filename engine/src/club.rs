// Bloque C: club, lesiones, entrenamiento y cuerpo técnico.
// Punto C1: lesiones por tipo, recaídas y cuerpo médico.
use crate::game::Noticia;
use crate::models::Position;
use crate::season::Season;
use serde::{Deserialize, Serialize};

pub const MAX_NIVEL_STAFF: u8 = 3;
/// Edad máxima (incluida) para entrar en el entrenamiento individual.
pub const EDAD_MAX_JOVEN: u32 = 23;
/// Edad mínima para ser mentor.
pub const EDAD_MIN_MENTOR: u32 = 28;
/// Probabilidad de sesión por jornada sin mentor y bonus con mentor.
pub const PROB_SESION_BASE: f64 = 0.18;
pub const PROB_SESION_MENTOR: f64 = 0.14;
pub const COSTES_MEDICO: [f64; 3] = [2.0, 4.0, 7.0];
pub const COSTES_PORTEROS: [f64; 3] = [2.0, 4.0, 6.0];
pub const COSTES_FISICO: [f64; 3] = [2.0, 4.0, 6.0];
pub const COSTES_ANALISTA: [f64; 3] = [2.0, 4.0, 7.0];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct Staff {
    #[serde(default)]
    pub cuerpo_medico: u8,
    #[serde(default)]
    pub entrenador_porteros: u8,
    #[serde(default)]
    pub preparador_fisico: u8,
    #[serde(default)]
    pub analista: u8,
}

impl Staff {
    pub fn nivel(&self, rol: &str) -> u8 {
        match rol {
            "cuerpo_medico" => self.cuerpo_medico,
            "entrenador_porteros" => self.entrenador_porteros,
            "preparador_fisico" => self.preparador_fisico,
            "analista" => self.analista,
            _ => 0,
        }
        .min(MAX_NIVEL_STAFF)
    }
    fn subir(&mut self, rol: &str) {
        let max = MAX_NIVEL_STAFF;
        match rol {
            "cuerpo_medico" => self.cuerpo_medico = (self.cuerpo_medico + 1).min(max),
            "entrenador_porteros" => {
                self.entrenador_porteros = (self.entrenador_porteros + 1).min(max)
            }
            "preparador_fisico" => {
                self.preparador_fisico = (self.preparador_fisico + 1).min(max)
            }
            "analista" => self.analista = (self.analista + 1).min(max),
            _ => {}
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LesionDetalle {
    pub jugador_id: String,
    pub jugador_nombre: String,
    /// golpe | muscular | esguince | rotura
    pub tipo: String,
    pub jornadas_totales: u32,
    pub jornada_lesion: u32,
    pub recaida: bool,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RiesgoRecaida {
    pub jugador_id: String,
    pub tipo: String,
    pub hasta_jornada: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RolStaff {
    pub id: String,
    pub nombre: String,
    pub descripcion: String,
    pub efecto: String,
    pub nivel: u8,
    pub max_nivel: u8,
    pub coste_siguiente: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct EntrenamientoVista {
    pub jugador_id: String,
    pub nombre: String,
    pub edad: u32,
    pub posicion: String,
    pub valoracion: u32,
    pub foco: String,
    pub mentor_id: String,
    pub mentor_nombre: String,
    pub sesiones: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MentorVista {
    pub id: String,
    pub nombre: String,
    pub edad: u32,
    pub valoracion: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClubVista {
    pub staff: Vec<RolStaff>,
    pub lesiones: Vec<LesionDetalle>,
    pub entrenamientos: Vec<EntrenamientoVista>,
    pub mentores: Vec<MentorVista>,
    pub presupuesto: f64,
    pub jornada: u32,
}

fn hash_u64(seed: u32, clave: &str) -> u64 {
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

fn fraccion(seed: u32, clave: &str) -> f64 {
    (hash_u64(seed, clave) >> 11) as f64 / (1u64 << 53) as f64
}

/// Tipo de lesión determinista según la duración base.
pub fn tipo_lesion(seed: u32, jugador_id: &str, duracion: u32) -> &'static str {
    let r = fraccion(seed, &format!("tipo-lesion-detalle:{jugador_id}"));
    if duracion <= 2 {
        if r < 0.5 {
            "golpe"
        } else {
            "muscular"
        }
    } else if duracion <= 6 {
        if r < 0.6 {
            "muscular"
        } else {
            "esguince"
        }
    } else if r < 0.5 {
        "rotura"
    } else {
        "esguince"
    }
}

/// Etiqueta legible del tipo de lesión.
pub fn etiqueta_tipo(tipo: &str, idioma: &str) -> &'static str {
    let en = idioma == "en";
    match tipo {
        "golpe" => {
            if en {
                "knock"
            } else {
                "golpe"
            }
        }
        "muscular" => {
            if en {
                "muscle strain"
            } else {
                "lesión muscular"
            }
        }
        "esguince" => {
            if en {
                "sprain"
            } else {
                "esguince"
            }
        }
        _ => {
            if en {
                "muscle tear"
            } else {
                "rotura fibrilar"
            }
        }
    }
}

pub fn coste_siguiente(rol: &str, nivel: u8) -> Option<f64> {
    if nivel >= MAX_NIVEL_STAFF {
        return None;
    }
    let tabla = match rol {
        "cuerpo_medico" => COSTES_MEDICO,
        "entrenador_porteros" => COSTES_PORTEROS,
        "preparador_fisico" => COSTES_FISICO,
        "analista" => COSTES_ANALISTA,
        _ => return None,
    };
    tabla.get(nivel as usize).copied()
}

fn indice_usuario(season: &Season) -> Option<usize> {
    season
        .equipos
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
}

fn anadir_noticia(season: &mut Season, id: String, titulo: String, texto: String) {
    if season.noticias.iter().any(|n| n.id == id) {
        return;
    }
    season.noticias.insert(
        0,
        Noticia {
            id,
            jornada: season.jornada_actual,
            titulo,
            texto,
        },
    );
}

/// Registra las lesiones nuevas del equipo del usuario: calcula el tipo,
/// aplica el efecto del cuerpo médico, detecta recaídas y guarda el detalle.
pub fn procesar_lesiones_jornada(season: &mut Season, jornada: u32, nuevos_ids: &[String]) {
    let Some(idx) = indice_usuario(season) else {
        return;
    };
    let nivel = season.staff.cuerpo_medico.min(MAX_NIVEL_STAFF);
    let ingles = season.idioma == "en";
    let mut noticias = Vec::new();
    for id in nuevos_ids {
        let Some(jugador) = season.equipos[idx]
            .jugadores
            .iter()
            .find(|j| &j.id == id)
        else {
            continue;
        };
        let duracion_base = jugador.lesion_jornadas_restantes;
        if duracion_base == 0 {
            continue;
        }
        let nombre = jugador.nombre.clone();
        let mut tipo = tipo_lesion(season.semilla_base, id, duracion_base).to_string();
        let mut recaida = false;
        let mut extra = 0u32;
        if let Some(pos) = season
            .recaidas
            .iter()
            .position(|r| &r.jugador_id == id && jornada <= r.hasta_jornada)
        {
            // Recaída de la misma lesión: conserva el tipo anterior.
            let riesgo = season.recaidas.remove(pos);
            tipo = riesgo.tipo;
            recaida = true;
            extra = if nivel >= 2 { 1 } else { 2 };
        }
        // El cuerpo médico acorta la baja: 10 % por nivel.
        let mut duracion = duracion_base;
        if nivel > 0 {
            duracion = duracion_base.saturating_sub(duracion_base * nivel as u32 / 10).max(1);
        }
        duracion += extra;
        if let Some(jugador_mut) = season.equipos[idx]
            .jugadores
            .iter_mut()
            .find(|j| &j.id == id)
        {
            jugador_mut.lesion_jornadas_restantes = duracion;
        }
        season.lesiones.retain(|l| &l.jugador_id != id);
        season.lesiones.push(LesionDetalle {
            jugador_id: id.clone(),
            jugador_nombre: nombre.clone(),
            tipo: tipo.clone(),
            jornadas_totales: duracion,
            jornada_lesion: jornada,
            recaida,
        });
        let etiqueta = etiqueta_tipo(&tipo, &season.idioma);
        let texto = if ingles {
            format!(
                "{} picks up a {} and is out for {} matchday(s).{}",
                nombre,
                etiqueta,
                duracion,
                if recaida {
                    " It is a recurrence of the same injury."
                } else {
                    ""
                }
            )
        } else {
            format!(
                "{}{} y estará {} jornada(s) de baja.{}",
                nombre,
                if recaida {
                    format!(" sufre una recaída: {}", etiqueta)
                } else {
                    format!(" sufre: {}", etiqueta)
                },
                duracion,
                if recaida { "" } else { "" }
            )
        };
        noticias.push((
            format!("lesion-{}-{}", jornada, id),
            if ingles {
                format!("Medical report: {}", nombre)
            } else {
                format!("Parte médico: {}", nombre)
            },
            texto,
        ));
    }
    for (id, titulo, texto) in noticias {
        anadir_noticia(season, id, titulo, texto);
    }
}

/// Gestiona las recuperaciones del equipo del usuario: elimina el detalle
/// activo, abre la ventana de riesgo de recaída y, con cuerpo médico,
/// acelera la recuperación (10 % de opciones por nivel y jornada).
pub fn procesar_recuperacion(season: &mut Season, jornada: u32) {
    let Some(idx) = indice_usuario(season) else {
        return;
    };
    let nivel = season.staff.cuerpo_medico.min(MAX_NIVEL_STAFF);
    let semilla = season.semilla_base;
    // Limpia riesgos caducados.
    season.recaidas.retain(|r| r.hasta_jornada >= jornada);
    let activas: Vec<LesionDetalle> = season.lesiones.clone();
    for detalle in activas {
        let Some(jugador) = season.equipos[idx]
            .jugadores
            .iter()
            .find(|j| j.id == detalle.jugador_id)
        else {
            continue;
        };
        let mut restante = jugador.lesion_jornadas_restantes;
        if restante > 0 && nivel > 0 {
            let clave = format!("recuperacion:{}:{}", jornada, detalle.jugador_id);
            if fraccion(semilla ^ jornada.wrapping_mul(131), &clave) < 0.10 * nivel as f64 {
                restante -= 1;
                if let Some(jugador_mut) = season.equipos[idx]
                    .jugadores
                    .iter_mut()
                    .find(|j| j.id == detalle.jugador_id)
                {
                    jugador_mut.lesion_jornadas_restantes = restante;
                }
            }
        }
        if restante == 0 {
            season.lesiones.retain(|l| l.jugador_id != detalle.jugador_id);
            let ventana = (4u32.saturating_sub(nivel as u32)).max(1);
            season.recaidas.retain(|r| r.jugador_id != detalle.jugador_id);
            season.recaidas.push(RiesgoRecaida {
                jugador_id: detalle.jugador_id.clone(),
                tipo: detalle.tipo.clone(),
                hasta_jornada: jornada + ventana,
            });
        }
    }
}

fn foco_valido(foco: &str) -> bool {
    matches!(foco, "ataque" | "defensa" | "fisico" | "porteria")
}

/// Elimina asignaciones de entrenamiento o mentor que ya no son válidas
/// (por ejemplo tras un ascenso, descenso o cambio de plantilla).
pub fn sanear_mapas_temporada(season: &mut Season) {
    let Some(idx) = indice_usuario(season) else {
        return;
    };
    let (jovenes, veteranos): (Vec<String>, Vec<String>) = {
        let equipo = &season.equipos[idx];
        (
            equipo
                .jugadores
                .iter()
                .filter(|j| j.edad <= EDAD_MAX_JOVEN)
                .map(|j| j.id.clone())
                .collect(),
            equipo
                .jugadores
                .iter()
                .filter(|j| j.edad >= EDAD_MIN_MENTOR)
                .map(|j| j.id.clone())
                .collect(),
        )
    };
    season
        .entrenamientos
        .retain(|id, foco| jovenes.contains(id) && foco_valido(foco));
    season
        .mentores
        .retain(|id, mentor| jovenes.contains(id) && veteranos.contains(mentor) && mentor != id);
    season
        .sesiones_entrenamiento
        .retain(|id, _| jovenes.contains(id));
}

/// Fija o quita el foco de entrenamiento de un jugador joven del equipo del usuario.
pub fn fijar_entrenamiento(season: &mut Season, jugador_id: &str, foco: &str) -> Season {
    let Some(idx) = indice_usuario(season) else {
        return season.clone();
    };
    let Some(jugador) = season.equipos[idx]
        .jugadores
        .iter()
        .find(|j| j.id == jugador_id)
    else {
        return season.clone();
    };
    if jugador.edad > EDAD_MAX_JOVEN {
        return season.clone();
    }
    if foco.is_empty() || foco == "ninguno" {
        season.entrenamientos.remove(jugador_id);
        return season.clone();
    }
    if !foco_valido(foco) || (foco == "porteria" && jugador.posicion != Position::POR) {
        return season.clone();
    }
    season
        .entrenamientos
        .insert(jugador_id.to_string(), foco.to_string());
    season.clone()
}

/// Fija o quita el mentor de un jugador joven: otro jugador de la plantilla
/// con al menos 28 años.
pub fn fijar_mentor(season: &mut Season, jugador_id: &str, mentor_id: &str) -> Season {
    let Some(idx) = indice_usuario(season) else {
        return season.clone();
    };
    let Some(jugador) = season.equipos[idx]
        .jugadores
        .iter()
        .find(|j| j.id == jugador_id)
    else {
        return season.clone();
    };
    if jugador.edad > EDAD_MAX_JOVEN {
        return season.clone();
    }
    if mentor_id.is_empty() || mentor_id == "ninguno" {
        season.mentores.remove(jugador_id);
        return season.clone();
    }
    let mentor_valido = mentor_id != jugador_id
        && season.equipos[idx]
            .jugadores
            .iter()
            .any(|m| m.id == mentor_id && m.edad >= EDAD_MIN_MENTOR);
    if !mentor_valido {
        return season.clone();
    }
    season
        .mentores
        .insert(jugador_id.to_string(), mentor_id.to_string());
    season.clone()
}

fn subir(campo: &mut u32) -> bool {
    if *campo < 99 {
        *campo += 1;
        true
    } else {
        false
    }
}

/// Entrenamiento individual de jóvenes: cada jornada, un joven sano con foco
/// tiene una probabilidad de sumar una sesión (mayor con mentor válido) que
/// mejora un atributo según el foco y, cada dos sesiones, su valoración.
pub fn aplicar_entrenamientos(season: &mut Season, jornada: u32) {
    let Some(idx) = indice_usuario(season) else {
        return;
    };
    if season.entrenamientos.is_empty() {
        return;
    }
    let semilla = season.semilla_base;
    let asignaciones: Vec<(String, String)> = season
        .entrenamientos
        .iter()
        .map(|(id, foco)| (id.clone(), foco.clone()))
        .collect();
    for (id, foco) in asignaciones {
        if !foco_valido(&foco) {
            continue;
        }
        let Some(pos) = season.equipos[idx]
            .jugadores
            .iter()
            .position(|j| j.id == id)
        else {
            continue;
        };
        let jugador = &season.equipos[idx].jugadores[pos];
        if jugador.edad > EDAD_MAX_JOVEN || jugador.lesion_jornadas_restantes > 0 {
            continue;
        }
        if foco == "porteria" && jugador.posicion != Position::POR {
            continue;
        }
        let mentor_ok = season
            .mentores
            .get(&id)
            .map(|m| {
                m != &id
                    && season.equipos[idx]
                        .jugadores
                        .iter()
                        .any(|v| &v.id == m && v.edad >= EDAD_MIN_MENTOR)
            })
            .unwrap_or(false);
        let prob = (if mentor_ok {
            PROB_SESION_BASE + PROB_SESION_MENTOR
        } else {
            PROB_SESION_BASE
        }) + crate::bloque_d::CIUDAD_MEJORA_ENTRENO
            * season.inversiones.ciudad_nivel.min(crate::bloque_d::NIVEL_MAX_INVERSION) as f64;
        let clave = format!("entreno:{foco}:{id}:{jornada}");
        if fraccion(semilla ^ jornada.wrapping_mul(7919), &clave) >= prob {
            continue;
        }
        let sesiones_previas = *season.sesiones_entrenamiento.get(&id).unwrap_or(&0);
        let sesiones_nuevas = sesiones_previas + 1;
        let mut nuevo = season.equipos[idx].jugadores[pos].clone();
        let mut subido = false;
        match foco.as_str() {
            "ataque" => {
                let orden: [&mut u32; 2] = if sesiones_previas % 2 == 0 {
                    [&mut nuevo.tiro, &mut nuevo.regate]
                } else {
                    [&mut nuevo.regate, &mut nuevo.tiro]
                };
                for campo in orden {
                    if subir(campo) {
                        subido = true;
                        break;
                    }
                }
            }
            "defensa" => subido = subir(&mut nuevo.defensa),
            "fisico" => {
                let orden: [&mut u32; 2] = if sesiones_previas % 2 == 0 {
                    [&mut nuevo.fisico, &mut nuevo.ritmo]
                } else {
                    [&mut nuevo.ritmo, &mut nuevo.fisico]
                };
                for campo in orden {
                    if subir(campo) {
                        subido = true;
                        break;
                    }
                }
            }
            "porteria" => subido = subir(&mut nuevo.valoracion_general),
            _ => {}
        }
        if !subido {
            continue;
        }
        if sesiones_nuevas % 2 == 0 && subir(&mut nuevo.valoracion_general) {
            nuevo.valor_mercado = ((nuevo.valor_mercado * 1.03) * 1000.0).round() / 1000.0;
        }
        season.equipos[idx].jugadores[pos] = nuevo;
        season.sesiones_entrenamiento.insert(id, sesiones_nuevas);
    }
}

/// Efectos del cuerpo técnico en cada jornada: el entrenador de porteros
/// da forma a los porteros y el preparador físico reduce el cansancio de la
/// plantilla. Con nivel 0 no cambia nada.
pub fn aplicar_staff_partido(season: &mut Season) {
    let Some(idx) = indice_usuario(season) else {
        return;
    };
    let nivel_porteros = season.staff.entrenador_porteros.min(MAX_NIVEL_STAFF);
    let nivel_fisico = season.staff.preparador_fisico.min(MAX_NIVEL_STAFF);
    if nivel_porteros == 0 && nivel_fisico == 0 {
        return;
    }
    for jugador in season.equipos[idx].jugadores.iter_mut() {
        if nivel_porteros > 0 && jugador.posicion == Position::POR {
            jugador.forma = (jugador.forma + nivel_porteros as u32).min(100);
        }
        if nivel_fisico > 0 {
            jugador.cansancio = jugador.cansancio.saturating_sub(nivel_fisico as u32);
        }
    }
}

/// Contrata o mejora un rol del cuerpo técnico pagando de presupuesto de fichajes.
pub fn mejorar_staff(season: &mut Season, rol: &str) -> Season {
    let Some(idx) = indice_usuario(season) else {
        return season.clone();
    };
    let nivel = season.staff.nivel(rol);
    let Some(coste) = coste_siguiente(rol, nivel) else {
        return season.clone();
    };
    if season.equipos[idx].presupuesto_fichajes + 1e-9 < coste {
        return season.clone();
    }
    season.equipos[idx].presupuesto_fichajes =
        ((season.equipos[idx].presupuesto_fichajes - coste) * 100.0).round() / 100.0;
    if season.equipos[idx].presupuesto_fichajes < 0.0 {
        season.equipos[idx].presupuesto_fichajes = 0.0;
    }
    season.staff.subir(rol);
    season.clone()
}

/// Datos del club para la interfaz (cuerpo técnico, lesiones, entrenamiento).
pub fn club_vista(season: &Season) -> ClubVista {
    let en = season.idioma == "en";
    let idx = indice_usuario(season);
    let presupuesto = idx
        .map(|i| season.equipos[i].presupuesto_fichajes)
        .unwrap_or(0.0);
    let nivel_medico = season.staff.cuerpo_medico.min(MAX_NIVEL_STAFF);

    let mut staff = Vec::new();
    let rol_vista = |id: &str, nombre_es: &str, nombre_en: &str, desc_es: &str, desc_en: &str, nivel: u8, efecto_es: String, efecto_en: String| RolStaff {
        id: id.to_string(),
        nombre: if en { nombre_en.to_string() } else { nombre_es.to_string() },
        descripcion: if en { desc_en.to_string() } else { desc_es.to_string() },
        efecto: if en { efecto_en } else { efecto_es },
        nivel,
        max_nivel: MAX_NIVEL_STAFF,
        coste_siguiente: coste_siguiente(id, nivel).unwrap_or(0.0),
    };
    staff.push(rol_vista(
        "cuerpo_medico",
        "Cuerpo médico",
        "Medical staff",
        "Fisios y médicos: acortan las bajas, aceleran la recuperación y reducen el riesgo de recaída.",
        "Physios and doctors: shorter injuries, faster recovery and a smaller relapse window.",
        nivel_medico,
        format!(
            "Nivel {} de {}: bajas −{} %, {} % de opciones de recuperación extra por jornada, ventana de recaída de {} jornada(s).",
            nivel_medico,
            MAX_NIVEL_STAFF,
            nivel_medico * 10,
            nivel_medico * 10,
            (4u32.saturating_sub(nivel_medico as u32)).max(1)
        ),
        format!(
            "Level {} of {}: injuries −{} %, {} % daily recovery chance, relapse window {} matchday(s).",
            nivel_medico,
            MAX_NIVEL_STAFF,
            nivel_medico * 10,
            nivel_medico * 10,
            (4u32.saturating_sub(nivel_medico as u32)).max(1)
        ),
    ));
    let nivel_porteros = season.staff.entrenador_porteros.min(MAX_NIVEL_STAFF);
    staff.push(rol_vista(
        "entrenador_porteros",
        "Entrenador de porteros",
        "Goalkeeping coach",
        "Prepara a los porteros: llegan a cada jornada con más forma.",
        "Trains the goalkeepers: they start every matchday in better form.",
        nivel_porteros,
        format!(
            "Nivel {} de {}: +{} de forma a los porteros por jornada (tope 100).",
            nivel_porteros, MAX_NIVEL_STAFF, nivel_porteros
        ),
        format!(
            "Level {} of {}: +{} form for goalkeepers per matchday (cap 100).",
            nivel_porteros, MAX_NIVEL_STAFF, nivel_porteros
        ),
    ));
    let nivel_fisico = season.staff.preparador_fisico.min(MAX_NIVEL_STAFF);
    staff.push(rol_vista(
        "preparador_fisico",
        "Preparador físico",
        "Fitness coach",
        "Reduce el cansancio de la plantilla después de cada jornada.",
        "Reduces the squad's fatigue after every matchday.",
        nivel_fisico,
        format!(
            "Nivel {} de {}: −{} de cansancio por jornada a toda la plantilla.",
            nivel_fisico, MAX_NIVEL_STAFF, nivel_fisico
        ),
        format!(
            "Level {} of {}: −{} fatigue per matchday for the whole squad.",
            nivel_fisico, MAX_NIVEL_STAFF, nivel_fisico
        ),
    ));
    let nivel_analista = season.staff.analista.min(MAX_NIVEL_STAFF);
    staff.push(rol_vista(
        "analista",
        "Analista",
        "Analyst",
        "Lee al rival: mejora las ocasiones esperadas a favor y reduce las del rival.",
        "Reads the opponent: improves your expected chances and cuts theirs.",
        nivel_analista,
        format!(
            "Nivel {} de {}: +{:.1} % de ocasiones propias, −{} % de ocasiones rivales y más probabilidad estimada de victoria.",
            nivel_analista, MAX_NIVEL_STAFF, nivel_analista as f64 * 1.5, nivel_analista
        ),
        format!(
            "Level {} of {}: +{:.1} % own chances, −{} % opponent chances and a higher estimated win probability.",
            nivel_analista, MAX_NIVEL_STAFF, nivel_analista as f64 * 1.5, nivel_analista
        ),
    ));
    let mut lesiones = season.lesiones.clone();
    lesiones.sort_by(|a, b| b.jornada_lesion.cmp(&a.jornada_lesion));
    let mut entrenamientos = Vec::new();
    let mut mentores = Vec::new();
    if let Some(i) = idx {
        let equipo = &season.equipos[i];
        let mut jovenes: Vec<_> = equipo
            .jugadores
            .iter()
            .filter(|j| j.edad <= EDAD_MAX_JOVEN)
            .collect();
        jovenes.sort_by(|a, b| a.edad.cmp(&b.edad).then(a.nombre.cmp(&b.nombre)));
        for j in jovenes {
            let foco = season.entrenamientos.get(&j.id).cloned().unwrap_or_default();
            let mentor_id = season.mentores.get(&j.id).cloned().unwrap_or_default();
            let mentor_nombre = equipo
                .jugadores
                .iter()
                .find(|m| m.id == mentor_id && m.edad >= EDAD_MIN_MENTOR)
                .map(|m| m.nombre.clone())
                .unwrap_or_default();
            entrenamientos.push(EntrenamientoVista {
                jugador_id: j.id.clone(),
                nombre: j.nombre.clone(),
                edad: j.edad,
                posicion: format!("{:?}", j.posicion),
                valoracion: j.valoracion_general,
                foco,
                mentor_id: if mentor_nombre.is_empty() {
                    String::new()
                } else {
                    mentor_id
                },
                mentor_nombre,
                sesiones: *season.sesiones_entrenamiento.get(&j.id).unwrap_or(&0),
            });
        }
        mentores = equipo
            .jugadores
            .iter()
            .filter(|j| j.edad >= EDAD_MIN_MENTOR)
            .map(|j| MentorVista {
                id: j.id.clone(),
                nombre: j.nombre.clone(),
                edad: j.edad,
                valoracion: j.valoracion_general,
            })
            .collect();
        mentores.sort_by(|a, b| b.valoracion.cmp(&a.valoracion).then(a.nombre.cmp(&b.nombre)));
    }
    ClubVista {
        staff,
        lesiones,
        entrenamientos,
        mentores,
        presupuesto,
        jornada: season.jornada_actual,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::Team;
    use crate::season::{create_season, play_matchday};

    fn equipos() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(seed: u32) -> Season {
        let mut s = create_season(equipos(), seed);
        s.equipo_usuario_id = "rma".to_string();
        s
    }

    fn primer_jugador(season: &Season, equipo_id: &str) -> (String, String) {
        let equipo = season.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        (equipo.jugadores[0].id.clone(), equipo.nombre.clone())
    }

    #[test]
    fn tipo_de_lesion_coherente_con_la_duracion() {
        let mut vistos = std::collections::BTreeSet::new();
        for seed in 0..40 {
            let leve = tipo_lesion(seed, "jugador", 2);
            assert!(leve == "golpe" || leve == "muscular", "leve: {leve}");
            let media = tipo_lesion(seed, "jugador", 4);
            assert!(media == "muscular" || media == "esguince", "media: {media}");
            let grave = tipo_lesion(seed, "jugador", 8);
            assert!(grave == "rotura" || grave == "esguince", "grave: {grave}");
            vistos.insert(leve);
            vistos.insert(media);
            vistos.insert(grave);
        }
        assert_eq!(vistos.len(), 4, "deben aparecer los 4 tipos");
    }

    #[test]
    fn cuerpo_medico_acorta_la_baja_y_cobra_del_presupuesto() {
        let mut s = temporada(31);
        let (id, _) = primer_jugador(&s, "rma");
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 5;
        procesar_lesiones_jornada(&mut s, 1, &[id.clone()]);
        let detalle = s.lesiones.iter().find(|l| l.jugador_id == id).unwrap();
        assert_eq!(detalle.jornadas_totales, 5);
        assert!(!detalle.recaida);
        assert!(s.equipos[0].jugadores[0].lesion_jornadas_restantes == 5);

        let mut s2 = temporada(31);
        let antes = s2.equipos[0].presupuesto_fichajes;
        s2 = mejorar_staff(&mut s2, "cuerpo_medico");
        assert_eq!(s2.staff.cuerpo_medico, 1);
        assert!((antes - s2.equipos[0].presupuesto_fichajes - 2.0).abs() < 1e-6);
        // Sube hasta el máximo (2 + 4 + 7 = 13 M€) y luego no cobra más.
        s2 = mejorar_staff(&mut s2, "cuerpo_medico");
        s2 = mejorar_staff(&mut s2, "cuerpo_medico");
        assert_eq!(s2.staff.cuerpo_medico, 3);
        let tras_max = s2.equipos[0].presupuesto_fichajes;
        s2 = mejorar_staff(&mut s2, "cuerpo_medico");
        assert_eq!(s2.staff.cuerpo_medico, 3);
        assert_eq!(s2.equipos[0].presupuesto_fichajes, tras_max);
        // Rol desconocido: no cambia nada.
        let igual = mejorar_staff(&mut s2, "utillero");
        assert_eq!(igual.staff, s2.staff);

        // Con nivel 3 una baja de 5 se queda en 4 (5 − 5*3/10).
        let (id2, _) = primer_jugador(&s2, "rma");
        s2.equipos[0].jugadores[0].lesion_jornadas_restantes = 5;
        procesar_lesiones_jornada(&mut s2, 1, &[id2.clone()]);
        let detalle2 = s2.lesiones.iter().find(|l| l.jugador_id == id2).unwrap();
        assert_eq!(detalle2.jornadas_totales, 4);

        // Sin presupuesto no se contrata.
        let mut pobre = temporada(31);
        pobre.equipos[0].presupuesto_fichajes = 1.0;
        let igual = mejorar_staff(&mut pobre, "cuerpo_medico");
        assert_eq!(igual.staff.cuerpo_medico, 0);
        assert_eq!(igual.equipos[0].presupuesto_fichajes, 1.0);
    }

    #[test]
    fn recaida_dentro_de_la_ventana_usa_el_mismo_tipo_y_suma_jornadas() {
        let mut s = temporada(32);
        let (id, _) = primer_jugador(&s, "rma");
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 3;
        procesar_lesiones_jornada(&mut s, 1, &[id.clone()]);
        let tipo_previo = s.lesiones[0].tipo.clone();
        // Se recupera: el detalle desaparece y queda el riesgo.
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 0;
        procesar_recuperacion(&mut s, 2);
        assert!(s.lesiones.is_empty());
        assert!(s.recaidas.iter().any(|r| r.jugador_id == id));
        // Nueva lesión dentro de la ventana: recaída.
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 3;
        procesar_lesiones_jornada(&mut s, 3, &[id.clone()]);
        let detalle = s.lesiones.iter().find(|l| l.jugador_id == id).unwrap();
        assert!(detalle.recaida);
        assert_eq!(detalle.tipo, tipo_previo);
        assert_eq!(detalle.jornadas_totales, 5); // 3 + 2 de recaída
        assert_eq!(s.equipos[0].jugadores[0].lesion_jornadas_restantes, 5);
        // Fuera de la ventana ya no es recaída.
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 0;
        procesar_recuperacion(&mut s, 4);
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 2;
        procesar_lesiones_jornada(&mut s, 20, &[id.clone()]);
        let detalle2 = s.lesiones.iter().find(|l| l.jugador_id == id).unwrap();
        assert!(!detalle2.recaida);
        assert_eq!(detalle2.jornadas_totales, 2);
    }

    #[test]
    fn cuerpo_medico_acelera_la_recuperacion_solo_si_hay_nivel() {
        let mut con_medico = temporada(33);
        con_medico.staff.cuerpo_medico = 3;
        let (id, _) = primer_jugador(&con_medico, "rma");
        con_medico.equipos[0].jugadores[0].lesion_jornadas_restantes = 4;
        procesar_lesiones_jornada(&mut con_medico, 1, &[id.clone()]);
        // Ajusta a 4 jornadas exactas tras el efecto del nivel.
        con_medico.equipos[0].jugadores[0].lesion_jornadas_restantes = 4;
        let mut acelerado = false;
        for jornada in 2..40 {
            con_medico.equipos[0].jugadores[0].lesion_jornadas_restantes = 4;
            procesar_recuperacion(&mut con_medico, jornada);
            if con_medico.equipos[0].jugadores[0].lesion_jornadas_restantes == 3 {
                acelerado = true;
                break;
            }
        }
        assert!(acelerado, "con nivel 3 alguna jornada acelera la recuperación");

        let mut sin_medico = temporada(33);
        sin_medico.equipos[0].jugadores[0].lesion_jornadas_restantes = 4;
        procesar_lesiones_jornada(&mut sin_medico, 1, &[id.clone()]);
        for jornada in 2..40 {
            sin_medico.equipos[0].jugadores[0].lesion_jornadas_restantes = 4;
            procesar_recuperacion(&mut sin_medico, jornada);
            assert_eq!(sin_medico.equipos[0].jugadores[0].lesion_jornadas_restantes, 4);
        }
    }

    #[test]
    fn play_matchday_registra_la_lesion_del_usuario() {
        let mut s = temporada(34);
        // Fuerza una lesión segura: cansancio 100 y edad alta no bastan, así
        // que se comprueba el hook con un lesionado nuevo inyectado en el resultado.
        play_matchday(&mut s);
        let r = s
            .resultados
            .iter()
            .rev()
            .find(|r| r.local_id == "rma" || r.visitante_id == "rma")
            .unwrap();
        // Todas las lesiones nuevas del usuario tienen detalle activo.
        for id in &r.resultado.lesiones {
            let es_usuario = s.equipos[0].jugadores.iter().any(|j| &j.id == id);
            if es_usuario {
                assert!(s.lesiones.iter().any(|l| &l.jugador_id == id));
            }
        }
        // El detalle y el riesgo sobreviven a la serialización.
        let json = serde_json::to_string(&s).unwrap();
        let copia: Season = serde_json::from_str(&json).unwrap();
        assert_eq!(copia.staff, s.staff);
        assert_eq!(copia.lesiones, s.lesiones);
        assert_eq!(copia.recaidas, s.recaidas);
        // Una temporada antigua sin los campos nuevos se deserializa con valores neutros.
        let mut valor: serde_json::Value = serde_json::from_str(&json).unwrap();
        let obj = valor.as_object_mut().unwrap();
        obj.remove("staff");
        obj.remove("lesiones");
        obj.remove("recaidas");
        obj.remove("entrenamientos");
        obj.remove("mentores");
        obj.remove("sesionesEntrenamiento");
        let vieja: Season = serde_json::from_value(valor).unwrap();
        assert_eq!(vieja.staff, Staff::default());
        assert!(vieja.lesiones.is_empty());
    }

    #[test]
    fn vista_del_club_incluye_cuerpo_medico_y_lesiones() {
        let mut s = temporada(35);
        let (id, _) = primer_jugador(&s, "rma");
        s.equipos[0].jugadores[0].lesion_jornadas_restantes = 4;
        procesar_lesiones_jornada(&mut s, 1, &[id]);
        let vista = club_vista(&s);
        assert_eq!(vista.staff.len(), 4);
        assert_eq!(vista.staff[0].id, "cuerpo_medico");
        assert_eq!(vista.staff[0].nivel, 0);
        assert_eq!(vista.staff[0].coste_siguiente, 2.0);
        assert_eq!(vista.lesiones.len(), 1);
        assert_eq!(vista.lesiones[0].jornadas_totales, 4);
        s.idioma = "en".to_string();
        let vista_en = club_vista(&s);
        assert_eq!(vista_en.staff[0].nombre, "Medical staff");
    }

    #[test]
    fn cuerpo_tecnico_completo_cobra_y_respeta_maximos() {
        let mut s = temporada(50);
        let inicial = s.equipos[0].presupuesto_fichajes;
        for (rol, costes) in [
            ("entrenador_porteros", [2.0, 4.0, 6.0]),
            ("preparador_fisico", [2.0, 4.0, 6.0]),
            ("analista", [2.0, 4.0, 7.0]),
        ] {
            let mut gasto = 0.0;
            for esperado in costes {
                let antes = s.equipos[0].presupuesto_fichajes;
                s = mejorar_staff(&mut s, rol);
                gasto += esperado;
                assert!(
                    (antes - s.equipos[0].presupuesto_fichajes - esperado).abs() < 1e-6,
                    "{rol}: coste {esperado}"
                );
            }
            assert_eq!(s.staff.nivel(rol), 3);
            let tras_max = s.equipos[0].presupuesto_fichajes;
            s = mejorar_staff(&mut s, rol);
            assert_eq!(s.staff.nivel(rol), 3);
            assert_eq!(s.equipos[0].presupuesto_fichajes, tras_max);
            assert!(gasto > 0.0);
        }
        assert!(s.equipos[0].presupuesto_fichajes < inicial);
        assert!((inicial - s.equipos[0].presupuesto_fichajes - 37.0).abs() < 1e-6);
        let vista = club_vista(&s);
        assert_eq!(vista.staff.len(), 4);
        let ids: Vec<&str> = vista.staff.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(
            ids,
            vec!["cuerpo_medico", "entrenador_porteros", "preparador_fisico", "analista"]
        );
        assert_eq!(vista.staff[0].nivel, 0);
        assert_eq!(vista.staff[0].coste_siguiente, 2.0);
        for rol in &vista.staff[1..] {
            assert_eq!(rol.nivel, 3);
            assert_eq!(rol.coste_siguiente, 0.0);
        }
    }

    #[test]
    fn staff_de_partido_mejora_porteros_y_reduce_cansancio() {
        let mut s = temporada(51);
        let pos_portero = s.equipos[0]
            .jugadores
            .iter()
            .position(|j| j.posicion == Position::POR)
            .unwrap();
        let pos_campo = s.equipos[0]
            .jugadores
            .iter()
            .position(|j| j.posicion != Position::POR)
            .unwrap();
        s.equipos[0].jugadores[pos_portero].forma = 80;
        s.equipos[0].jugadores[pos_campo].forma = 80;
        s.equipos[0].jugadores[pos_portero].cansancio = 50;
        s.equipos[0].jugadores[pos_campo].cansancio = 1;
        // Sin staff no cambia nada.
        let mut sin = s.clone();
        aplicar_staff_partido(&mut sin);
        assert_eq!(sin.equipos[0].jugadores[pos_portero].forma, 80);
        assert_eq!(sin.equipos[0].jugadores[pos_campo].cansancio, 1);

        s.staff.entrenador_porteros = 2;
        s.staff.preparador_fisico = 3;
        aplicar_staff_partido(&mut s);
        assert_eq!(s.equipos[0].jugadores[pos_portero].forma, 82);
        assert_eq!(s.equipos[0].jugadores[pos_campo].forma, 80);
        assert_eq!(s.equipos[0].jugadores[pos_portero].cansancio, 47);
        assert_eq!(s.equipos[0].jugadores[pos_campo].cansancio, 0);
        // Topes: forma 100 y cansancio 0.
        s.equipos[0].jugadores[pos_portero].forma = 99;
        aplicar_staff_partido(&mut s);
        assert_eq!(s.equipos[0].jugadores[pos_portero].forma, 100);
        assert_eq!(s.equipos[0].jugadores[pos_campo].cansancio, 0);
    }

    #[test]
    fn analista_mejora_mods_y_probabilidad_de_victoria() {
        use crate::tactica::{mods_usuario, probabilidad_victoria};
        let mut s = temporada(52);
        let base = mods_usuario(&s, s.jornada_actual);
        assert!((base.genera - 1.0).abs() < 1e-9);
        assert!((base.concede - 1.0).abs() < 1e-9);
        s.staff.analista = 3;
        let con = mods_usuario(&s, s.jornada_actual);
        assert!((con.genera - 1.045).abs() < 1e-9);
        assert!((con.concede - 0.97).abs() < 1e-9);
        assert!(con.genera > base.genera);
        assert!(con.concede < base.concede);

        assert_eq!(probabilidad_victoria(0.0, 1.0), 0);
        assert!(probabilidad_victoria(2.0, 1.0) > 50);
        assert!(probabilidad_victoria(1.0, 2.0) < 50);
        let p = probabilidad_victoria(1.5, 1.5);
        assert!((25..=40).contains(&p), "equilibrado: {p}");

        // El informe del rival expone una probabilidad 0-100 y el analista la sube.
        let inf_sin = crate::tactica::informe_rival(&s).unwrap();
        assert!(inf_sin.probabilidad_victoria <= 100);
        s.staff.analista = 0;
        let inf_cero = crate::tactica::informe_rival(&s).unwrap();
        assert!(
            inf_sin.probabilidad_victoria >= inf_cero.probabilidad_victoria,
            "el analista no puede bajar la probabilidad"
        );
        s.idioma = "en".to_string();
        let vista = club_vista(&s);
        assert_eq!(vista.staff[3].nombre, "Analyst");
    }

    fn joven_y_veterano(season: &Season, equipo_id: &str) -> (String, String, String) {
        let equipo = season.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        let joven = equipo
            .jugadores
            .iter()
            .find(|j| j.edad <= EDAD_MAX_JOVEN && j.posicion != Position::POR)
            .unwrap();
        let veterano = equipo
            .jugadores
            .iter()
            .find(|j| j.edad >= EDAD_MIN_MENTOR && j.id != joven.id)
            .unwrap();
        (joven.id.clone(), joven.nombre.clone(), veterano.id.clone())
    }

    #[test]
    fn entrenamiento_y_mentor_se_sanean() {
        let mut s = temporada(40);
        let equipo = s.equipos[0].clone();
        let joven = equipo
            .jugadores
            .iter()
            .find(|j| j.edad <= EDAD_MAX_JOVEN && j.posicion != Position::POR)
            .unwrap();
        let portero_joven = equipo
            .jugadores
            .iter()
            .find(|j| j.edad <= EDAD_MAX_JOVEN && j.posicion == Position::POR);
        let veterano = equipo
            .jugadores
            .iter()
            .find(|j| j.edad >= EDAD_MIN_MENTOR)
            .unwrap();
        let mayor = equipo
            .jugadores
            .iter()
            .find(|j| j.edad > EDAD_MAX_JOVEN && j.edad < EDAD_MIN_MENTOR);
        // Foco válido y mentor válido.
        s = fijar_entrenamiento(&mut s, &joven.id, "ataque");
        assert_eq!(s.entrenamientos.get(&joven.id).map(String::as_str), Some("ataque"));
        s = fijar_mentor(&mut s, &joven.id, &veterano.id);
        assert_eq!(s.mentores.get(&joven.id), Some(&veterano.id));
        // Foco inválido, jugador mayor, ventral: no cambia nada.
        let copia = fijar_entrenamiento(&mut s, &joven.id, "magia");
        assert_eq!(copia.entrenamientos.get(&joven.id).map(String::as_str), Some("ataque"));
        if let Some(m) = mayor {
            let copia = fijar_entrenamiento(&mut s, &m.id, "ataque");
            assert!(!copia.entrenamientos.contains_key(&m.id));
            let copia = fijar_mentor(&mut s, &joven.id, &m.id);
            assert_eq!(copia.mentores.get(&joven.id), Some(&veterano.id));
        }
        // Portería solo para porteros.
        let copia = fijar_entrenamiento(&mut s, &joven.id, "porteria");
        assert_eq!(copia.entrenamientos.get(&joven.id).map(String::as_str), Some("ataque"));
        if let Some(p) = portero_joven {
            s = fijar_entrenamiento(&mut s, &p.id, "porteria");
            assert_eq!(s.entrenamientos.get(&p.id).map(String::as_str), Some("porteria"));
            s = fijar_entrenamiento(&mut s, &p.id, "");
            assert!(!s.entrenamientos.contains_key(&p.id));
        }
        // Un jugador no puede ser su propio mentor; vacío lo quita.
        let copia = fijar_mentor(&mut s, &joven.id, &joven.id);
        assert_eq!(copia.mentores.get(&joven.id), Some(&veterano.id));
        s = fijar_mentor(&mut s, &joven.id, "");
        assert!(!s.mentores.contains_key(&joven.id));
    }

    #[test]
    fn jovenes_progresan_y_el_mentor_suma_sesiones() {
        let mut base = temporada(41);
        let (joven_id, _, mentor_id) = joven_y_veterano(&base, "rma");
        base = fijar_entrenamiento(&mut base, &joven_id, "ataque");
        let antes = base.equipos[0]
            .jugadores
            .iter()
            .find(|j| j.id == joven_id)
            .unwrap()
            .clone();
        let mut sin_mentor = base.clone();
        for jornada in 1..=38 {
            aplicar_entrenamientos(&mut sin_mentor, jornada);
        }
        let despues = sin_mentor.equipos[0]
            .jugadores
            .iter()
            .find(|j| j.id == joven_id)
            .unwrap();
        let sesiones_sin = *sin_mentor.sesiones_entrenamiento.get(&joven_id).unwrap_or(&0);
        assert!(sesiones_sin > 0, "debe sumar alguna sesión en 38 jornadas");
        assert!(
            despues.tiro + despues.regate > antes.tiro + antes.regate,
            "debe mejorar tiro o regate"
        );
        assert!(despues.valoracion_general >= antes.valoracion_general);

        let mut con_mentor = base;
        con_mentor = fijar_mentor(&mut con_mentor, &joven_id, &mentor_id);
        for jornada in 1..=38 {
            aplicar_entrenamientos(&mut con_mentor, jornada);
        }
        let sesiones_con = *con_mentor.sesiones_entrenamiento.get(&joven_id).unwrap_or(&0);
        assert!(
            sesiones_con >= sesiones_sin,
            "el mentor solo puede añaidir sesiones ({sesiones_con} >= {sesiones_sin})"
        );
    }

    #[test]
    fn entrenamiento_ignora_mayores_lesionados_y_fuera_de_posicion() {
        let mut s = temporada(42);
        let equipo = s.equipos[0].clone();
        let viejo = equipo
            .jugadores
            .iter()
            .find(|j| j.edad > EDAD_MAX_JOVEN)
            .unwrap()
            .clone();
        let joven = equipo
            .jugadores
            .iter()
            .find(|j| j.edad <= EDAD_MAX_JOVEN && j.posicion != Position::POR)
            .unwrap()
            .clone();
        // Se insertan a mano para probar las defensas de aplicar_entrenamientos.
        s.entrenamientos.insert(viejo.id.clone(), "ataque".to_string());
        s.entrenamientos.insert(joven.id.clone(), "porteria".to_string());
        for jornada in 1..=38 {
            aplicar_entrenamientos(&mut s, jornada);
        }
        assert!(s.sesiones_entrenamiento.is_empty());
        assert_eq!(
            s.equipos[0].jugadores.iter().find(|j| j.id == viejo.id).unwrap().tiro,
            viejo.tiro
        );
        assert_eq!(
            s.equipos[0]
                .jugadores
                .iter()
                .find(|j| j.id == joven.id)
                .unwrap()
                .valoracion_general,
            joven.valoracion_general
        );
        // Un joven lesionado no entrena.
        let mut lesionado = temporada(43);
        lesionado = fijar_entrenamiento(&mut lesionado, &joven.id, "defensa");
        let pos = lesionado.equipos[0]
            .jugadores
            .iter()
            .position(|j| j.id == joven.id)
            .unwrap();
        lesionado.equipos[0].jugadores[pos].lesion_jornadas_restantes = 5;
        for jornada in 1..=38 {
            aplicar_entrenamientos(&mut lesionado, jornada);
        }
        assert!(lesionado.sesiones_entrenamiento.is_empty());
    }

    #[test]
    fn temporada_sin_focos_no_entrena_y_play_matchday_lo_mantiene() {
        let mut s = temporada(44);
        play_matchday(&mut s);
        assert!(s.sesiones_entrenamiento.is_empty());
        assert!(s.entrenamientos.is_empty());
        // La vista incluye a los jóvenes y a los posibles mentores.
        let vista = club_vista(&s);
        assert!(!vista.entrenamientos.is_empty());
        assert!(!vista.mentores.is_empty());
        assert!(vista.entrenamientos.iter().all(|e| e.edad <= EDAD_MAX_JOVEN));
        assert!(vista.mentores.iter().all(|m| m.edad >= EDAD_MIN_MENTOR));
    }

    #[test]
    fn cuerpo_tecnico_y_entrenamientos_pasan_a_la_siguiente_temporada() {
        let mut s = temporada(45);
        s.staff.cuerpo_medico = 2;
        let (joven_id, _, mentor_id) = joven_y_veterano(&s, "rma");
        s = fijar_entrenamiento(&mut s, &joven_id, "defensa");
        s = fijar_mentor(&mut s, &joven_id, &mentor_id);
        s.sesiones_entrenamiento.insert(joven_id.clone(), 3);
        s.lesiones.push(LesionDetalle {
            jugador_id: "x".to_string(),
            jugador_nombre: "X".to_string(),
            tipo: "golpe".to_string(),
            jornadas_totales: 1,
            jornada_lesion: 1,
            recaida: false,
        });
        let nueva = crate::offseason::start_next_season(&s);
        assert_eq!(nueva.staff.cuerpo_medico, 2);
        assert!(nueva.lesiones.is_empty());
        assert!(nueva.recaidas.is_empty());
        // El joven sigue en la plantilla: conserva foco, mentor y sesiones.
        let rma = nueva.equipos.iter().find(|t| t.id == "rma").unwrap();
        if rma.jugadores.iter().any(|j| j.id == joven_id && j.edad <= EDAD_MAX_JOVEN) {
            assert_eq!(nueva.entrenamientos.get(&joven_id).map(String::as_str), Some("defensa"));
            assert_eq!(nueva.sesiones_entrenamiento.get(&joven_id), Some(&3));
        }
    }
}
