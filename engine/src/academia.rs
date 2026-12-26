// Cantera y cesiones: jóvenes promesas que suben al primer equipo y
// jugadores cedidos que vuelven al terminar la temporada.
use crate::game::{hash_u64, redondear_1};
use crate::market::precio_jugador;
use crate::models::{Player, Position, Team, FORMA_INICIAL};
use crate::season::Season;
use serde::{Deserialize, Serialize};

/// Jugador de la cantera con su potencial estimado (0-99).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CanteraJugador {
    pub jugador: Player,
    pub potencial: u32,
}

/// Cesión de un jugador a otro equipo hasta el final de la temporada.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Cesion {
    pub jugador: Player,
    pub equipo_destino_id: String,
    pub equipo_destino_nombre: String,
    pub jornada_inicio: u32,
    pub tarifa: f64,
}

/// Candidato encontrado por un ojeador.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CandidatoOjeo {
    pub jugador: Player,
    pub potencial: u32,
    pub coste: f64,
}

/// Informe de un ojeador: filtros, coste, porcentaje de acierto y candidatos.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InformeOjeo {
    pub id: String,
    pub posicion: Position,
    pub edad_maxima: u32,
    pub coste: f64,
    pub acierto_pct: u32,
    pub candidatos: Vec<CandidatoOjeo>,
}

/// Resultado de una operación de cantera o cesión.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResultadoAcademia {
    pub ok: bool,
    pub error: Option<String>,
    pub season: Option<Season>,
}

fn error(mensaje: impl Into<String>) -> ResultadoAcademia {
    ResultadoAcademia {
        ok: false,
        error: Some(mensaje.into()),
        season: None,
    }
}

fn entero(seed: u32, clave: &str, rango: u64) -> u64 {
    if rango == 0 {
        return 0;
    }
    hash_u64(seed, clave) % rango
}

const NOMBRES_PILA: [&str; 16] = [
    "Álex", "Bruno", "Diego", "Enzo", "Hugo", "Iker", "Lucas", "Mateo", "Nico", "Pablo",
    "Raúl", "Sergio", "Teo", "Unai", "Víctor", "Yago",
];
const APELLIDOS: [&str; 16] = [
    "Bello", "Cano", "Duarte", "Ferrán", "Gómez", "Herrera", "Iglesias", "Lozano", "Mora",
    "Nieto", "Ortega", "Paz", "Quintero", "Rey", "Sanz", "Vega",
];
const POSICIONES_CANTERA: [Position; 4] = [
    Position::MED,
    Position::DEL,
    Position::DEF,
    Position::POR,
];
/// Número de jugadores que genera la cantera cada temporada.
pub const TAMANO_CANTERA: usize = 4;
/// La plantilla no puede bajar de este número al ceder.
const MINIMO_PLANTILLA_CESION: usize = 18;
/// Máximo de jugadores en la plantilla del usuario.
const MAXIMO_PLANTILLA: usize = 25;

fn atributos(posicion: Position, valoracion: u32, seed: u32, clave: &str) -> (u32, u32, u32, u32, u32, u32) {
    let jitter = |campo: &str| entero(seed, &format!("{clave}:{campo}"), 5) as i32 - 2;
    let ajuste = |valor: i32, campo: &str| (valor + jitter(campo)).clamp(1, 99) as u32;
    let v = valoracion as i32;
    match posicion {
        Position::POR => (ajuste(v - 45, "ritmo"), 15, ajuste(v - 5, "pase"), ajuste(v - 35, "regate"), ajuste(v + 2, "defensa"), ajuste(v + 1, "fisico")),
        Position::DEF => (ajuste(v - 4, "ritmo"), ajuste(v - 25, "tiro"), ajuste(v - 3, "pase"), ajuste(v - 12, "regate"), ajuste(v + 3, "defensa"), ajuste(v + 1, "fisico")),
        Position::MED => (ajuste(v - 3, "ritmo"), ajuste(v - 10, "tiro"), ajuste(v + 3, "pase"), ajuste(v, "regate"), ajuste(v - 6, "defensa"), ajuste(v - 4, "fisico")),
        Position::DEL => (ajuste(v + 3, "ritmo"), ajuste(v + 3, "tiro"), ajuste(v - 5, "pase"), ajuste(v + 2, "regate"), ajuste(v - 25, "defensa"), ajuste(v - 2, "fisico")),
    }
}

fn nombre_cantera(seed: u32, clave: &str, usados: &[String]) -> String {
    let mut intento = 0u32;
    loop {
        let h = hash_u64(seed, &format!("{clave}:nombre:{intento}"));
        let candidato = format!(
            "{} {}",
            NOMBRES_PILA[(h % NOMBRES_PILA.len() as u64) as usize],
            APELLIDOS[((h / NOMBRES_PILA.len() as u64) % APELLIDOS.len() as u64) as usize]
        );
        if !usados.contains(&candidato) {
            return candidato;
        }
        intento += 1;
    }
}

/// Genera una hornada de jóvenes promesas para un equipo.
pub fn generar_cantera(equipo_id: &str, nivel: u32, seed: u32, temporada: u32) -> Vec<CanteraJugador> {
    let mut cantera = Vec::with_capacity(TAMANO_CANTERA);
    let mut nombres: Vec<String> = Vec::new();
    for (i, posicion) in POSICIONES_CANTERA.iter().enumerate() {
        let clave = format!("cantera:{equipo_id}:{temporada}:{i}");
        let edad = 16 + entero(seed, &format!("{clave}:edad"), 4) as u32;
        // Los jóvenes salen algo por debajo del nivel del primer equipo.
        let base = (nivel as i32 - 14).clamp(46, 62);
        let valoracion = (base + entero(seed, &format!("{clave}:val"), 9) as i32 - 4).clamp(40, 70) as u32;
        let potencial = (valoracion + 8 + entero(seed, &format!("{clave}:pot"), 22) as u32).min(94);
        let nombre = nombre_cantera(seed, &clave, &nombres);
        nombres.push(nombre.clone());
        let (ritmo, tiro, pase, regate, defensa, fisico) = atributos(*posicion, valoracion, seed, &clave);
        let exceso = valoracion.saturating_sub(50) as f64;
        let jugador = Player {
            id: format!("{equipo_id}-youth-{temporada}-{i}"),
            nombre,
            posicion: *posicion,
            edad,
            valoracion_general: valoracion,
            ritmo,
            tiro,
            pase,
            regate,
            defensa,
            fisico,
            valor_mercado: redondear_1(((exceso * exceso) / 20.0).max(0.3)),
            salario_anual: redondear_1(0.3 + exceso * 0.04),
            anos_contrato_restantes: 3,
            forma: FORMA_INICIAL,
            cansancio: 0,
            lesion_jornadas_restantes: 0,
        };
        cantera.push(CanteraJugador { jugador, potencial });
    }
    cantera
}

/// Si la cantera está vacía, genera una hornada nueva para el equipo del usuario.
pub fn asegurar_cantera(season: &mut Season) {
    if !season.cantera.is_empty() {
        return;
    }
    let Some(equipo) = season
        .equipos
        .iter()
        .find(|t| t.id == season.equipo_usuario_id)
    else {
        return;
    };
    season.cantera = generar_cantera(
        &equipo.id,
        equipo.nivel_general,
        season.semilla_base,
        season.temporada_numero,
    );
}

fn equipo_usuario_pos(season: &Season) -> Option<usize> {
    season
        .equipos
        .iter()
        .position(|t| t.id == season.equipo_usuario_id)
}

/// Sube a un canterano al primer equipo.
pub fn promote_youth(season: &mut Season, youth_id: &str) -> ResultadoAcademia {
    asegurar_cantera(season);
    let Some(indice) = season.cantera.iter().position(|c| c.jugador.id == youth_id) else {
        return error("Ese canterano ya no está en la cantera.");
    };
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return error("No se encuentra el equipo del usuario.");
    };
    if season.equipos[equipo_idx].jugadores.len() >= MAXIMO_PLANTILLA {
        return error("La plantilla está llena (máximo 25 jugadores).");
    }
    let mut canterano = season.cantera.remove(indice);
    canterano.jugador.anos_contrato_restantes = 3;
    canterano.jugador.valor_mercado = precio_jugador(&canterano.jugador);
    let nombre = canterano.jugador.nombre.clone();
    season.equipos[equipo_idx].jugadores.push(canterano.jugador);
    crate::offseason::recalcular_nivel_publico(&mut season.equipos[equipo_idx]);
    season.noticias.insert(
        0,
        crate::game::Noticia {
            id: format!("cantera-{youth_id}"),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: "Un canterano sube al primer equipo".to_string(),
            texto: format!("{nombre} firma su primer contrato con el primer equipo."),
        },
    );
    ResultadoAcademia {
        ok: true,
        error: None,
        season: Some(season.clone()),
    }
}

/// Cede a un jugador a otro equipo hasta el final de la temporada.
/// Libera su salario y deja una tarifa en el presupuesto.
pub fn loan_player(season: &mut Season, player_id: &str) -> ResultadoAcademia {
    asegurar_cantera(season);
    let Some(equipo_idx) = equipo_usuario_pos(season) else {
        return error("No se encuentra el equipo del usuario.");
    };
    let Some(jugador_idx) = season.equipos[equipo_idx]
        .jugadores
        .iter()
        .position(|j| j.id == player_id)
    else {
        return error("Ese jugador no está en tu plantilla.");
    };
    if season.equipos[equipo_idx].jugadores.len() <= MINIMO_PLANTILLA_CESION {
        return error("No puedes ceder más jugadores: la plantilla quedaría muy corta.");
    }
    if season.cesiones.iter().any(|c| c.jugador.id == player_id) {
        return error("Ese jugador ya está cedido.");
    }
    let destinos: Vec<(String, String)> = season
        .equipos
        .iter()
        .filter(|t| t.id != season.equipo_usuario_id)
        .map(|t| (t.id.clone(), t.nombre.clone()))
        .collect();
    if destinos.is_empty() {
        return error("No hay equipos disponibles para la cesión.");
    }
    let indice = (hash_u64(
        season.semilla_base ^ season.jornada_actual.wrapping_mul(97),
        &format!("cesion:{player_id}"),
    ) as usize)
        % destinos.len();
    let (destino_id, destino_nombre) = destinos[indice].clone();
    let jugador = season.equipos[equipo_idx].jugadores.remove(jugador_idx);
    let tarifa = redondear_1((jugador.valor_mercado * 0.05).max(0.2));
    season.equipos[equipo_idx].presupuesto_fichajes =
        redondear_1(season.equipos[equipo_idx].presupuesto_fichajes + tarifa);
    if season.capitan == jugador.id {
        season.capitan.clear();
    }
    let nombre = jugador.nombre.clone();
    season.cesiones.push(Cesion {
        jugador,
        equipo_destino_id: destino_id,
        equipo_destino_nombre: destino_nombre.clone(),
        jornada_inicio: season.jornada_actual,
        tarifa,
    });
    crate::offseason::recalcular_nivel_publico(&mut season.equipos[equipo_idx]);
    season.noticias.insert(
        0,
        crate::game::Noticia {
            id: format!("cesion-{player_id}"),
            jornada: season.jornada_actual.saturating_sub(1),
            titulo: "Cesión acordada".to_string(),
            texto: format!(
                "{nombre} se marcha cedido a {destino_nombre} hasta final de temporada. Tarifa: {tarifa} M€."
            ),
        },
    );
    ResultadoAcademia {
        ok: true,
        error: None,
        season: Some(season.clone()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::{create_season, play_to_end};

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada(seed: u32) -> Season {
        let mut season = create_season(equipos_reales(), seed);
        season.equipo_usuario_id = "gir".to_string();
        asegurar_cantera(&mut season);
        season
    }

    #[test]
    fn informe_ojeo_se_serializa_en_camel_case() {
        let informe = InformeOjeo {
            id: "o1".into(),
            posicion: Position::DEL,
            edad_maxima: 21,
            coste: 2.0,
            acierto_pct: 70,
            candidatos: Vec::new(),
        };
        let json = serde_json::to_string(&informe).unwrap();
        assert!(json.contains("\"aciertoPct\":70"));
        assert!(json.contains("\"edadMaxima\":21"));
    }

    #[test]
    fn cantera_genera_cuatro_jovenes_con_potencial() {
        let season = temporada(11);
        assert_eq!(season.cantera.len(), TAMANO_CANTERA);
        let mut ids = std::collections::BTreeSet::new();
        for c in &season.cantera {
            assert!(ids.insert(c.jugador.id.clone()));
            assert!((16..=19).contains(&c.jugador.edad));
            assert!(c.potencial >= c.jugador.valoracion_general);
            assert!(c.potencial <= 94);
            assert_eq!(c.jugador.anos_contrato_restantes, 3);
        }
        // Determinista.
        let otra = temporada(11);
        assert_eq!(otra.cantera, season.cantera);
        let otra_distinta = temporada(12);
        assert_ne!(otra_distinta.cantera, season.cantera);
    }

    #[test]
    fn promover_canterano_lo_pasa_al_primer_equipo() {
        let mut season = temporada(5);
        let equipo_id = season.equipo_usuario_id.clone();
        let antes = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .unwrap()
            .jugadores
            .len();
        let id = season.cantera[0].jugador.id.clone();
        let resultado = promote_youth(&mut season, &id);
        assert!(resultado.ok, "{:?}", resultado.error);
        let season = resultado.season.unwrap();
        assert_eq!(season.cantera.len(), TAMANO_CANTERA - 1);
        let equipo = season.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        assert_eq!(equipo.jugadores.len(), antes + 1);
        assert!(equipo.jugadores.iter().any(|j| j.id == id));
        // No se puede subir dos veces.
        let repetido = promote_youth(&mut season.clone(), &id);
        assert!(!repetido.ok);
    }

    #[test]
    fn ceder_quita_de_la_plantilla_y_devuelve_al_final() {
        let mut season = temporada(7);
        crate::season::play_matchday(&mut season);
        let equipo_id = season.equipo_usuario_id.clone();
        let jugador = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .unwrap()
            .jugadores
            .last()
            .unwrap()
            .clone();
        let presupuesto_antes = season
            .equipos
            .iter()
            .find(|t| t.id == equipo_id)
            .unwrap()
            .presupuesto_fichajes;
        let resultado = loan_player(&mut season, &jugador.id);
        assert!(resultado.ok, "{:?}", resultado.error);
        let mut season = resultado.season.unwrap();
        assert_eq!(season.cesiones.len(), 1);
        assert_eq!(season.cesiones[0].jugador.id, jugador.id);
        let equipo = season.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        assert!(!equipo.jugadores.iter().any(|j| j.id == jugador.id));
        assert!(equipo.presupuesto_fichajes > presupuesto_antes);

        // El cedido vuelve al empezar la temporada siguiente.
        play_to_end(&mut season);
        let siguiente = crate::offseason::start_next_season(&season);
        let equipo = siguiente.equipos.iter().find(|t| t.id == equipo_id).unwrap();
        assert!(equipo.jugadores.iter().any(|j| j.id == jugador.id));
        assert!(siguiente.cesiones.is_empty());
        assert_eq!(siguiente.cantera.len(), TAMANO_CANTERA);
    }

    #[test]
    fn no_ceder_si_la_plantilla_es_muy_corta() {
        let mut season = temporada(3);
        let equipo_id = season.equipo_usuario_id.clone();
        let idx = equipo_usuario_pos(&season).unwrap();
        while season.equipos[idx].jugadores.len() > MINIMO_PLANTILLA_CESION {
            let id = season.equipos[idx].jugadores.last().unwrap().id.clone();
            let r = loan_player(&mut season, &id);
            assert!(r.ok);
            season = r.season.unwrap();
        }
        let id = season.equipos[idx].jugadores.last().unwrap().id.clone();
        let r = loan_player(&mut season, &id);
        assert!(!r.ok);
    }
}
