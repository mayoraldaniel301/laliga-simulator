use crate::market::precio_jugador;
use crate::models::{Position, Team, Player, FORMA_INICIAL};
use crate::season::{calculate_standings, create_season, Season, StandingRow};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Máximo goleador de la temporada.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TopScorer {
    pub jugador_id: String,
    pub nombre: String,
    pub equipo_id: String,
    pub goles: u32,
}

/// Resumen de una temporada terminada.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SeasonSummary {
    pub campeon_id: String,
    pub campeon_nombre: String,
    pub champions: Vec<String>,
    pub europa_league: Vec<String>,
    pub conference_league: Vec<String>,
    pub descenso: Vec<String>,
    pub maximo_goleador: Option<TopScorer>,
    pub posicion: u32,
    pub puntos: u32,
    pub goles_favor: u32,
    pub goles_contra: u32,
    pub diferencia_goles: i32,
    pub presupuesto_final: f64,
    pub premio: f64,
    pub presupuesto_siguiente: f64,
    /// Finanzas estimadas de la temporada (M€).
    pub taquilla: f64,
    pub patrocinio: f64,
    pub derechos_tv: f64,
    pub gastos_salarios: f64,
    /// Objetivo que marcó la directiva al empezar.
    pub objetivo: String,
    pub objetivo_cumplido: bool,
    pub confianza_directiva: i32,
    pub moral: i32,
}

/// Entrada del historial de una temporada del usuario.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub temporada: u32,
    pub posicion: u32,
    pub puntos: u32,
    pub goles_favor: u32,
    pub goles_contra: u32,
    pub campeon_id: String,
    pub campeon_nombre: String,
    pub maximo_goleador: String,
    pub maximo_goleador_equipo_id: String,
    pub maximo_goles: u32,
    pub presupuesto_final: f64,
}

/// Premios por posición final (M€), antes del bonus europeo:
/// 1º 80, 2º 60, 3º 45, 4º 35, 5º 28, 6º 22, 7º 16, 8º 13, 9º 11,
/// 10º 9, 11º 8, 12º 7, 13º 6, 14º 5, 15º 5, 16º 4, 17º 4,
/// y 10 M€ para cada equipo descendido (18º-20º).
const PREMIOS_POR_POSICION: [f64; 20] = [
    80.0, 60.0, 45.0, 35.0, 28.0, 22.0, 16.0, 13.0, 11.0, 9.0, 8.0, 7.0, 6.0, 5.0,
    5.0, 4.0, 4.0, 10.0, 10.0, 10.0,
];
/// Bonus extra para los clasificados de Europa League (5º) y Conference (6º).
const BONUS_EUROPA: f64 = 15.0;
const PUESTO_EUROPA_LEAGUE: u32 = 5;
const PUESTO_CONFERENCE_LEAGUE: u32 = 6;
const PRIMER_PUESTO_DESCENSO: u32 = 18;

/// Contrato tras renovar al acabar y subida salarial aplicada.
const CONTRATO_TRAS_RENOVAR: u32 = 3;
const FACTOR_SUBIDA_SALARIAL_RENOVACION: f64 = 1.10;
/// Semilla de la temporada siguiente: la anterior más este paso.
const SALTO_SEED_NUEVA_TEMPORADA: u32 = 1_000_003;
/// Presupuesto y tope de un equipo recién ascendido.
const PRESUPUESTO_ASCENSO: f64 = 18.0;
const TOPE_ASCENSO: f64 = 65.0;
/// El nivel de los ascendidos parte de la media de los descendidos menos esto.
const DESVIACION_NIVEL_ASCENSO: f64 = 2.0;
const NIVEL_ASCENSO_MINIMO: f64 = 58.0;
const NIVEL_ASCENSO_MAXIMO: f64 = 78.0;
/// Retiro: probabilidad creciente desde los 37 años, segura a los 40.
const PROB_RETIRO_37: f64 = 0.25;
const PROB_RETIRO_38: f64 = 0.50;
const PROB_RETIRO_39: f64 = 0.75;
/// Jugadores jóvenes generados para cubrir bajas.
const EDAD_JOVEN_MINIMA: u32 = 17;
const EDAD_JOVEN_MAXIMA: u32 = 19;
const VALORACION_JOVEN_MINIMA: u32 = 55;
const VALORACION_JOVEN_MAXIMA: u32 = 68;

/// Plantilla objetivo tras la pretemporada.
const PLANTILLA_OBJETIVO: [(Position, usize); 4] = [
    (Position::POR, 2),
    (Position::DEF, 7),
    (Position::MED, 7),
    (Position::DEL, 6),
];
const MIN_POR: usize = 2;
const MIN_DEF: usize = 6;
const MIN_MED: usize = 6;
const MIN_DEL: usize = 4;
const JUGADORES_POR_EQUIPO: usize = 22;

/// Candidatos a ascender si hay huecos: (id, nombre, nombre corto, color).
/// Se eligen los que todavía no estén en la liga.
const EQUIPOS_ASCENSO: [(&str, &str, &str, &str); 9] = [
    ("alb", "Albacete Balompié", "ALB", "#004d9f"),
    ("rac", "Racing Santander", "RAC", "#046a38"),
    ("spo", "Sporting de Gijón", "SPO", "#d00027"),
    ("zar", "Real Zaragoza", "ZAR", "#0b4ea2"),
    ("mal", "Málaga CF", "MAL", "#1c5fa8"),
    ("cor", "Córdoba CF", "COR", "#00776b"),
    ("cad", "Cádiz CF", "CAD", "#f2c200"),
    ("gra", "Granada CF", "GRA", "#c8102e"),
    ("eib", "SD Eibar", "EIB", "#00539f"),
];

const NOMBRES_PILA: [&str; 24] = [
    "Álex", "Adrián", "Álvaro", "Ander", "Bruno", "Carlos", "César", "Daniel",
    "David", "Diego", "Eduardo", "Enzo", "Fernando", "Gonzalo", "Hugo", "Iván",
    "Javier", "Joaquín", "Jon", "Jorge", "Lucas", "Manuel", "Mario", "Mateo",
];
const APELLIDOS: [&str; 24] = [
    "Aguilar", "Almeida", "Barros", "Bravo", "Cano", "Carrasco", "Cordero",
    "Delgado", "Escribano", "Ferrer", "Gallardo", "Gil", "Heredia", "Ibáñez",
    "Lara", "Lozano", "Márquez", "Navarro", "Otero", "Paredes", "Quintana",
    "Rivas", "Salas", "Valero",
];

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

/// Premio en M€ de una posición final, con el bonus europeo si aplica.
pub fn premio_por_posicion(posicion: u32) -> f64 {
    if !(1..=20).contains(&posicion) {
        return 0.0;
    }
    let base = PREMIOS_POR_POSICION[(posicion - 1) as usize];
    if posicion == PUESTO_EUROPA_LEAGUE || posicion == PUESTO_CONFERENCE_LEAGUE {
        base + BONUS_EUROPA
    } else {
        base
    }
}

fn maximo_goleador(season: &Season) -> Option<TopScorer> {
    let mut conteo: BTreeMap<(String, String), u32> = BTreeMap::new();
    for resultado in &season.resultados {
        let equipo_local = season
            .equipos
            .iter()
            .find(|t| t.id == resultado.local_id);
        for evento in &resultado.resultado.eventos {
            let equipo_id = if equipo_local.map(|t| t.nombre.as_str()) == Some(evento.equipo.as_str()) {
                resultado.local_id.clone()
            } else {
                resultado.visitante_id.clone()
            };
            *conteo
                .entry((equipo_id, evento.jugador.clone()))
                .or_default() += 1;
        }
    }

    let mut candidatos: Vec<((String, String), u32)> = conteo.into_iter().collect();
    candidatos.sort_by(|a, b| {
        b.1.cmp(&a.1)
            .then_with(|| a.0.1.cmp(&b.0.1))
            .then_with(|| a.0.0.cmp(&b.0.0))
    });
    let ((equipo_id, nombre), goles) = candidatos.into_iter().next()?;
    let jugador_id = season
        .equipos
        .iter()
        .find(|t| t.id == equipo_id)
        .and_then(|t| t.jugadores.iter().find(|j| j.nombre == nombre))
        .map(|j| j.id.clone())
        .unwrap_or_default();
    Some(TopScorer {
        jugador_id,
        nombre,
        equipo_id,
        goles,
    })
}

fn resumen_desde_tabla(season: &Season, tabla: &[StandingRow]) -> SeasonSummary {
    let ids_en_posiciones = |posiciones: &[u32]| -> Vec<String> {
        tabla
            .iter()
            .filter(|f| posiciones.contains(&f.posicion))
            .map(|f| f.equipo_id.clone())
            .collect()
    };

    let fila_usuario = tabla
        .iter()
        .find(|f| f.equipo_id == season.equipo_usuario_id);
    let posicion = fila_usuario.map(|f| f.posicion).unwrap_or(0);
    let premio = premio_por_posicion(posicion);
    let presupuesto_final = season
        .equipos
        .iter()
        .find(|t| t.id == season.equipo_usuario_id)
        .map(|t| t.presupuesto_fichajes)
        .unwrap_or(0.0);

    let equipo_usuario = season
        .equipos
        .iter()
        .find(|t| t.id == season.equipo_usuario_id);
    let (taquilla, patrocinio, derechos_tv, gastos_salarios) = equipo_usuario
        .map(crate::game::ingresos_temporada)
        .unwrap_or((0.0, 0.0, 0.0, 0.0));
    let objetivo = crate::game::objetivo_directiva(season);
    let objetivo_cumplido = crate::game::objetivo_cumplido(posicion, &objetivo);

    SeasonSummary {
        campeon_id: tabla.first().map(|f| f.equipo_id.clone()).unwrap_or_default(),
        campeon_nombre: tabla.first().map(|f| f.nombre.clone()).unwrap_or_default(),
        champions: ids_en_posiciones(&[1, 2, 3, 4]),
        europa_league: ids_en_posiciones(&[PUESTO_EUROPA_LEAGUE]),
        conference_league: ids_en_posiciones(&[PUESTO_CONFERENCE_LEAGUE]),
        descenso: tabla
            .iter()
            .filter(|f| f.posicion >= PRIMER_PUESTO_DESCENSO)
            .map(|f| f.equipo_id.clone())
            .collect(),
        maximo_goleador: maximo_goleador(season),
        posicion,
        puntos: fila_usuario.map(|f| f.puntos).unwrap_or(0),
        goles_favor: fila_usuario.map(|f| f.goles_favor).unwrap_or(0),
        goles_contra: fila_usuario.map(|f| f.goles_contra).unwrap_or(0),
        diferencia_goles: fila_usuario.map(|f| f.diferencia_goles).unwrap_or(0),
        presupuesto_final,
        premio,
        presupuesto_siguiente: presupuesto_final + premio,
        taquilla,
        patrocinio,
        derechos_tv,
        gastos_salarios,
        objetivo,
        objetivo_cumplido,
        confianza_directiva: season.confianza_directiva,
        moral: season.moral,
    }
}

/// Resumen de la temporada tal como está el estado (premio sin aplicar).
pub fn season_summary(season: &Season) -> SeasonSummary {
    resumen_desde_tabla(season, &calculate_standings(season))
}

fn delta_progresion(edad_antes: u32, seed: u32, clave: &str) -> i32 {
    match edad_antes {
        0..=20 => entero_determinista(seed, clave, 5) as i32,
        21..=25 => entero_determinista(seed, clave, 3) as i32 - 1,
        26..=30 => entero_determinista(seed, clave, 3) as i32 - 1,
        _ => -(entero_determinista(seed, clave, 4) as i32),
    }
}

fn probabilidad_retiro(edad: u32) -> f64 {
    match edad {
        37 => PROB_RETIRO_37,
        38 => PROB_RETIRO_38,
        39 => PROB_RETIRO_39,
        40.. => 1.0,
        _ => 0.0,
    }
}

fn atributos_generado(posicion: Position, valoracion: u32, seed: u32, clave: &str) -> (u32, u32, u32, u32, u32, u32) {
    let jitter = |campo: &str| entero_determinista(seed, &format!("{clave}:{campo}"), 5) as i32 - 2;
    let ajuste = |valor: i32, campo: &str| {
        (valor + jitter(campo)).clamp(1, 99) as u32
    };
    let v = valoracion as i32;
    match posicion {
        Position::POR => (
            ajuste(v - 45, "ritmo"),
            15,
            ajuste(v - 5, "pase"),
            ajuste(v - 35, "regate"),
            ajuste(v + 2, "defensa"),
            ajuste(v + 1, "fisico"),
        ),
        Position::DEF => (
            ajuste(v - 4, "ritmo"),
            ajuste(v - 25, "tiro"),
            ajuste(v - 3, "pase"),
            ajuste(v - 12, "regate"),
            ajuste(v + 3, "defensa"),
            ajuste(v + 1, "fisico"),
        ),
        Position::MED => (
            ajuste(v - 3, "ritmo"),
            ajuste(v - 10, "tiro"),
            ajuste(v + 3, "pase"),
            ajuste(v, "regate"),
            ajuste(v - 6, "defensa"),
            ajuste(v - 4, "fisico"),
        ),
        Position::DEL => (
            ajuste(v + 3, "ritmo"),
            ajuste(v + 3, "tiro"),
            ajuste(v - 5, "pase"),
            ajuste(v + 2, "regate"),
            ajuste(v - 25, "defensa"),
            ajuste(v - 2, "fisico"),
        ),
    }
}

fn jugador_generado(
    equipo_id: &str,
    posicion: Position,
    edad: u32,
    valoracion: u32,
    seed: u32,
    clave: &str,
    nombres_en_uso: &[String],
    contador: &mut usize,
) -> Player {
    let mut intento = 0;
    let nombre = loop {
        let h = hash_u64(seed, &format!("{clave}:nombre:{intento}"));
        let candidato = format!(
            "{} {}",
            NOMBRES_PILA[(h % NOMBRES_PILA.len() as u64) as usize],
            APELLIDOS[((h / NOMBRES_PILA.len() as u64) % APELLIDOS.len() as u64) as usize]
        );
        if !nombres_en_uso.contains(&candidato) {
            break candidato;
        }
        intento += 1;
    };

    *contador += 1;
    let (ritmo, tiro, pase, regate, defensa, fisico) =
        atributos_generado(posicion, valoracion, seed, clave);
    let exceso = valoracion.saturating_sub(50) as f64;
    Player {
        id: format!("{equipo_id}-gen-{seed}-{contador}"),
        nombre,
        posicion,
        edad,
        valoracion_general: valoracion,
        ritmo,
        tiro,
        pase,
        regate,
        defensa,
        fisico,
        valor_mercado: redondear_1_decimal(((exceso * exceso) / 20.0).max(0.3)),
        salario_anual: redondear_1_decimal(0.3 + exceso * 0.04),
        anos_contrato_restantes: 3 + entero_determinista(seed, &format!("{clave}:contrato"), 3) as u32,
        forma: FORMA_INICIAL,
        cansancio: 0,
        lesion_jornadas_restantes: 0,
        nacionalidad: String::new(),
        dorsal: 0,
        ficticio: false,
        clausula_rescision: 0.0,
        sancion_jornadas: 0,
        amarillas_temporada: 0,
            valor_historial: Vec::new(),
    }
}

fn contar_posicion(equipo: &Team, posicion: Position) -> usize {
    equipo
        .jugadores
        .iter()
        .filter(|j| j.posicion == posicion)
        .count()
}

fn minimo_posicion(posicion: Position) -> usize {
    match posicion {
        Position::POR => MIN_POR,
        Position::DEF => MIN_DEF,
        Position::MED => MIN_MED,
        Position::DEL => MIN_DEL,
    }
}

/// Deja la plantilla en 22 jugadores: rellena la distribución objetivo
/// con jóvenes generados y recorta a los peores si sobra gente.
fn asegurar_plantilla(
    equipo: &mut Team,
    seed: u32,
    clave_equipo: &str,
    contador: &mut usize,
) {
    let mut nombres: Vec<String> = equipo.jugadores.iter().map(|j| j.nombre.clone()).collect();

    for (posicion, objetivo) in PLANTILLA_OBJETIVO {
        while contar_posicion(equipo, posicion) < objetivo
            && equipo.jugadores.len() < JUGADORES_POR_EQUIPO
        {
            let clave = format!("{clave_equipo}:{:?}:{}", posicion, nombres.len());
            let edad = EDAD_JOVEN_MINIMA
                + entero_determinista(
                    seed,
                    &format!("{clave}:edad"),
                    (EDAD_JOVEN_MAXIMA - EDAD_JOVEN_MINIMA + 1) as u64,
                ) as u32;
            let valoracion = VALORACION_JOVEN_MINIMA
                + entero_determinista(
                    seed,
                    &format!("{clave}:valoracion"),
                    (VALORACION_JOVEN_MAXIMA - VALORACION_JOVEN_MINIMA + 1) as u64,
                ) as u32;
            let jugador = jugador_generado(
                &equipo.id,
                posicion,
                edad,
                valoracion,
                seed,
                &clave,
                &nombres,
                contador,
            );
            nombres.push(jugador.nombre.clone());
            equipo.jugadores.push(jugador);
        }
    }

    while equipo.jugadores.len() < JUGADORES_POR_EQUIPO {
        let posicion = [Position::DEL, Position::MED, Position::DEF, Position::POR]
            [equipo.jugadores.len() % 4];
        let clave = format!("{clave_equipo}:extra:{posicion:?}:{}", equipo.jugadores.len());
        let edad = EDAD_JOVEN_MINIMA
            + entero_determinista(
                seed,
                &format!("{clave}:edad"),
                (EDAD_JOVEN_MAXIMA - EDAD_JOVEN_MINIMA + 1) as u64,
            ) as u32;
        let valoracion = VALORACION_JOVEN_MINIMA
            + entero_determinista(
                seed,
                &format!("{clave}:valoracion"),
                (VALORACION_JOVEN_MAXIMA - VALORACION_JOVEN_MINIMA + 1) as u64,
            ) as u32;
        let jugador = jugador_generado(
            &equipo.id,
            posicion,
            edad,
            valoracion,
            seed,
            &clave,
            &nombres,
            contador,
        );
        nombres.push(jugador.nombre.clone());
        equipo.jugadores.push(jugador);
    }

    while equipo.jugadores.len() > JUGADORES_POR_EQUIPO {
        let mut candidatos: Vec<usize> = equipo
            .jugadores
            .iter()
            .enumerate()
            .filter(|(_, j)| contar_posicion(equipo, j.posicion) > minimo_posicion(j.posicion))
            .map(|(i, _)| i)
            .collect();
        if candidatos.is_empty() {
            break;
        }
        candidatos.sort_by(|&a, &b| {
            let objetivo = |posicion: Position| {
                PLANTILLA_OBJETIVO
                    .iter()
                    .find(|(p, _)| *p == posicion)
                    .map(|(_, n)| *n as i32)
                    .unwrap_or(0)
            };
            let surplus = |jugador: &Player| {
                contar_posicion(equipo, jugador.posicion) as i32 - objetivo(jugador.posicion)
            };
            surplus(&equipo.jugadores[b])
                .cmp(&surplus(&equipo.jugadores[a]))
                .then_with(|| {
                    equipo.jugadores[a]
                        .valoracion_general
                        .cmp(&equipo.jugadores[b].valoracion_general)
                })
        });
        equipo.jugadores.remove(candidatos[0]);
    }
}

fn plantilla_promocionada(
    equipo_id: &str,
    seed: u32,
    clave_equipo: &str,
    nivel_base: f64,
    contador: &mut usize,
) -> Vec<Player> {
    let bases: [(Position, usize, f64); 4] = [
        (Position::POR, 2, nivel_base - 3.0),
        (Position::DEF, 7, nivel_base - 1.0),
        (Position::MED, 7, nivel_base),
        (Position::DEL, 6, nivel_base + 1.0),
    ];
    let mut jugadores = Vec::new();
    let mut nombres: Vec<String> = Vec::new();
    for (posicion, cantidad, base) in bases {
        for i in 0..cantidad {
            let clave = format!("{clave_equipo}:{:?}:{i}", posicion);
            let jitter = entero_determinista(seed, &format!("{clave}:valoracion"), 7) as f64 - 3.0;
            let titulares = formacion_4_3_3_conteo(posicion);
            let ajuste = if i >= titulares { -6.0 } else { 0.0 };
            let valoracion = (base + jitter + ajuste).round().clamp(50.0, 85.0) as u32;
            let edad = 18
                + entero_determinista(seed, &format!("{clave}:edad"), 10) as u32;
            let jugador = jugador_generado(
                equipo_id,
                posicion,
                edad,
                valoracion,
                seed,
                &clave,
                &nombres,
                contador,
            );
            nombres.push(jugador.nombre.clone());
            jugadores.push(jugador);
        }
    }
    jugadores
}

fn formacion_4_3_3_conteo(posicion: Position) -> usize {
    match posicion {
        Position::POR => 1,
        Position::DEF => 4,
        Position::MED => 3,
        Position::DEL => 3,
    }
}

/// Recalcula el nivel general del equipo (media de su mejor once).
pub fn recalcular_nivel_publico(equipo: &mut Team) {
    recalcular_nivel(equipo);
}

fn recalcular_nivel(equipo: &mut Team) {
    let mut valoraciones: Vec<u32> = equipo
        .jugadores
        .iter()
        .map(|j| j.valoracion_general)
        .collect();
    valoraciones.sort_by(|a, b| b.cmp(a));
    let top11 = &valoraciones[..valoraciones.len().min(11)];
    if !top11.is_empty() {
        equipo.nivel_general =
            (top11.iter().sum::<u32>() as f64 / top11.len() as f64).round() as u32;
    }
}

/// Cierra la temporada y abre la siguiente con el mismo equipo de usuario.
pub fn start_next_season(season: &Season) -> Season {
    let tabla = calculate_standings(season);
    let resumen = resumen_desde_tabla(season, &tabla);
    let temporada_numero = season.historial.len() as u32 + 1;
    let semilla_siguiente = season
        .semilla_base
        .wrapping_add(SALTO_SEED_NUEVA_TEMPORADA + temporada_numero);

    let posicion_por_equipo: BTreeMap<String, u32> = tabla
        .iter()
        .map(|f| (f.equipo_id.clone(), f.posicion))
        .collect();
    let descendidos: Vec<String> = resumen.descenso.clone();

    // Nivel base de los ascendidos: media de los descendidos, un poco menos.
    let nivel_base_ascenso = {
        let descendidos_equipos: Vec<&Team> = season
            .equipos
            .iter()
            .filter(|t| descendidos.contains(&t.id))
            .collect();
        let total: u32 = descendidos_equipos
            .iter()
            .flat_map(|t| t.jugadores.iter())
            .map(|j| j.valoracion_general)
            .sum();
        let cantidad = descendidos_equipos
            .iter()
            .map(|t| t.jugadores.len())
            .sum::<usize>() as f64;
        if cantidad > 0.0 {
            (total as f64 / cantidad - DESVIACION_NIVEL_ASCENSO)
                .clamp(NIVEL_ASCENSO_MINIMO, NIVEL_ASCENSO_MAXIMO)
        } else {
            68.0
        }
    };

    let mut contador_generados: usize = 0;
    let mut equipos_nuevos: Vec<Team> = Vec::new();

    for equipo_actual in &season.equipos {
        let posicion = posicion_por_equipo
            .get(&equipo_actual.id)
            .copied()
            .unwrap_or(0);
        let es_descendido = descendidos.contains(&equipo_actual.id);
        let es_usuario = equipo_actual.id == season.equipo_usuario_id;

        if es_descendido && !es_usuario {
            continue;
        }

        if es_descendido && es_usuario {
            // El usuario sigue con su club, pero rehecho como ascendido y
            // con el presupuesto de ascenso más el premio de descenso.
            let mut regenerado = Team {
                id: equipo_actual.id.clone(),
                nombre: equipo_actual.nombre.clone(),
                nombre_corto: equipo_actual.nombre_corto.clone(),
                color_principal: equipo_actual.color_principal.clone(),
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
                presupuesto_fichajes: PRESUPUESTO_ASCENSO + premio_por_posicion(posicion),
                tope_salarial: TOPE_ASCENSO,
                nivel_general: 0,                formacion: "4-3-3".to_string(),                estilo: "equilibrado".to_string(),
                jugadores: plantilla_promocionada(
                    &equipo_actual.id,
                    semilla_siguiente,
                    &format!("usuario-ascenso:{temporada_numero}"),
                    nivel_base_ascenso,
                    &mut contador_generados,
                ),
            };
            recalcular_nivel(&mut regenerado);
            equipos_nuevos.push(regenerado);
            continue;
        }

        let mut equipo = equipo_actual.clone();
        equipo.presupuesto_fichajes += premio_por_posicion(posicion);
        // Los cedidos vuelven al equipo del usuario al terminar la temporada.
        if es_usuario {
            for cesion in &season.cesiones {
                if !equipo.jugadores.iter().any(|j| j.id == cesion.jugador.id) {
                    equipo.jugadores.push(cesion.jugador.clone());
                }
            }
        }

        let mut retenidos: Vec<Player> = Vec::new();
        for mut jugador in equipo.jugadores.drain(..) {
            let clave = format!("offseason:{temporada_numero}:{}", jugador.id);
            let delta = delta_progresion(jugador.edad, semilla_siguiente, &clave);
            let aplicar_delta = |valor: u32| {
                (valor as i32 + delta).clamp(1, 99) as u32
            };
            jugador.valoracion_general = aplicar_delta(jugador.valoracion_general);
            jugador.ritmo = aplicar_delta(jugador.ritmo);
            jugador.tiro = aplicar_delta(jugador.tiro);
            jugador.pase = aplicar_delta(jugador.pase);
            jugador.regate = aplicar_delta(jugador.regate);
            jugador.defensa = aplicar_delta(jugador.defensa);
            jugador.fisico = aplicar_delta(jugador.fisico);

            jugador.edad += 1;
            jugador.anos_contrato_restantes =
                jugador.anos_contrato_restantes.saturating_sub(1);

            let prob_retiro = probabilidad_retiro(jugador.edad);
            if prob_retiro > 0.0
                && fraccion_determinista(
                    semilla_siguiente,
                    &format!("retiro:{temporada_numero}:{}", jugador.id),
                ) < prob_retiro
            {
                continue;
            }

            if jugador.anos_contrato_restantes == 0 {
                jugador.anos_contrato_restantes = CONTRATO_TRAS_RENOVAR;
                jugador.salario_anual =
                    redondear_1_decimal(jugador.salario_anual * FACTOR_SUBIDA_SALARIAL_RENOVACION);
            }

            jugador.valor_mercado = precio_jugador(&jugador);
            jugador.forma = FORMA_INICIAL;
            jugador.cansancio = 0;
            jugador.lesion_jornadas_restantes = 0;
            retenidos.push(jugador);
        }
        equipo.jugadores = retenidos;
        let clave_equipo = format!("{}:{temporada_numero}", equipo.id);
        asegurar_plantilla(
            &mut equipo,
            semilla_siguiente,
            &clave_equipo,
            &mut contador_generados,
        );
        recalcular_nivel(&mut equipo);
        equipos_nuevos.push(equipo);
    }

    let huecos = 20usize.saturating_sub(equipos_nuevos.len());
    let mut elegidos: Vec<(String, String, String, String)> = Vec::new();
    // Primero los tres ascendidos de la Segunda División simulada.
    let mut fuentes: Vec<(String, String, String, String)> = Vec::new();
    if let Some(ref segunda) = season.segunda {
        for (i, id) in segunda.ascendidos.iter().enumerate() {
            let nombre = segunda
                .ascendidos_nombres
                .get(i)
                .cloned()
                .unwrap_or_else(|| id.clone());
            let corto: String = nombre
                .chars()
                .filter(|c| c.is_alphanumeric())
                .take(3)
                .collect::<String>()
                .to_uppercase();
            let color = EQUIPOS_ASCENSO
                .iter()
                .find(|(eid, _, _, _)| eid == id)
                .map(|(_, _, _, c)| c.to_string())
                .unwrap_or_else(|| ["#c8102e", "#0b4ea2", "#046a38", "#6b21a8"][i % 4].to_string());
            fuentes.push((id.clone(), nombre, corto, color));
        }
    }
    for desplazamiento in 0..EQUIPOS_ASCENSO.len() {
        let indice = (temporada_numero as usize + desplazamiento) % EQUIPOS_ASCENSO.len();
        let (id, nombre, corto, color) = EQUIPOS_ASCENSO[indice];
        fuentes.push((
            id.to_string(),
            nombre.to_string(),
            corto.to_string(),
            color.to_string(),
        ));
    }
    for (id, nombre, corto, color) in fuentes.iter() {
        if elegidos.len() >= huecos || elegidos.len() >= 3 {
            break;
        }
        if equipos_nuevos.iter().any(|t| t.id == *id)
            || elegidos.iter().any(|e| e.0 == *id)
        {
            continue;
        }
        elegidos.push((id.clone(), nombre.clone(), corto.clone(), color.clone()));
    }
    while elegidos.len() < huecos {
        let indice = elegidos.len();
        let (_, nombre, corto, color) = EQUIPOS_ASCENSO[indice % EQUIPOS_ASCENSO.len()];
        elegidos.push((
            format!("asc-{temporada_numero}-{indice}"),
            nombre.to_string(),
            corto.to_string(),
            color.to_string(),
        ));
    }

    for (indice, (id, nombre, corto, color)) in elegidos.iter().enumerate() {
        let mut equipo = Team {
            id: id.clone(),
            nombre: nombre.clone(),
            nombre_corto: corto.clone(),
            color_principal: color.clone(),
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
            presupuesto_fichajes: PRESUPUESTO_ASCENSO + (indice as f64) * 2.0,
            tope_salarial: TOPE_ASCENSO,
            nivel_general: 0,            formacion: "4-3-3".to_string(),            estilo: "equilibrado".to_string(),
            jugadores: plantilla_promocionada(
                id,
                semilla_siguiente,
                &format!("ascenso:{temporada_numero}:{id}"),
                nivel_base_ascenso,
                &mut contador_generados,
            ),
        };
        recalcular_nivel(&mut equipo);
        equipos_nuevos.push(equipo);
    }

    let entrada = HistoryEntry {
        temporada: temporada_numero,
        posicion: resumen.posicion,
        puntos: resumen.puntos,
        goles_favor: resumen.goles_favor,
        goles_contra: resumen.goles_contra,
        campeon_id: resumen.campeon_id.clone(),
        campeon_nombre: resumen.campeon_nombre.clone(),
        maximo_goleador: resumen
            .maximo_goleador
            .as_ref()
            .map(|g| g.nombre.clone())
            .unwrap_or_default(),
        maximo_goleador_equipo_id: resumen
            .maximo_goleador
            .as_ref()
            .map(|g| g.equipo_id.clone())
            .unwrap_or_default(),
        maximo_goles: resumen.maximo_goleador.as_ref().map(|g| g.goles).unwrap_or(0),
        presupuesto_final: resumen.presupuesto_siguiente,
    };

    let nivel_usuario = equipos_nuevos
        .iter()
        .find(|t| t.id == season.equipo_usuario_id)
        .map(|t| t.nivel_general)
        .unwrap_or(70);
    let mut nueva = create_season(equipos_nuevos, semilla_siguiente);
    nueva.equipo_usuario_id = season.equipo_usuario_id.clone();
    // Bloque D (D2): las obras de estadio y ciudad siguen y avanzan una temporada.
    nueva.inversiones = season.inversiones.clone();
    crate::bloque_d::avanzar_inversiones(&mut nueva);
    nueva.cantera = crate::academia::generar_cantera(
        &nueva.equipo_usuario_id,
        nivel_usuario,
        semilla_siguiente,
        season.temporada_numero + 1,
    );
    nueva.historial = season.historial.clone();
    nueva.historial.push(entrada);
    nueva.temporada_numero = season.temporada_numero + 1;
    nueva.palmares = season.palmares.clone();
    nueva.logros = season.logros.clone();
    let usuario_id = &season.equipo_usuario_id;
    if &resumen.campeon_id == usuario_id && !nueva.palmares.contains(&format!("LaLiga {}", season.temporada_numero)) {
        nueva.palmares.push(format!("LaLiga {}", season.temporada_numero));
    }
    if let Some(ref copa) = season.copa {
        if &copa.campeon_id == usuario_id {
            nueva.palmares.push(format!("Copa del Rey {}", season.temporada_numero));
        }
    }
    if let Some(ref continental) = season.continental {
        if continental.campeon {
            nueva.palmares.push(format!("{} {}", continental.competicion, season.temporada_numero));
        }
    }
    // Confianza de la directiva según el objetivo de la temporada.
    let cambio_confianza = if resumen.objetivo_cumplido { 15 } else { -15 };
    if season.despido.is_some() {
        // Club nuevo tras el despido: la directiva da un margen de confianza.
        nueva.confianza_directiva = 50;
    } else {
        nueva.confianza_directiva = (season.confianza_directiva + cambio_confianza).clamp(0, 100);
    }
    nueva.camisetas_retiradas = season.camisetas_retiradas.clone();
    // Bloque C: el club conserva cuerpo técnico y entrenamientos; las
    // lesiones y recaídas de la temporada pasada no pasan.
    nueva.staff = season.staff.clone();
    nueva.entrenamientos = season.entrenamientos.clone();
    nueva.mentores = season.mentores.clone();
    nueva.sesiones_entrenamiento = season.sesiones_entrenamiento.clone();
    nueva.lesiones.clear();
    nueva.recaidas.clear();
    crate::club::sanear_mapas_temporada(&mut nueva);
    // Bloque D (D1): las cláusulas de recompra caducan; las reventas siguen;
    // los agentes se contratan por temporada.
    nueva.recompra = season
        .recompra
        .iter()
        .filter(|r| nueva.temporada_numero <= r.temporada_fin)
        .cloned()
        .collect();
    nueva.reventas = season
        .reventas
        .iter()
        .filter(|r| nueva
            .equipos
            .iter()
            .any(|t| t.jugadores.iter().any(|j| j.id == r.jugador_id)))
        .cloned()
        .collect();
    nueva.agentes_contratados.clear();
    crate::bloque_d::aplicar_mejoras_ciudad_cantera(&mut nueva);
    // Bloque D (D3): la selección conserva solo el historial entre temporadas.
    nueva.seleccion.historial = season.seleccion.historial.clone();
    nueva.seleccion.convocados.clear();
    nueva.seleccion.ventanas_procesadas.clear();
    nueva.aficion = (season.aficion + if resumen.objetivo_cumplido { 5 } else { -5 }).clamp(0, 100);
    nueva.objetivos = Some(crate::carrera::generar_objetivos(&nueva));
    // Logros sencillos y acumulativos.
    let anadir_logro = |logros: &mut Vec<String>, id: &str| {
        if !logros.iter().any(|l| l == id) {
            logros.push(id.to_string());
        }
    };
    if resumen.posicion == 1 {
        anadir_logro(&mut nueva.logros, "primer-titulo");
    }
    if resumen.posicion <= 4 {
        anadir_logro(&mut nueva.logros, "champions");
    }
    if resumen.puntos >= 90 {
        anadir_logro(&mut nueva.logros, "temporada-90");
    }
    if season.temporada_numero >= 3 {
        anadir_logro(&mut nueva.logros, "veterano");
    }
    if let Some(ref copa) = season.copa {
        if &copa.campeon_id == usuario_id {
            anadir_logro(&mut nueva.logros, "copa");
        }
    }
    if let Some(ref continental) = season.continental {
        if continental.campeon {
            anadir_logro(&mut nueva.logros, "europa");
        }
    }
    nueva
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::season::{play_to_end, Season};
    use std::collections::BTreeSet;

    fn equipos_reales() -> Vec<Team> {
        serde_json::from_str(include_str!("../../src/data/teams.json")).unwrap()
    }

    fn temporada_completa(seed: u32) -> Season {
        let mut season = create_season(equipos_reales(), seed);
        play_to_end(&mut season);
        season
    }

    fn comprobar_plantillas(season: &Season) {
        assert_eq!(season.equipos.len(), 20);
        let mut ids = BTreeSet::new();
        for equipo in &season.equipos {
            assert_eq!(equipo.jugadores.len(), 22, "{}", equipo.id);
            assert!(contar_posicion(equipo, Position::POR) >= MIN_POR, "{}", equipo.id);
            assert!(contar_posicion(equipo, Position::DEF) >= MIN_DEF, "{}", equipo.id);
            assert!(contar_posicion(equipo, Position::MED) >= MIN_MED, "{}", equipo.id);
            assert!(contar_posicion(equipo, Position::DEL) >= MIN_DEL, "{}", equipo.id);
            for jugador in &equipo.jugadores {
                assert!(ids.insert(jugador.id.clone()), "id duplicado {}", jugador.id);
                assert!((1..=99).contains(&jugador.valoracion_general));
                assert!((16..=40).contains(&jugador.edad), "{} edad {}", jugador.id, jugador.edad);
            }
            assert!(equipo.presupuesto_fichajes >= 0.0, "{}", equipo.id);
        }
        assert_eq!(ids.len(), 440);
    }

    #[test]
    fn premios_cumplen_la_tabla_documentada() {
        assert_eq!(premio_por_posicion(1), 80.0);
        assert_eq!(premio_por_posicion(2), 60.0);
        assert_eq!(premio_por_posicion(5), 28.0 + BONUS_EUROPA);
        assert_eq!(premio_por_posicion(6), 22.0 + BONUS_EUROPA);
        assert_eq!(premio_por_posicion(7), 16.0);
        assert_eq!(premio_por_posicion(18), 10.0);
        assert_eq!(premio_por_posicion(20), 10.0);
        assert_eq!(premio_por_posicion(0), 0.0);
        assert_eq!(premio_por_posicion(21), 0.0);
    }

    #[test]
    fn el_reinicio_deja_20_equipos_con_22_jugadores_y_minimos() {
        let season = temporada_completa(5);
        let siguiente = start_next_season(&season);
        comprobar_plantillas(&siguiente);
        assert_eq!(siguiente.jornada_actual, 1);
        assert!(siguiente.resultados.is_empty());
        assert_eq!(siguiente.historial.len(), 1);
        assert_eq!(siguiente.historial[0].temporada, 1);
    }

    #[test]
    fn los_jovenes_suben_de_media_y_los_veteranos_bajan() {
        for (edad, deben_subir) in [(20u32, true), (35u32, false)] {
            let mut equipos = equipos_reales();
            for equipo in equipos.iter_mut() {
                for jugador in equipo.jugadores.iter_mut() {
                    jugador.edad = edad;
                    jugador.valoracion_general = 70;
                    jugador.ritmo = 70;
                    jugador.tiro = 70;
                    jugador.pase = 70;
                    jugador.regate = 70;
                    jugador.defensa = 70;
                    jugador.fisico = 70;
                }
            }
            let mut season = create_season(equipos, 77);
            season = start_next_season(&season);

            // Solo jugadores originales (los generados van aparte).
            let originales: Vec<&Player> = season
                .equipos
                .iter()
                .flat_map(|t| t.jugadores.iter())
                .filter(|j| !j.id.contains("-gen-"))
                .collect();
            assert!(!originales.is_empty());
            let media = originales.iter().map(|j| j.valoracion_general as f64).sum::<f64>()
                / originales.len() as f64;
            if deben_subir {
                assert!(media > 70.0, "media con {edad} años: {media}");
            } else {
                assert!(media < 70.0, "media con {edad} años: {media}");
            }
        }
    }

    #[test]
    fn tras_20_temporadas_se_mantienen_los_limites_y_el_nivel_medio() {
        let nivel_inicial = {
            let equipos = equipos_reales();
            equipos.iter().map(|t| t.nivel_general as f64).sum::<f64>() / equipos.len() as f64
        };

        let mut season = temporada_completa(2026);
        for _ in 0..20 {
            season = start_next_season(&season);
            comprobar_plantillas(&season);
            play_to_end(&mut season);
        }

        let nivel_final =
            season.equipos.iter().map(|t| t.nivel_general as f64).sum::<f64>()
                / season.equipos.len() as f64;
        assert!(
            (nivel_final - nivel_inicial).abs() <= 3.0,
            "nivel medio inicial {nivel_inicial} final {nivel_final}"
        );
        assert_eq!(season.historial.len(), 20);
    }

    #[test]
    fn el_mismo_seed_da_la_misma_siguiente_temporada() {
        let season = temporada_completa(31);
        assert_eq!(start_next_season(&season), start_next_season(&season));
        assert_eq!(season_summary(&season), season_summary(&season));
    }
}
