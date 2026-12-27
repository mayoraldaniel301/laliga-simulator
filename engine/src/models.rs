use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum Position {
    POR,
    DEF,
    MED,
    DEL,
}

/// Forma con la que empieza cada jugador al crear una temporada.
pub const FORMA_INICIAL: u32 = 70;

fn forma_inicial() -> u32 {
    FORMA_INICIAL
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Player {
    pub id: String,
    pub nombre: String,
    pub posicion: Position,
    pub edad: u32,
    pub valoracion_general: u32,
    pub ritmo: u32,
    pub tiro: u32,
    pub pase: u32,
    pub regate: u32,
    pub defensa: u32,
    pub fisico: u32,
    pub valor_mercado: f64,
    pub salario_anual: f64,
    pub anos_contrato_restantes: u32,
    /// Forma actual (0-100). En el JSON original no viene: empieza en 70.
    #[serde(default = "forma_inicial")]
    pub forma: u32,
    /// Cansancio acumulado (0-100).
    #[serde(default)]
    pub cansancio: u32,
    /// Jornadas de lesión restantes (0 si está sano).
    #[serde(default)]
    pub lesion_jornadas_restantes: u32,
    /// Nacionalidad (código ISO de 3 letras; "N/D" si no consta).
    #[serde(default)]
    pub nacionalidad: String,
    /// Dorsal (0 si no consta).
    #[serde(default)]
    pub dorsal: u32,
    /// Verdadero si el jugador es generado (no real).
    #[serde(default)]
    pub ficticio: bool,
    /// Cláusula de rescisión en M€ (0 si no tiene).
    #[serde(default)]
    pub clausula_rescision: f64,
    /// Jornadas de sanción por tarjetas.
    #[serde(default)]
    pub sancion_jornadas: u32,
    /// Tarjetas amarillas acumuladas en la temporada.
    #[serde(default)]
    pub amarillas_temporada: u32,
    /// Historial de valor de mercado tras cada jornada (Bloque G P5).
    #[serde(default)]
    pub valor_historial: Vec<f64>,
}

fn formacion_defecto() -> String {
    "4-3-3".to_string()
}

fn estilo_defecto() -> String {
    "equilibrado".to_string()
}

/// Reparto de titulares por posición según la formación táctica.
/// Formaciones desconocidas caen en 4-3-3.
pub fn formacion_titulares(formacion: &str) -> [(Position, usize); 4] {
    match formacion {
        "4-4-2" => [(Position::POR, 1), (Position::DEF, 4), (Position::MED, 4), (Position::DEL, 2)],
        "3-5-2" => [(Position::POR, 1), (Position::DEF, 3), (Position::MED, 5), (Position::DEL, 2)],
        "4-2-3-1" => [(Position::POR, 1), (Position::DEF, 4), (Position::MED, 5), (Position::DEL, 1)],
        _ => [(Position::POR, 1), (Position::DEF, 4), (Position::MED, 3), (Position::DEL, 3)],
    }
}

pub const FORMACIONES: [&str; 4] = ["4-3-3", "4-4-2", "3-5-2", "4-2-3-1"];
pub const ESTILOS: [&str; 4] = ["equilibrado", "presion", "posesion", "contraataque"];

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Team {
    pub id: String,
    pub nombre: String,
    pub nombre_corto: String,
    pub color_principal: String,
    pub presupuesto_fichajes: f64,
    pub tope_salarial: f64,
    pub nivel_general: u32,
    pub jugadores: Vec<Player>,
    /// Formación táctica: 4-3-3, 4-4-2, 3-5-2 o 4-2-3-1.
    #[serde(default = "formacion_defecto")]
    pub formacion: String,
    /// Estilo: equilibrado, presion, posesion o contraataque.
    #[serde(default = "estilo_defecto")]
    pub estilo: String,
    #[serde(default)]
    pub ciudad: String,
    #[serde(default)]
    pub color_secundario: String,
    #[serde(default)]
    pub camiseta_local_principal: String,
    #[serde(default)]
    pub camiseta_local_secundaria: String,
    #[serde(default)]
    pub camiseta_local_patron: String,
    #[serde(default)]
    pub camiseta_visitante_principal: String,
    #[serde(default)]
    pub camiseta_visitante_secundaria: String,
    #[serde(default)]
    pub camiseta_visitante_patron: String,
    #[serde(default)]
    pub escudo_forma: String,
    /// Archivo en `public/escudos/` (p. ej. `rma.svg`); vacío = procedural.
    #[serde(default)]
    pub escudo_archivo: String,
    #[serde(default)]
    pub estadio: String,
    #[serde(default)]
    pub aforo: u32,
    #[serde(default)]
    pub patrocinador: String,
}

#[cfg(test)]
mod tests {
    use super::*;

    const JSON_EJEMPLO: &str = r##"[{
        "id": "rma", "nombre": "Real Madrid", "nombreCorto": "RMA",
        "colorPrincipal": "#FFFFFF", "presupuestoFichajes": 120,
        "topeSalarial": 330, "nivelGeneral": 91,
        "jugadores": [{
            "id": "rma-mbappe", "nombre": "Mbappé", "posicion": "DEL",
            "edad": 27, "valoracionGeneral": 94, "ritmo": 97, "tiro": 95,
            "pase": 86, "regate": 95, "defensa": 40, "fisico": 82,
            "valorMercado": 180, "salarioAnual": 22, "anosContratoRestantes": 4
        }]
    }]"##;

    #[test]
    fn deserializa_equipo_y_jugador() {
        let teams: Vec<Team> = serde_json::from_str(JSON_EJEMPLO).unwrap();
        assert_eq!(teams.len(), 1);
        assert_eq!(teams[0].nombre_corto, "RMA");
        assert_eq!(teams[0].jugadores[0].posicion, Position::DEL);
        assert_eq!(teams[0].jugadores[0].anos_contrato_restantes, 4);
    }

    #[test]
    fn parsea_todos_los_equipos_del_json() {
        let json = include_str!("../../src/data/teams.json");
        let teams: Vec<Team> = serde_json::from_str(json).unwrap();
        assert_eq!(teams.len(), 20);
        assert_eq!(
            teams.iter().map(|t| t.jugadores.len()).sum::<usize>(),
            440
        );
    }

    #[test]
    fn escudo_archivo_se_deserializa_y_tiene_defecto_vacio() {
        // Sin escudoArchivo (partidas/datos antiguos): cadena vacía, sin romper.
        let teams: Vec<Team> = serde_json::from_str(JSON_EJEMPLO).unwrap();
        assert_eq!(teams[0].escudo_archivo, "");
        assert_eq!(teams.len(), 1);
    }

    #[test]
    fn json_invalido_falla() {
        assert!(serde_json::from_str::<Vec<Team>>("[]").is_ok());
        assert!(serde_json::from_str::<Vec<Team>>("{no es json").is_err());
    }
}
