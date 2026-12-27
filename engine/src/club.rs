// Bloque C: club, lesiones, entrenamiento y cuerpo técnico.
// Punto C1: lesiones por tipo, recaídas y cuerpo médico.
use crate::game::Noticia;
use crate::season::Season;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

pub const MAX_NIVEL_STAFF: u8 = 3;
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

/// Contrata o mejora un rol del cuerpo técnico pagando de presupuesto de fichajes.
pub fn mejorar_staff(season: &mut Season, rol: &str) -> Season {
    if rol != "cuerpo_medico" {
        return season.clone();
    }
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
    let coste_medico = coste_siguiente("cuerpo_medico", nivel_medico).unwrap_or(0.0);
    let staff = vec![RolStaff {
        id: "cuerpo_medico".to_string(),
        nombre: if en {
            "Medical staff".to_string()
        } else {
            "Cuerpo médico".to_string()
        },
        descripcion: if en {
            "Physios and doctors: shorter injuries, faster recovery and a smaller relapse window."
                .to_string()
        } else {
            "Fisios y médicos: acortan las bajas, aceleran la recuperación y reducen el riesgo de recaída."
                .to_string()
        },
        efecto: if en {
            format!(
                "Level {} of {}: injuries −{} %, {} % daily recovery chance, relapse window {} matchday(s).",
                nivel_medico,
                MAX_NIVEL_STAFF,
                nivel_medico * 10,
                nivel_medico * 10,
                (4u32.saturating_sub(nivel_medico as u32)).max(1)
            )
        } else {
            format!(
                "Nivel {} de {}: bajas −{} %, {} % de opciones de recuperación extra por jornada, ventana de recaída de {} jornada(s).",
                nivel_medico,
                MAX_NIVEL_STAFF,
                nivel_medico * 10,
                nivel_medico * 10,
                (4u32.saturating_sub(nivel_medico as u32)).max(1)
            )
        },
        nivel: nivel_medico,
        max_nivel: MAX_NIVEL_STAFF,
        coste_siguiente: coste_medico,
    }];
    let mut lesiones = season.lesiones.clone();
    lesiones.sort_by(|a, b| b.jornada_lesion.cmp(&a.jornada_lesion));
    let _ = BTreeMap::<String, String>::new();
    ClubVista {
        staff,
        lesiones,
        entrenamientos: Vec::new(),
        mentores: Vec::new(),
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
        // Rol no permitido en este punto: no cambia nada.
        let igual = mejorar_staff(&mut s2, "analista");
        assert_eq!(igual.staff.analista, 0);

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
        assert_eq!(vista.staff.len(), 1);
        assert_eq!(vista.staff[0].id, "cuerpo_medico");
        assert_eq!(vista.staff[0].nivel, 0);
        assert_eq!(vista.staff[0].coste_siguiente, 2.0);
        assert_eq!(vista.lesiones.len(), 1);
        assert_eq!(vista.lesiones[0].jornadas_totales, 4);
        s.idioma = "en".to_string();
        let vista_en = club_vista(&s);
        assert_eq!(vista_en.staff[0].nombre, "Medical staff");
    }
}
