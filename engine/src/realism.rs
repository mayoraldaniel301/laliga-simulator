use crate::match_engine::MatchResult;
use crate::models::{Player, Position, Team};
use serde::{Deserialize, Serialize};

/// Estado físico de un jugador en un momento dado.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerCondition {
    pub jugador_id: String,
    pub forma: u32,
    pub cansancio: u32,
    pub lesion_jornadas_restantes: u32,
    pub lesionado: bool,
}

/// Jugador lesionado de un equipo, con las jornadas que le quedan.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InjuryInfo {
    pub jugador: Player,
    pub jornadas_restantes: u32,
}

/// Formación base: 1 portero, 4 defensas, 3 medios y 3 delanteros.
const FORMACION_4_3_3: [(Position, usize); 4] = [
    (Position::POR, 1),
    (Position::DEF, 4),
    (Position::MED, 3),
    (Position::DEL, 3),
];
/// Penalización al jugar fuera de posición.
const PENALIZACION_FUERA_DE_POSICION: f64 = 0.85;
/// Un titular muy cansado rota si el suplente dista como mucho esto en valoración.
const UMBRAL_ROTACION_CANSANCIO: u32 = 70;
const MAX_DIFERENCIA_ROTACION: u32 = 4;

/// La forma mueve la valoración efectiva entre este −5 % y este +5 %.
const FACTOR_FORMA_MINIMO: f64 = 0.95;
const FACTOR_FORMA_MAXIMO: f64 = 1.05;
/// El cansancio puede llegar a quitar este % de valoración efectiva.
const REDUCCION_MAXIMA_CANSANCIO: f64 = 0.10;

/// Cambios de forma tras un partido.
const FORMA_POR_JUGAR: i32 = 2;
const FORMA_POR_VICTORIA: i32 = 4;
const FORMA_POR_DERROTA: i32 = -4;
const FORMA_POR_GOL: i32 = 5;
const FORMA_POR_DESCANSO: i32 = -2;
/// Cansancio que suma un titular y que resta un partido de descanso.
const CANSANCIO_POR_PARTIDO: u32 = 14;
const DESCANSO_CANSANCIO: u32 = 20;

/// Riesgo de lesión por partido de un titular.
const RIESGO_LESION_BASE: f64 = 0.015;
const RIESGO_POR_CANSANCIO: f64 = 0.01;
const EDAD_EXTRA_RIESGO: u32 = 30;
const RIESGO_POR_ANIO_DE_MAS: f64 = 0.0025;
const RIESGO_LESION_MAXIMO: f64 = 0.08;
/// Reparto de tipos de lesión y duraciones en jornadas.
const PROB_LESION_LEVE: f64 = 0.50;
const PROB_LESION_MEDIA_HASTA: f64 = 0.85;
const DURACION_LEVE_MIN: u32 = 1;
const DURACION_LEVE_RANGO: u64 = 2;
const DURACION_MEDIA_MIN: u32 = 3;
const DURACION_MEDIA_RANGO: u64 = 4;
const DURACION_GRAVE_MIN: u32 = 7;
const DURACION_GRAVE_RANGO: u64 = 9;

/// Progresión a mitad y final de temporada.
const PROGRESION_MAX_PUNTOS: u64 = 3; // 0, 1 o 2 puntos
const EDAD_JOVEN_PROGRESION: u32 = 23;
const EDAD_VETERANO_PROGRESION: u32 = 32;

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

fn fraccion_determinista(seed: u32, clave: &str) -> f64 {
    (hash_u64(seed, clave) >> 11) as f64 / (1u64 << 53) as f64
}

fn entero_determinista(seed: u32, clave: &str, rango: u64) -> u64 {
    hash_u64(seed, clave) % rango
}

fn redondear_1_decimal(valor: f64) -> f64 {
    (valor * 10.0).round() / 10.0
}

/// Factor de rendimiento por forma y cansancio, entre 0,855 y 1,05.
pub fn factor_rendimiento(jugador: &Player) -> f64 {
    let forma = jugador.forma.min(100) as f64 / 100.0;
    let factor_forma =
        FACTOR_FORMA_MINIMO + forma * (FACTOR_FORMA_MAXIMO - FACTOR_FORMA_MINIMO);
    let factor_cansancio =
        1.0 - REDUCCION_MAXIMA_CANSANCIO * (jugador.cansancio.min(100) as f64 / 100.0);
    factor_forma * factor_cansancio
}

/// Valoración efectiva: la general ajustada por forma y cansancio (1-99).
pub fn effective_rating(jugador: &Player) -> f64 {
    (jugador.valoracion_general as f64 * factor_rendimiento(jugador)).clamp(1.0, 99.0)
}

fn escalar_jugador(jugador: &Player, factor: f64, posicion: Position) -> Player {
    let mut copia = jugador.clone();
    copia.posicion = posicion;
    let escalar = |valor: u32| (valor as f64 * factor).round().clamp(1.0, 99.0) as u32;
    copia.valoracion_general = escalar(copia.valoracion_general);
    copia.ritmo = escalar(copia.ritmo);
    copia.tiro = escalar(copia.tiro);
    copia.pase = escalar(copia.pase);
    copia.regate = escalar(copia.regate);
    copia.defensa = escalar(copia.defensa);
    copia.fisico = escalar(copia.fisico);
    copia
}

/// Elige la alineación automática: mejor 4-3-3 sin lesionados.
///
/// Los titulares salen por valoración. Un titular con cansancio alto
/// (≥70) rota solo si el mejor suplente de su posición dista como máximo
/// 4 puntos de valoración. Si falta alguien de una posición, lo cubre el
/// mejor jugador disponible de otra posición con un 15 % menos.
pub fn choose_lineup(team: &Team) -> Vec<Player> {
    let disponibles: Vec<usize> = team
        .jugadores
        .iter()
        .enumerate()
        .filter(|(_, j)| j.lesion_jornadas_restantes == 0 && j.sancion_jornadas == 0)
        .map(|(i, _)| i)
        .collect();

    let mut elegidos: Vec<Player> = Vec::new();
    let mut usados: Vec<usize> = Vec::new();
    let formacion = crate::models::formacion_titulares(&team.formacion);

    for (posicion, cantidad) in formacion {
        let mut candidatos: Vec<usize> = disponibles
            .iter()
            .copied()
            .filter(|&i| team.jugadores[i].posicion == posicion)
            .collect();
        candidatos.sort_by_key(|&i| std::cmp::Reverse(team.jugadores[i].valoracion_general));

        let mut titulares: Vec<usize> = candidatos.iter().copied().take(cantidad).collect();
        let mut suplentes: Vec<usize> = candidatos.iter().copied().skip(cantidad).collect();

        // Rotación: del más cansado al menos cansado.
        let mut orden_rotacion = titulares.clone();
        orden_rotacion.sort_by_key(|&i| std::cmp::Reverse(team.jugadores[i].cansancio));
        for titular_idx in orden_rotacion {
            if team.jugadores[titular_idx].cansancio < UMBRAL_ROTACION_CANSANCIO
                || suplentes.is_empty()
            {
                continue;
            }
            let suplente_idx = suplentes[0];
            let diferencia = team.jugadores[titular_idx]
                .valoracion_general
                .saturating_sub(team.jugadores[suplente_idx].valoracion_general);
            if diferencia <= MAX_DIFERENCIA_ROTACION {
                if let Some(posicion_titular) =
                    titulares.iter().position(|&i| i == titular_idx)
                {
                    titulares[posicion_titular] = suplente_idx;
                }
                suplentes.remove(0);
            }
        }

        for idx in titulares {
            usados.push(idx);
            elegidos.push(team.jugadores[idx].clone());
        }
    }

    // Huecos por lesiones: el mejor disponible de otra posición, penalizado.
    for (posicion, cantidad) in formacion {
        let cubiertos = elegidos.iter().filter(|j| j.posicion == posicion).count();
        for _ in cubiertos..cantidad {
            let mut candidatos: Vec<usize> = disponibles
                .iter()
                .copied()
                .filter(|i| !usados.contains(i))
                .collect();
            if candidatos.is_empty() {
                break;
            }
            candidatos.sort_by_key(|&i| std::cmp::Reverse(team.jugadores[i].valoracion_general));
            let elegido = candidatos[0];
            usados.push(elegido);
            elegidos.push(escalar_jugador(
                &team.jugadores[elegido],
                PENALIZACION_FUERA_DE_POSICION,
                posicion,
            ));
        }
    }

    elegidos
}

fn probabilidad_lesion(jugador: &Player) -> f64 {
    let exceso_edad = jugador.edad.saturating_sub(EDAD_EXTRA_RIESGO) as f64;
    (RIESGO_LESION_BASE
        + (jugador.cansancio.min(100) as f64 / 100.0) * RIESGO_POR_CANSANCIO
        + exceso_edad * RIESGO_POR_ANIO_DE_MAS)
        .min(RIESGO_LESION_MAXIMO)
}

fn duracion_lesion(seed: u32, jugador_id: &str) -> u32 {
    let tipo = fraccion_determinista(seed, &format!("tipo-lesion:{jugador_id}"));
    let (minima, rango) = if tipo < PROB_LESION_LEVE {
        (DURACION_LEVE_MIN, DURACION_LEVE_RANGO)
    } else if tipo < PROB_LESION_MEDIA_HASTA {
        (DURACION_MEDIA_MIN, DURACION_MEDIA_RANGO)
    } else {
        (DURACION_GRAVE_MIN, DURACION_GRAVE_RANGO)
    };
    minima + entero_determinista(seed, &format!("duracion:{jugador_id}"), rango) as u32
}

/// Ajusta forma y cansancio de un equipo tras un partido y tira las
/// lesiones de sus titulares. Devuelve los ids de lesionados nuevos.
pub fn apply_match_updates(
    equipo: &mut Team,
    resultado: &MatchResult,
    es_local: bool,
    seed: u32,
) -> Vec<String> {
    let (goles_favor, goles_contra) = if es_local {
        (
            resultado.goles_local,
            resultado.goles_visitante,
        )
    } else {
        (
            resultado.goles_visitante,
            resultado.goles_local,
        )
    };
    let ajuste_resultado = if goles_favor > goles_contra {
        FORMA_POR_VICTORIA
    } else if goles_favor < goles_contra {
        FORMA_POR_DERROTA
    } else {
        0
    };

    let alineacion: Vec<&str> = resultado
        .jugadores
        .iter()
        .map(|id| id.as_str())
        .collect();
    let goleadores: Vec<&str> = resultado
        .eventos
        .iter()
        .filter(|e| e.equipo == equipo.nombre)
        .map(|e| e.jugador.as_str())
        .collect();

    for jugador in equipo.jugadores.iter_mut() {
        if alineacion.contains(&jugador.id.as_str()) {
            let mut ajuste = FORMA_POR_JUGAR + ajuste_resultado;
            if goleadores.contains(&jugador.nombre.as_str()) {
                ajuste += FORMA_POR_GOL;
            }
            jugador.forma = (jugador.forma as i32 + ajuste).clamp(0, 100) as u32;
            jugador.cansancio =
                (jugador.cansancio + CANSANCIO_POR_PARTIDO).min(100);
        } else {
            jugador.forma = (jugador.forma as i32 + FORMA_POR_DESCANSO).clamp(0, 100) as u32;
            jugador.cansancio = jugador.cansancio.saturating_sub(DESCANSO_CANSANCIO);
        }
    }

    let mut nuevos_lesionados = Vec::new();
    for jugador in equipo.jugadores.iter_mut() {
        if !alineacion.contains(&jugador.id.as_str()) {
            continue;
        }
        let tirada = fraccion_determinista(seed, &format!("lesion:{}", jugador.id));
        if tirada < probabilidad_lesion(jugador) {
            jugador.lesion_jornadas_restantes = duracion_lesion(seed, &jugador.id);
            nuevos_lesionados.push(jugador.id.clone());
        }
    }
    nuevos_lesionados
}

/// Aplica la progresión de valoración de una jornada (19 o 38) a todos los
/// equipos: los jóvenes pueden subir 0-2 puntos y los veteranos bajar 0-2,
/// según la semilla. El valor de mercado se ajusta en proporción.
pub fn aplicar_progresion(equipos: &mut [Team], semilla: u32, jornada: u32) {
    for equipo in equipos.iter_mut() {
        for jugador in equipo.jugadores.iter_mut() {
            let antes = jugador.valoracion_general as i32;
            let clave = format!("progresion:{jornada}:{}", jugador.id);
            let delta = if jugador.edad < EDAD_JOVEN_PROGRESION {
                entero_determinista(semilla, &clave, PROGRESION_MAX_PUNTOS) as i32
            } else if jugador.edad >= EDAD_VETERANO_PROGRESION {
                -(entero_determinista(semilla, &clave, PROGRESION_MAX_PUNTOS) as i32)
            } else {
                0
            };
            if delta == 0 || antes == 0 {
                continue;
            }
            let despues = (antes + delta).clamp(1, 99);
            if despues != antes {
                jugador.valor_mercado =
                    redondear_1_decimal(jugador.valor_mercado * despues as f64 / antes as f64);
                jugador.valoracion_general = despues as u32;
            }
        }
    }
}

/// Forma, cansancio y lesión de un jugador concreto.
pub fn condicion_jugador(season: &crate::season::Season, jugador_id: &str) -> Option<PlayerCondition> {
    for equipo in &season.equipos {
        if let Some(jugador) = equipo.jugadores.iter().find(|j| j.id == jugador_id) {
            return Some(PlayerCondition {
                jugador_id: jugador.id.clone(),
                forma: jugador.forma,
                cansancio: jugador.cansancio,
                lesion_jornadas_restantes: jugador.lesion_jornadas_restantes,
                lesionado: jugador.lesion_jornadas_restantes > 0,
            });
        }
    }
    None
}

/// Lesionados de un equipo, de más jornadas restantes a menos.
pub fn lesiones_de_equipo(
    season: &crate::season::Season,
    equipo_id: &str,
) -> Vec<InjuryInfo> {
    let Some(equipo) = season.equipos.iter().find(|t| t.id == equipo_id) else {
        return Vec::new();
    };
    let mut lesionados: Vec<InjuryInfo> = equipo
        .jugadores
        .iter()
        .filter(|j| j.lesion_jornadas_restantes > 0)
        .map(|j| InjuryInfo {
            jugador: j.clone(),
            jornadas_restantes: j.lesion_jornadas_restantes,
        })
        .collect();
    lesionados.sort_by(|a, b| {
        b.jornadas_restantes
            .cmp(&a.jornadas_restantes)
            .then_with(|| a.jugador.nombre.cmp(&b.jugador.nombre))
    });
    lesionados
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::match_engine::{GoalEvent, MatchResult};
    use crate::season::{calculate_standings, create_season, play_matchday, play_to_end};

    fn jugador(
        id: &str,
        posicion: Position,
        valoracion: u32,
        cansancio: u32,
        lesion: u32,
    ) -> Player {
        Player {
            id: id.to_string(),
            nombre: id.to_string(),
            posicion,
            edad: 25,
            valoracion_general: valoracion,
            ritmo: valoracion,
            tiro: valoracion,
            pase: valoracion,
            regate: valoracion,
            defensa: valoracion,
            fisico: valoracion,
            valor_mercado: 10.0,
            salario_anual: 2.0,
            anos_contrato_restantes: 3,
            forma: 70,
            cansancio,
            lesion_jornadas_restantes: lesion,
            nacionalidad: String::new(),
            dorsal: 0,
            ficticio: false,
            clausula_rescision: 0.0,
            sancion_jornadas: 0,
            amarillas_temporada: 0,
            valor_historial: Vec::new(),
        }
    }

    fn equipo_con(id: &str, jugadores: Vec<Player>) -> Team {
        Team {
            id: id.to_string(),
            nombre: id.to_string(),
            nombre_corto: id.to_string(),
            color_principal: "#000000".to_string(),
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
            presupuesto_fichajes: 100.0,
            tope_salarial: 1_000.0,
            nivel_general: 80,
            jugadores,            formacion: "4-3-3".to_string(),            estilo: "equilibrado".to_string(),
        }
    }

    fn equipo_completo(id: &str, nivel: u32) -> Team {
        let mut jugadores = Vec::new();
        for (posicion, cantidad) in [
            (Position::POR, 2),
            (Position::DEF, 7),
            (Position::MED, 7),
            (Position::DEL, 6),
        ] {
            for i in 0..cantidad {
                jugadores.push(jugador(
                    &format!("{id}-{posicion:?}-{i}"),
                    posicion,
                    nivel,
                    0,
                    0,
                ));
            }
        }
        equipo_con(id, jugadores)
    }

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    #[test]
    fn el_lesionado_nunca_sale_en_la_alineacion() {
        let mut equipo = equipo_completo("eq", 85);
        equipo.jugadores[0].lesion_jornadas_restantes = 3;
        equipo.jugadores[2].lesion_jornadas_restantes = 2;

        let once = choose_lineup(&equipo);
        assert_eq!(once.len(), 11);
        assert!(once.iter().all(|j| j.lesion_jornadas_restantes == 0));
        assert!(!once.iter().any(|j| j.id == equipo.jugadores[0].id));
        assert!(!once.iter().any(|j| j.id == equipo.jugadores[2].id));
    }

    #[test]
    fn el_sancionado_no_sale_en_la_alineacion() {
        let mut equipo = equipo_completo("eq", 85);
        equipo.jugadores[1].sancion_jornadas = 2;
        let once = choose_lineup(&equipo);
        assert!(!once.iter().any(|j| j.id == equipo.jugadores[1].id));
        assert_eq!(once.len(), 11);
    }

    #[test]
    fn la_lesion_baja_una_jornada_por_cada_jornada_simulada() {
        let mut season = create_season(equipos_reales(), 11);
        season.equipos[0].jugadores[0].lesion_jornadas_restantes = 2;

        play_matchday(&mut season);
        assert_eq!(season.equipos[0].jugadores[0].lesion_jornadas_restantes, 1);

        play_matchday(&mut season);
        assert_eq!(season.equipos[0].jugadores[0].lesion_jornadas_restantes, 0);
    }

    #[test]
    fn el_cansancio_sube_al_jugar_y_baja_al_descansar() {
        let mut equipo = equipo_completo("eq", 80);
        let once = choose_lineup(&equipo);
        let ids_once: Vec<String> = once.iter().map(|j| j.id.clone()).collect();
        let id_titular = once[0].id.clone();
        let id_goleador = once[1].id.clone();
        let id_suplente = equipo
            .jugadores
            .iter()
            .find(|j| !ids_once.contains(&j.id))
            .expect("hay suplentes")
            .id
            .clone();

        for jugador in equipo.jugadores.iter_mut() {
            if jugador.id == id_titular || jugador.id == id_goleador {
                jugador.cansancio = 20;
            }
            if jugador.id == id_suplente {
                jugador.cansancio = 50;
            }
        }

        let resultado = MatchResult {
            goles_local: 2,
            goles_visitante: 0,
            goles_esperados_local: 1.8,
            goles_esperados_visitante: 0.9,
            eventos: vec![GoalEvent {
                minuto: 10,
                equipo: equipo.nombre.clone(),
                jugador: id_goleador.clone(),
                asistente: String::new(),
            }],
            jugadores: ids_once,
            narracion: Vec::new(),
            lesiones: Vec::new(),
            tarjetas_local: 0,
            tarjetas_visitante: 0,
            rojas_local: 0,
            rojas_visitante: 0,
            penaltis_local: 0,
            penaltis_visitante: 0,
            corners_local: 0,
            corners_visitante: 0,
            posesion_local: 50,
        };

        apply_match_updates(&mut equipo, &resultado, true, 123);

        let titular = equipo.jugadores.iter().find(|j| j.id == id_titular).unwrap();
        let goleador = equipo.jugadores.iter().find(|j| j.id == id_goleador).unwrap();
        let suplente = equipo.jugadores.iter().find(|j| j.id == id_suplente).unwrap();
        assert_eq!(titular.cansancio, 34);
        assert_eq!(titular.forma, 76); // 70 + 2 por jugar + 4 por ganar
        assert_eq!(goleador.forma, 81); // + 5 por marcar
        assert_eq!(suplente.cansancio, 30);
        assert_eq!(suplente.forma, 68);
    }

    fn equipo_para_rotacion(valor_suplente: u32) -> Team {
        let mut equipo = equipo_completo("eq", 80);
        let mut defensas = equipo
            .jugadores
            .iter_mut()
            .filter(|j| j.posicion == Position::DEF);
        for _ in 0..4 {
            let titular = defensas.next().expect("hay defensas");
            titular.valoracion_general = 85;
            titular.cansancio = 90;
        }
        let suplente = defensas.next().expect("hay un quinto defensa");
        suplente.valoracion_general = valor_suplente;
        suplente.cansancio = 0;
        equipo
    }

    #[test]
    fn rota_al_cansado_solo_si_el_suplente_es_parecido() {
        let equipo = equipo_para_rotacion(82);
        let once = choose_lineup(&equipo);
        assert!(once.iter().any(|j| j.id == "eq-DEF-4"));
        assert_eq!(once.iter().filter(|j| j.posicion == Position::DEF).count(), 4);

        let equipo = equipo_para_rotacion(78);
        let once = choose_lineup(&equipo);
        assert!(!once.iter().any(|j| j.id == "eq-DEF-4"));
    }

    #[test]
    fn la_progresion_sube_a_los_jovenes_y_baja_a_los_veteranos() {
        let mut joven = jugador("joven", Position::DEL, 75, 0, 0);
        joven.edad = 20;
        let mut veterano = jugador("veterano", Position::DEL, 75, 0, 0);
        veterano.edad = 35;
        let mut equipo = equipo_con("eq", vec![joven, veterano]);

        // Con una plantilla grande, al menos algunos deben moverse en su dirección.
        let mut muchos = Vec::new();
        for i in 0..30 {
            let mut j = jugador(&format!("joven-{i}"), Position::MED, 75, 0, 0);
            j.edad = 20;
            muchos.push(j);
            let mut v = jugador(&format!("veterano-{i}"), Position::MED, 75, 0, 0);
            v.edad = 35;
            muchos.push(v);
        }
        let mut equipo_grande = equipo_con("grande", muchos);
        aplicar_progresion(
            std::slice::from_mut(&mut equipo_grande),
            7,
            19,
        );
        assert!(equipo_grande
            .jugadores
            .iter()
            .filter(|j| j.edad < 23)
            .any(|j| j.valoracion_general > 75));
        assert!(equipo_grande
            .jugadores
            .iter()
            .filter(|j| j.edad >= 32)
            .any(|j| j.valoracion_general < 75));

        aplicar_progresion(std::slice::from_mut(&mut equipo), 7, 19);
        let _ = equipo;
    }

    #[test]
    fn en_200_temporadas_hay_entre_6_y_14_lesiones_por_equipo_y_el_fuerte_queda_arriba() {
        let equipos = equipos_reales();
        let id_fuerte = equipos
            .iter()
            .max_by_key(|t| t.nivel_general)
            .expect("hay equipos")
            .id
            .clone();

        let (mut total_lesiones, mut suma_fuerte) = (0usize, 0u32);
        for seed in 0..200 {
            let mut season = create_season(equipos.clone(), seed);
            play_to_end(&mut season);
            total_lesiones += season
                .resultados
                .iter()
                .map(|r| r.resultado.lesiones.len())
                .sum::<usize>();
            suma_fuerte += calculate_standings(&season)
                .iter()
                .find(|r| r.equipo_id == id_fuerte)
                .expect("el fuerte está en la tabla")
                .posicion;
        }

        let media_lesiones = total_lesiones as f64 / 200.0 / 20.0;
        let media_fuerte = suma_fuerte as f64 / 200.0;
        assert!(
            (6.0..=14.0).contains(&media_lesiones),
            "lesiones por equipo y año: {media_lesiones}"
        );
        assert!(media_fuerte <= 5.0, "posición media del fuerte: {media_fuerte}");
    }
}
