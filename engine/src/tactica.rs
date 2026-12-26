// Bloque B: partido y táctica.
// Punto 5: informe del rival y plan específico por partido.
use crate::match_engine::{team_strength_con_moral, ModsEquipo};
use crate::models::{Team, Position};
use crate::realism;
use crate::season::Season;
use serde::{Deserialize, Serialize};

/// Planes de partido disponibles (ids estables también en inglés).
pub const PLANES: [&str; 5] = [
    "equilibrado",
    "presionar",
    "bloque_bajo",
    "juego_directo",
    "controlar",
];

/// Modificadores del plan del usuario para un partido.
pub fn mods_plan(plan: &str) -> ModsEquipo {
    match plan {
        "presionar" => ModsEquipo { genera: 1.06, concede: 1.05 },
        "bloque_bajo" => ModsEquipo { genera: 0.94, concede: 0.94 },
        "juego_directo" => ModsEquipo { genera: 1.03, concede: 1.00 },
        "controlar" => ModsEquipo { genera: 1.00, concede: 0.97 },
        _ => ModsEquipo::default(),
    }
}

/// Modificadores activos del usuario para la jornada indicada.
pub fn mods_usuario(season: &Season, jornada: u32) -> ModsEquipo {
    if season.plan_jornada == Some(jornada) {
        mods_plan(season.plan_partido.as_deref().unwrap_or("equilibrado"))
    } else {
        ModsEquipo::default()
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LineaFuerza {
    pub nombre: String,
    pub propio: f64,
    pub rival: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JugadorProbable {
    pub nombre: String,
    pub posicion: String,
    pub valoracion: u32,
    pub dorsal: u32,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Debilidad {
    pub titulo: String,
    pub detalle: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlanOpcion {
    pub id: String,
    pub etiqueta: String,
    pub descripcion: String,
    pub efecto: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InformeRival {
    pub jornada: u32,
    pub rival_id: String,
    pub rival_nombre: String,
    pub rival_corto: String,
    pub color_rival: String,
    pub en_casa: bool,
    pub lineas: Vec<LineaFuerza>,
    pub forma_propia: Vec<String>,
    pub forma_rival: Vec<String>,
    pub alineacion_probable: Vec<JugadorProbable>,
    pub debilidades: Vec<Debilidad>,
    pub plan_actual: String,
    pub planes: Vec<PlanOpcion>,
}

fn posicion_texto(posicion: Position, en: bool) -> String {
    match (posicion, en) {
        (Position::POR, false) => "Portero",
        (Position::POR, true) => "Goalkeeper",
        (Position::DEF, false) => "Defensa",
        (Position::DEF, true) => "Defender",
        (Position::MED, false) => "Medio",
        (Position::MED, true) => "Midfielder",
        (Position::DEL, false) => "Delantero",
        (Position::DEL, true) => "Forward",
    }
    .to_string()
}

fn forma_ultimos(season: &Season, equipo_id: &str) -> Vec<String> {
    let mut partidos: Vec<_> = season
        .resultados
        .iter()
        .filter(|r| r.local_id == equipo_id || r.visitante_id == equipo_id)
        .collect();
    partidos.sort_by_key(|r| r.jornada);
    let mut forma = Vec::new();
    for r in partidos.iter().rev().take(5) {
        let es_local = r.local_id == equipo_id;
        let gf = if es_local {
            r.resultado.goles_local
        } else {
            r.resultado.goles_visitante
        };
        let gc = if es_local {
            r.resultado.goles_visitante
        } else {
            r.resultado.goles_local
        };
        forma.push(
            if gf > gc {
                "V"
            } else if gf == gc {
                "E"
            } else {
                "D"
            }
            .to_string(),
        );
    }
    forma
}

fn porteria(team: &Team) -> f64 {
    realism::choose_lineup(team)
        .iter()
        .find(|j| j.posicion == Position::POR)
        .map(realism::effective_rating)
        .unwrap_or(0.0)
}

fn planes(_origen: &str, idioma: &str) -> Vec<PlanOpcion> {
    let en = idioma == "en";
    let base: [(&str, &str, &str, &str, &str, &str, &str, &str); 5] = [
        (
            "equilibrado",
            "Equilibrado",
            "Balanced",
            "Sin cambios: mantiene el plan base.",
            "No changes: keeps the base plan.",
            "Sin efecto en el marcador esperado.",
            "No effect on expected goals.",
            "",
        ),
        (
            "presionar",
            "Presionar arriba",
            "Press high",
            "Achica espacios y busca el robo rápido.",
            "Squeezes space and looks for a quick turnover.",
            "Más goles a favor y algo más en contra.",
            "More goals for and slightly more against.",
            "",
        ),
        (
            "bloque_bajo",
            "Bloque bajo",
            "Low block",
            "Defiende cerca de su área y sale al contragolpe.",
            "Defends deep and breaks on the counter.",
            "Menos goles a favor y menos en contra.",
            "Fewer goals for and fewer against.",
            "",
        ),
        (
            "juego_directo",
            "Juego directo",
            "Direct play",
            "Busca la espalda de la defensa con envíos largos.",
            "Looks for the space behind the defence with long balls.",
            "Ataque algo más efectivo.",
            "Slightly more effective attack.",
            "",
        ),
        (
            "controlar",
            "Controlar el ritmo",
            "Control the tempo",
            "Posesión paciente para frenar al rival.",
            "Patient possession to slow the rival down.",
            "Reduce las ocasiones del rival.",
            "Reduces the rival's chances.",
            "",
        ),
    ];
    base.iter()
        .map(|p| PlanOpcion {
            id: p.0.to_string(),
            etiqueta: if en { p.2 } else { p.1 }.to_string(),
            descripcion: if en { p.4 } else { p.3 }.to_string(),
            efecto: if en { p.6 } else { p.5 }.to_string(),
        })
        .collect()
}

/// Construye el informe del próximo rival del equipo del usuario.
pub fn informe_rival(season: &Season) -> Option<InformeRival> {
    let partido = season.calendario.iter().find(|f| {
        f.jornada == season.jornada_actual
            && (f.local_id == season.equipo_usuario_id
                || f.visitante_id == season.equipo_usuario_id)
    })?;
    let en_casa = partido.local_id == season.equipo_usuario_id;
    let rival_id = if en_casa {
        partido.visitante_id.clone()
    } else {
        partido.local_id.clone()
    };
    let equipo = |id: &str| season.equipos.iter().find(|t| t.id == id);
    let propio = equipo(&season.equipo_usuario_id)?;
    let rival = equipo(&rival_id)?;
    let en = season.idioma == "en";

    let f_propia = team_strength_con_moral(propio, season.moral);
    let f_rival = team_strength_con_moral(rival, 70);
    let lineas = vec![
        LineaFuerza {
            nombre: if en { "Attack".into() } else { "Ataque".into() },
            propio: (f_propia.ataque * 10.0).round() / 10.0,
            rival: (f_rival.ataque * 10.0).round() / 10.0,
        },
        LineaFuerza {
            nombre: if en { "Midfield".into() } else { "Medio campo".into() },
            propio: (f_propia.medio * 10.0).round() / 10.0,
            rival: (f_rival.medio * 10.0).round() / 10.0,
        },
        LineaFuerza {
            nombre: if en { "Defence".to_string() } else { "Defensa".to_string() },
            propio: (f_propia.defensa * 10.0).round() / 10.0,
            rival: (f_rival.defensa * 10.0).round() / 10.0,
        },
        LineaFuerza {
            nombre: if en { "Goalkeeping".into() } else { "Portería".into() },
            propio: (porteria(propio) * 10.0).round() / 10.0,
            rival: (porteria(rival) * 10.0).round() / 10.0,
        },
    ];

    let once_rival = realism::choose_lineup(rival);
    let alineacion_probable: Vec<JugadorProbable> = once_rival
        .iter()
        .map(|j| JugadorProbable {
            nombre: j.nombre.clone(),
            posicion: posicion_texto(j.posicion, en),
            valoracion: j.valoracion_general,
            dorsal: j.dorsal,
        })
        .collect();

    // Puntos débiles del rival.
    let mut debilidades = Vec::new();
    let mut lineas_rival: Vec<(&str, &str, f64)> = vec![
        ("ataque", "Ataque", f_rival.ataque),
        ("medio", "Medio campo", f_rival.medio),
        ("defensa", "Defensa", f_rival.defensa),
    ];
    lineas_rival.sort_by(|a, b| a.2.partial_cmp(&b.2).unwrap_or(std::cmp::Ordering::Equal));
    let (_, nombre_debil, valor_debil) = lineas_rival[0];
    debilidades.push(Debilidad {
        titulo: if en {
            format!("Weakest line: {}", match nombre_debil {
                "Ataque" => "attack",
                "Medio campo" => "midfield",
                _ => "defence",
            })
        } else {
            format!("Su línea más débil: {}", nombre_debil.to_lowercase())
        },
        detalle: if en {
            format!("Rated {:.1}. Attack that zone and force mistakes.", valor_debil)
        } else {
            format!("Valoración {:.1}. Ataca esa zona y fuerza errores.", valor_debil)
        },
    });
    let cansados: Vec<String> = once_rival
        .iter()
        .filter(|j| j.cansancio >= 65)
        .map(|j| j.nombre.clone())
        .collect();
    if !cansados.is_empty() {
        debilidades.push(Debilidad {
            titulo: if en { "Tired legs".into() } else { "Llegan cansados".into() },
            detalle: if en {
                format!("High fatigue: {}. Push the pace in the second half.", cansados.join(", "))
            } else {
                format!("Cansancio alto: {}. Sube el ritmo en la segunda parte.", cansados.join(", "))
            },
        });
    }
    let bajas = rival
        .jugadores
        .iter()
        .filter(|j| j.lesion_jornadas_restantes > 0 || j.sancion_jornadas > 0)
        .count();
    if bajas > 0 {
        debilidades.push(Debilidad {
            titulo: if en { "Absences".into() } else { "Bajas".into() },
            detalle: if en {
                format!("{} players out through injury or suspension.", bajas)
            } else {
                format!("{} jugadores fuera por lesión o sanción.", bajas)
            },
        });
    }
    let forma_rival = forma_ultimos(season, &rival.id);
    let derrotas = forma_rival.iter().filter(|r| *r == "D").count();
    if derrotas >= 2 {
        debilidades.push(Debilidad {
            titulo: if en { "Poor run".into() } else { "Mala racha".into() },
            detalle: if en {
                format!("{} defeats in the last five matches.", derrotas)
            } else {
                format!("{} derrotas en los últimos cinco partidos.", derrotas)
            },
        });
    }
    if debilidades.is_empty() {
        debilidades.push(Debilidad {
            titulo: if en { "Balanced side".into() } else { "Equipo equilibrado".into() },
            detalle: if en {
                "No clear weakness: win the midfield battle and avoid set pieces.".into()
            } else {
                "Sin debilidades claras: gana el centro del campo y evita los balones parados.".into()
            },
        });
    }

    let plan_actual = if season.plan_jornada == Some(season.jornada_actual) {
        season
            .plan_partido
            .clone()
            .unwrap_or_else(|| "equilibrado".to_string())
    } else {
        "equilibrado".to_string()
    };

    Some(InformeRival {
        jornada: season.jornada_actual,
        rival_id: rival.id.clone(),
        rival_nombre: rival.nombre.clone(),
        rival_corto: rival.nombre_corto.clone(),
        color_rival: rival.color_principal.clone(),
        en_casa,
        lineas,
        forma_propia: forma_ultimos(season, &season.equipo_usuario_id),
        forma_rival,
        alineacion_probable,
        debilidades,
        plan_actual,
        planes: planes("partido", &season.idioma),
    })
}

/// Guarda el plan del próximo partido. Devuelve la temporada sin cambios si
/// el plan no es válido o no hay partido.
pub fn elegir_plan(season: &mut Season, plan: &str) -> Season {
    if !PLANES.contains(&plan) {
        return season.clone();
    }
    let hay_partido = season.calendario.iter().any(|f| {
        f.jornada == season.jornada_actual
            && (f.local_id == season.equipo_usuario_id
                || f.visitante_id == season.equipo_usuario_id)
    });
    if !hay_partido {
        return season.clone();
    }
    season.plan_partido = Some(plan.to_string());
    season.plan_jornada = Some(season.jornada_actual);
    season.clone()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::match_engine::{simulate_match, simulate_match_with_mods};
    use crate::season::{create_season, play_matchday};

    fn equipos() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(equipo_id: &str, seed: u32) -> Season {
        let mut s = create_season(equipos(), seed);
        s.equipo_usuario_id = equipo_id.to_string();
        s
    }

    #[test]
    fn informe_del_rival_coherente() {
        let mut s = temporada("rma", 1);
        play_matchday(&mut s); // ya hay forma y siguiente rival
        let informe = informe_rival(&s).expect("debe haber rival");
        assert_eq!(informe.jornada, s.jornada_actual);
        assert_eq!(informe.lineas.len(), 4);
        assert_eq!(informe.alineacion_probable.len(), 11);
        assert!(!informe.debilidades.is_empty());
        assert_eq!(informe.plan_actual, "equilibrado");
        assert_eq!(informe.planes.len(), PLANES.len());
        assert!(!informe.forma_rival.is_empty());
        assert_eq!(informe.forma_propia.len(), 1);
    }

    #[test]
    fn elegir_plan_valida_y_se_guarda_para_la_jornada() {
        let mut s = temporada("rma", 2);
        let jornada = s.jornada_actual;
        s = elegir_plan(&mut s, "presionar");
        assert_eq!(s.plan_partido.as_deref(), Some("presionar"));
        assert_eq!(s.plan_jornada, Some(jornada));
        assert_eq!(mods_usuario(&s, jornada), mods_plan("presionar"));
        // Otra jornada no hereda el plan.
        assert_eq!(mods_usuario(&s, jornada + 1), ModsEquipo::default());
        // Plan inexistente: no cambia nada.
        let antes = s.clone();
        let igual = elegir_plan(&mut s, "inventado");
        assert_eq!(igual.plan_partido, antes.plan_partido);
        assert_eq!(informe_rival(&s).unwrap().plan_actual, "presionar");
    }

    #[test]
    fn plan_bloque_bajo_reduce_goles_esperados_y_presionar_los_aumenta() {
        let local = equipos().into_iter().find(|t| t.id == "bar").unwrap();
        let visitante = equipos().into_iter().find(|t| t.id == "rma").unwrap();
        let base = simulate_match(&local, &visitante, 42);
        let bloque = simulate_match_with_mods(
            &local,
            &visitante,
            42,
            70,
            70,
            "es",
            mods_plan("bloque_bajo"),
            ModsEquipo::default(),
        );
        let presion = simulate_match_with_mods(
            &local,
            &visitante,
            42,
            70,
            70,
            "es",
            mods_plan("presionar"),
            ModsEquipo::default(),
        );
        assert!(bloque.goles_esperados_local < base.goles_esperados_local);
        assert!(bloque.goles_esperados_visitante < base.goles_esperados_visitante);
        assert!(presion.goles_esperados_local > base.goles_esperados_local);
        assert!(presion.goles_esperados_visitante > base.goles_esperados_visitante);
    }

    #[test]
    fn ingles_en_el_informe() {
        let mut s = temporada("bar", 3);
        s.idioma = "en".to_string();
        let informe = informe_rival(&s).unwrap();
        assert_eq!(informe.lineas[0].nombre, "Attack");
        assert_eq!(informe.planes[0].etiqueta, "Balanced");
        assert!(informe.debilidades[0].titulo.contains("Weakest") || informe.debilidades[0].titulo.contains("Tired") || informe.debilidades[0].titulo.contains("Absences") || informe.debilidades[0].titulo.contains("Poor") || informe.debilidades[0].titulo.contains("Balanced"));
    }

    #[test]
    fn sin_partido_pendiente_no_hay_informe() {
        let mut s = temporada("rma", 4);
        s.jornada_actual = 39;
        assert!(informe_rival(&s).is_none());
        let antes = s.clone();
        let igual = elegir_plan(&mut s, "presionar");
        assert_eq!(igual.plan_partido, antes.plan_partido);
    }
}
